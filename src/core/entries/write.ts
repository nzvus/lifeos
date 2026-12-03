/**
 * core/entries/write.ts — the entries repository's writes. An entry and its
 * values go in one transaction, owned by the owner (ADR-0057): a half-made
 * entry never shows on a day. Every change is `ownedBy` the owner: another
 * person's id changes nothing and reads as "not found" (null / false).
 * Removing moves to the 30-day trash (`deleted_at`, schema.md); restoring
 * brings it back as it was.
 */
import { and, desc, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, entryLines, entryLineValues, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { instantAt, localParts, type DayClock, type IsoDate } from "../engines/time";
import { isEaten, kindRegistry } from "../kinds";
import type { CheckedEntry, CheckedLine } from "./check";
import { readTiming } from "../account/timing";
import { stateAt, TIMING_DEFAULTS } from "./timing";

/** The built-in kinds logged at one instant: «Fatto» moves them to the tick. */
const INSTANT = new Set(
  kindRegistry()
    .all.filter((k) => k.shape === "instant")
    .map((k) => k.key),
);

/**
 * The time decides the state (MOD-15 as amended, reframe §11; his 15 and 20 Nov): after now + the
 * slack a voce is previsto, at now or before it is fatto, whatever the form said. Saltato is kept.
 */
export function statusAt<S extends "planned" | "done" | "skipped">(
  status: S,
  startAt: Date | null | undefined,
  now: Date = new Date(),
  slackMin: number = TIMING_DEFAULTS.slackMin,
): "planned" | "done" | "skipped" {
  return stateAt(status, startAt, slackMin, now);
}

/**
 * Writes a checked entry typed by the person, with its lines and their snapshot; returns its id.
 * `now`: the clock its state is judged by (MOD-15) — the caller's, so a test's fixed hour holds.
 */
export async function createEntry(
  db: Db,
  owner: Owner,
  e: CheckedEntry,
  now: Date = new Date(),
): Promise<string> {
  // A voce a ritmo writes (blockId) keeps its previsto: only what he typed takes its state from
  // the time.
  const slack = e.blockId ? null : (await readTiming(db, owner)).slackMin;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(entries)
      .values({
        userId: owner.id,
        kind: e.kind,
        day: e.day,
        status: slack === null ? e.status : statusAt(e.status, e.startAt, now, slack),
        startAt: e.startAt,
        endAt: e.endAt,
        note: e.note,
        itemId: e.itemId ?? null,
        confidence: e.confidence ?? "1",
        blockId: e.blockId ?? null,
        source: e.blockId ? "template" : "typed",
      })
      .returning({ id: entries.id });
    const id = row!.id;
    if (e.values.length > 0)
      await tx.insert(entryValues).values(
        e.values.map((v) => ({
          userId: owner.id,
          entryId: id,
          field: v.field,
          num: v.num ?? null,
          text: v.text ?? null,
          bool: v.bool ?? null,
        })),
      );
    await writeLines(tx, owner, id, e.lines ?? []);
    return id;
  });
}

export type Status = CheckedEntry["status"] | "skipped";

/** The planned time kept when «Fatto» moves an entry to the tick's time (ISO text). */
const PLANNED_START = "plannedStart";

/**
 * Planned ↔ done, or skipped; returns the status it had, or null if not
 * found. «Ora della spunta» (capture.md §4): with `tick`, a planned instant
 * entry of today ticked done takes the tick's time and keeps the planned one
 * in `plannedStart`; back to planned (Undo, «Ripristina») it gets it back.
 * An entry marked `timeMode = fixed` (an appointment) keeps its time.
 */
export async function setEntryStatus(
  db: Db,
  owner: Owner,
  id: string,
  status: Status,
  tick?: { at: Date; today: IsoDate },
): Promise<Status | null> {
  return db.transaction(async (tx) => {
    const [before] = await tx
      .select({
        status: entries.status,
        kind: entries.kind,
        day: entries.day,
        startAt: entries.startAt,
        endAt: entries.endAt,
      })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .for("update");
    if (!before) return null;
    const vals = await tx
      .select({ field: entryValues.field, num: entryValues.num, text: entryValues.text })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          inArray(entryValues.field, [PLANNED_START, "timeMode"]),
        ),
      );
    const kept = vals.find((v) => v.field === PLANNED_START)?.text ?? null;
    const fixed = vals.some((v) => v.field === "timeMode" && v.text === "fixed");
    let startAt: Date | null | undefined;
    if (
      tick &&
      status === "done" &&
      before.status === "planned" &&
      !fixed &&
      before.endAt === null &&
      before.day === tick.today &&
      INSTANT.has(before.kind)
    ) {
      startAt = tick.at;
      if (before.startAt && kept === null)
        await tx
          .insert(entryValues)
          .values({
            userId: owner.id,
            entryId: id,
            field: PLANNED_START,
            text: before.startAt.toISOString(),
          })
          .onConflictDoNothing();
    } else if (status === "planned" && kept !== null) {
      startAt = new Date(kept);
      await tx
        .delete(entryValues)
        .where(
          and(
            ownedBy(entryValues, owner),
            eq(entryValues.entryId, id),
            eq(entryValues.field, PLANNED_START),
          ),
        );
    }
    await tx
      .update(entries)
      .set({ status, ...(startAt !== undefined ? { startAt } : {}) })
      .where(and(ownedBy(entries, owner), eq(entries.id, id)));
    return before.status;
  });
}

/**
 * A voce with no object gets one (a meal of foods saved as a pasto, as «Salva anche come
 * pasto» does on the composer): only when it has none; false when not his or already held.
 */
export async function linkEntryItem(
  db: Db,
  owner: Owner,
  id: string,
  itemId: string,
): Promise<boolean> {
  const rows = await db
    .update(entries)
    .set({ itemId })
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        isNull(entries.itemId),
        isNull(entries.deletedAt),
      ),
    )
    .returning({ id: entries.id });
  return rows.length === 1;
}

/**
 * A voce ticked done keeps the planned time it moved from (`plannedStart`): this swaps the
 * two, so «tieni le 20:00» puts the planned time back while it stays done, and the same call
 * again undoes it (his 14 Nov: «al momento della conferma… poter decidere se effettivamente
 * sovrascrivere o meno»). Returns the time it now has (ISO), or null with nothing to swap.
 */
export async function swapPlannedStart(
  db: Db,
  owner: Owner,
  id: string,
): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ startAt: entries.startAt, status: entries.status })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .for("update");
    if (!row?.startAt || row.status !== "done") return null;
    const [kept] = await tx
      .select({ text: entryValues.text })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, PLANNED_START),
        ),
      );
    if (!kept?.text) return null;
    const next = new Date(kept.text);
    await tx
      .update(entryValues)
      .set({ text: row.startAt.toISOString() })
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, PLANNED_START),
        ),
      );
    await tx
      .update(entries)
      .set({ startAt: next })
      .where(and(ownedBy(entries, owner), eq(entries.id, id)));
    return next.toISOString();
  });
}

/**
 * The day's reading of a running total (passi, BD-40) at `at`, if any: its live done entry at
 * that very minute, or — `at` null — the closing one, with no hour. A reading is the count at
 * its minute: a new count for the same minute replaces it (two taps in one minute would be
 * two readings with no order between them); a count at another minute is a reading of its
 * own, never a replacement (ACT-19).
 */
export async function readingOf(
  db: Db,
  owner: Owner,
  kind: string,
  day: IsoDate,
  at: Date | null,
): Promise<string | null> {
  const [row] = await db
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.day, day),
        eq(entries.status, "done"),
        at ? eq(entries.startAt, at) : isNull(entries.startAt),
        isNull(entries.deletedAt),
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

/** Moves a live entry to the trash; false if there was none. */
export async function trashEntry(db: Db, owner: Owner, id: string): Promise<boolean> {
  const at = new Date();
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(entries)
      .set({ deletedAt: at })
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .returning({ id: entries.id });
    if (rows.length > 0) await trashChildren(tx, owner, [id], at);
    return rows.length > 0;
  });
}

/**
 * A session's exercises go with it, at the same instant, so restoring the
 * parent brings back exactly the children that left with it.
 */
async function trashChildren(tx: Tx, owner: Owner, parentIds: string[], at: Date) {
  await tx
    .update(entries)
    .set({ deletedAt: at })
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.parentId, parentIds),
        isNull(entries.deletedAt),
      ),
    );
}

/** «Togli i previsti»: of these entries, those still planned go to the trash; answers which did. */
export async function trashPlanned(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  const at = new Date();
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(entries)
      .set({ deletedAt: at })
      .where(
        and(
          ownedBy(entries, owner),
          inArray(entries.id, [...ids]),
          eq(entries.status, "planned"),
          isNull(entries.deletedAt),
        ),
      )
      .returning({ id: entries.id });
    const gone = rows.map((r) => r.id);
    if (gone.length > 0) await trashChildren(tx, owner, gone, at);
    return gone;
  });
}

/** «Sposta»: a planned entry at another time (start and end together); false when not a live planned one. */
export async function moveEntry(
  db: Db,
  owner: Owner,
  id: string,
  startAt: Date,
  endAt: Date | null,
): Promise<boolean> {
  const rows = await db
    .update(entries)
    .set({ startAt, endAt })
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        eq(entries.status, "planned"),
        isNull(entries.deletedAt),
      ),
    )
    .returning({ id: entries.id });
  return rows.length > 0;
}

/**
 * A live voce at another minute of its own day (his §241 (j): «nella timeline devi avere modo di
 * modificare l'orario»; ACT on OBJ voce, PAT-13), `minute` its wall clock 0…1439, or with no
 * time (null: «Senza orario»). Its
 * end moves with it, its day stays; the time decides the state again (MOD-15), saltato kept.
 * Answers the minute it had (null: none), for «Annulla»; undefined when there is no such voce.
 */
export async function setEntryTime(
  db: Db,
  owner: Owner,
  id: string,
  minute: number | null,
  clock: DayClock,
  now: Date = new Date(),
): Promise<number | null | undefined> {
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute < 1440))
    return undefined;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        day: entries.day,
        startAt: entries.startAt,
        endAt: entries.endAt,
        status: entries.status,
      })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .for("update");
    if (!row) return undefined;
    const day = row.day as IsoDate;
    // a wall time before the day's boundary is the night after (a DayMin past 1440)
    const dayMin =
      minute === null ? null : minute < clock.boundaryMin ? minute + 1440 : minute;
    const startAt = dayMin === null ? null : instantAt(day, dayMin, clock);
    const endAt =
      startAt && row.startAt && row.endAt
        ? new Date(row.endAt.getTime() + startAt.getTime() - row.startAt.getTime())
        : null;
    await tx
      .update(entries)
      .set({ startAt, endAt, status: statusAt(row.status, startAt, now) })
      .where(and(ownedBy(entries, owner), eq(entries.id, id)));
    return row.startAt ? localParts(row.startAt, clock.timeZone).minute : null;
  });
}

/** Brings an entry back from the trash, with the children trashed with it; false if it was not there. */
export async function restoreEntry(db: Db, owner: Owner, id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ deletedAt: entries.deletedAt })
      .from(entries)
      .where(
        and(ownedBy(entries, owner), eq(entries.id, id), isNotNull(entries.deletedAt)),
      );
    if (!row?.deletedAt) return false;
    await tx
      .update(entries)
      .set({ deletedAt: null })
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.deletedAt, row.deletedAt),
          or(eq(entries.id, id), eq(entries.parentId, id)),
        ),
      );
    return true;
  });
}

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** A composite's lines and their snapshot, in the caller's transaction. */
async function writeLines(
  tx: Tx,
  owner: Owner,
  id: string,
  lines: readonly CheckedLine[],
  /** Where the first goes: 0 for a whole set, after the last for one more (his §261). */
  from = 0,
): Promise<string[]> {
  if (lines.length > 0) {
    const made = await tx
      .insert(entryLines)
      .values(
        lines.map((l, i) => ({
          userId: owner.id,
          entryId: id,
          position: from + i,
          itemId: l.itemId,
          productId: l.productId,
          formatId: l.formatId ?? null,
          name: l.name,
          quantity: l.quantity,
          unit: l.unit,
        })),
      )
      .returning({ id: entryLines.id, position: entryLines.position });
    const snapshot = made.flatMap((m) =>
      Object.entries(lines[m.position - from]!.per100).map(([field, num]) => ({
        userId: owner.id,
        lineId: m.id,
        field,
        num,
      })),
    );
    if (snapshot.length > 0) await tx.insert(entryLineValues).values(snapshot);
    return made.map((m) => m.id);
  }
  return [];
}

/**
 * One more line on a live eaten voce, where it shows (his §261: «come nell'elenco»), with the
 * values its food has now (a new line's snapshot, ADR-0007); only this voce changes. Answers the
 * new line's id; undefined when not his or not eaten.
 */
export async function addEntryLine(
  db: Db,
  owner: Owner,
  id: string,
  line: CheckedLine,
): Promise<string | undefined> {
  if (!(Number(line.quantity) > 0) || Number(line.quantity) > LINE_MAX) return undefined;
  return db.transaction(async (tx) => {
    const kind = await lockedKind(tx, owner, id);
    if (!kind || !isEaten(kind)) return undefined;
    const [last] = await tx
      .select({ p: entryLines.position })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)))
      .orderBy(desc(entryLines.position))
      .limit(1);
    const [made] = await writeLines(tx, owner, id, [line], (last?.p ?? -1) + 1);
    return made;
  });
}

/**
 * A line of a live eaten voce, its voce locked, with its snapshot per 100 (ADR-0007), and the
 * filters to take both away; undefined when not his or not eaten. Reads only.
 */
async function lineAndSnapshot(tx: Tx, owner: Owner, id: string, lineId: string) {
  const where = await lockedLine(tx, owner, id, lineId);
  if (!where) return undefined;
  const [l] = await tx.select().from(entryLines).where(where);
  if (!l) return undefined;
  const values = and(ownedBy(entryLineValues, owner), eq(entryLineValues.lineId, lineId));
  const rows = await tx
    .select({ field: entryLineValues.field, num: entryLineValues.num })
    .from(entryLineValues)
    .where(values);
  const per100 = Object.fromEntries(
    rows.flatMap((v) => (v.num === null ? [] : [[v.field, String(Number(v.num))]])),
  );
  return { l, where, values, per100 };
}

/**
 * A line taken out of a live eaten voce (his §261). Answers the line as it was, its own snapshot
 * included, so «Annulla» puts back exactly that (`addEntryLine`); undefined when nothing changed.
 */
export async function removeEntryLine(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
): Promise<CheckedLine | undefined> {
  return db.transaction(async (tx) => {
    const got = await lineAndSnapshot(tx, owner, id, lineId);
    if (!got) return undefined;
    const { l, per100 } = got;
    await tx.delete(entryLineValues).where(got.values);
    await tx.delete(entryLines).where(got.where);
    return {
      itemId: l.itemId,
      productId: l.productId,
      ...(l.formatId ? { formatId: l.formatId } : {}),
      name: l.name,
      quantity: String(Number(l.quantity)),
      unit: l.unit,
      per100,
    };
  });
}

/** What a line is on its marca: its ids, name, unit and snapshot per 100 (ADR-0007). */
export type LineBrand = {
  itemId: string;
  productId: string | null;
  formatId: string | null;
  name: string;
  unit: string;
  per100: Record<string, string>;
};

/**
 * A line of a live eaten voce moved to another marca and pack of the same cibo (Q-238 (a)): its
 * ids, name, unit and its whole snapshot replaced by `to`'s, its quantity and place kept; only
 * this voce changes. Answers what it was, for «Annulla» (the same call with it); undefined when
 * not his, not eaten, or `to` is another cibo.
 */
export async function setEntryLineBrand(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
  to: LineBrand,
): Promise<LineBrand | undefined> {
  return db.transaction(async (tx) => {
    const got = await lineAndSnapshot(tx, owner, id, lineId);
    if (!got || got.l.itemId !== to.itemId) return undefined;
    const { l, per100 } = got;
    const { productId, formatId, name, unit } = to;
    await tx.update(entryLines).set({ productId, formatId, name, unit }).where(got.where);
    await tx.delete(entryLineValues).where(got.values);
    const snapshot = Object.entries(to.per100).map(([field, num]) => ({
      userId: owner.id,
      lineId,
      field,
      num,
    }));
    if (snapshot.length > 0) await tx.insert(entryLineValues).values(snapshot);
    return {
      itemId: to.itemId,
      productId: l.productId,
      formatId: l.formatId,
      name: l.name,
      unit: l.unit,
      per100,
    };
  });
}

/** The kinds whose servings multiply their lines (builtins: meal, intake). */
const SERVED = new Set(["meal", "intake"]);
const SERVINGS_MAX = 20;

/**
 * The multiplier of a live meal or intake, as the day's −/+ sets it (ledger
 * FOOD-38, FOOD-47; v1's S-T10): 1 is stored as nothing. Answers the servings
 * it had before (null for 1), for Undo; undefined when there is no such live
 * meal or intake, or the number is not one (> 0, ≤ 20, 2 decimals).
 */
export async function setEntryServings(
  db: Db,
  owner: Owner,
  id: string,
  servings: string,
): Promise<string | null | undefined> {
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(servings)) return undefined;
  const n = Number(servings);
  if (!(n > 0) || n > SERVINGS_MAX) return undefined;
  const was = await replaceNum(
    db,
    owner,
    id,
    "servings",
    (k) => SERVED.has(k),
    n === 1 ? null : n,
  );
  if (was === undefined) return undefined;
  return was != null && Number(was) !== 1 ? String(Number(was)) : null;
}

/**
 * One line's quantity of a live eaten voce changed where it shows (his §261: «modificare le
 * quantità degli ingredienti anche nella timeline… come nell'elenco»): only this voce, its
 * snapshot kept (ADR-0007, FD-93) — the pasto it came from does not change. 0 < quantity ≤ 5000.
 * Answers the quantity it had, for «Annulla»; undefined when nothing changed.
 */
export async function setEntryLineQuantity(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
  quantity: number,
): Promise<string | undefined> {
  if (!(quantity > 0) || quantity > LINE_MAX) return undefined;
  return db.transaction(async (tx) => {
    const where = await lockedLine(tx, owner, id, lineId);
    if (!where) return undefined;
    const [was] = await tx
      .select({ q: entryLines.quantity })
      .from(entryLines)
      .where(where);
    if (!was) return undefined;
    await tx
      .update(entryLines)
      .set({ quantity: String(+quantity.toFixed(2)) })
      .where(where);
    return String(Number(was.q));
  });
}
const LINE_MAX = 5000;

/** One line of a live eaten voce, its voce locked: the line's filter, or undefined. */
async function lockedLine(tx: Tx, owner: Owner, id: string, lineId: string) {
  const kind = await lockedKind(tx, owner, id);
  if (!kind || !isEaten(kind)) return undefined;
  return and(
    ownedBy(entryLines, owner),
    eq(entryLines.entryId, id),
    eq(entryLines.id, lineId),
  );
}

/** A live voce's type, its row locked for the change that follows; undefined when not his. */
export async function lockedKind(tx: Tx, owner: Owner, id: string) {
  const [row] = await tx
    .select({ kind: entries.kind })
    .from(entries)
    .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
    .for("update");
  return row?.kind;
}

/**
 * One number of a live voce replaced (null: removed) when its type `fits`, under a row lock.
 * Answers the value it had (null: none), for «Annulla»; undefined when nothing changed.
 */
async function replaceNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  fits: (kind: string) => boolean,
  num: number | null,
): Promise<string | null | undefined> {
  return db.transaction(async (tx) => {
    const kind = await lockedKind(tx, owner, id);
    if (!kind || !fits(kind)) return undefined;
    const where = and(
      ownedBy(entryValues, owner),
      eq(entryValues.entryId, id),
      eq(entryValues.field, field),
    );
    const [was] = await tx
      .select({ num: entryValues.num })
      .from(entryValues)
      .where(where);
    await tx.delete(entryValues).where(where);
    if (num !== null)
      await tx
        .insert(entryValues)
        .values({ userId: owner.id, entryId: id, field, num: String(num) });
    return was?.num ?? null;
  });
}

/**
 * Changes a live entry from its sheet or its composer: the entry's own
 * columns; the values of `managed` fields only (a field the form does not
 * show keeps its value); and, when `e.lines` is given, its lines, written
 * again with the snapshot they carry (an old line keeps its own, ADR-0007).
 * False when there is no such live entry for this owner.
 */
export async function updateEntry(
  db: Db,
  owner: Owner,
  id: string,
  e: CheckedEntry,
  managed: readonly string[],
): Promise<boolean> {
  const { slackMin } = await readTiming(db, owner);
  return db.transaction(async (tx) => {
    const done = await tx
      .update(entries)
      .set({
        day: e.day,
        status: statusAt(e.status, e.startAt, undefined, slackMin),
        startAt: e.startAt,
        endAt: e.endAt,
        note: e.note,
        ...(e.itemId !== undefined ? { itemId: e.itemId } : {}),
        ...(e.confidence !== undefined ? { confidence: e.confidence } : {}),
      })
      .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
      .returning({ id: entries.id });
    if (done.length === 0) return false;
    if (managed.length > 0)
      await tx
        .delete(entryValues)
        .where(
          and(
            ownedBy(entryValues, owner),
            eq(entryValues.entryId, id),
            inArray(entryValues.field, [...managed]),
          ),
        );
    const values = e.values.filter((v) => managed.includes(v.field));
    if (values.length > 0)
      await tx.insert(entryValues).values(
        values.map((v) => ({
          userId: owner.id,
          entryId: id,
          field: v.field,
          num: v.num ?? null,
          text: v.text ?? null,
          bool: v.bool ?? null,
        })),
      );
    if (e.lines !== undefined) {
      await tx
        .delete(entryLines)
        .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)));
      await writeLines(tx, owner, id, e.lines);
    }
    return true;
  });
}

/**
 * One number of a voce changed where it shows (his 15 Nov «permetti di poter modificare le
 * quantità messe successivamente, e non solo aggiungerle»): a drink's ml from the water's box,
 * any voce's number or scale from its tile in the day (his §311, 29 Nov «la modifica dei valori»).
 * The field must be a number of the voce's built-in type and within its bounds (the registry,
 * never a type named here; his own trackers would pass their kinds). Answers the value it had,
 * for «Annulla» (null: it had none); undefined when nothing changed (not his, not that field, out of bounds).
 */
export async function setEntryNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number,
): Promise<number | null | undefined> {
  const reg = kindRegistry();
  const fits = (kind: string) => {
    const f = reg.has(kind)
      ? reg.get(kind).fields.find((x) => x.key === field)
      : undefined;
    if (!f || (f.type !== "integer" && f.type !== "number" && f.type !== "scale"))
      return false;
    if (!Number.isFinite(value) || (f.type !== "number" && !Number.isInteger(value)))
      return false;
    // a scale goes from 1 to its top (a come stai's umore, 1…5)
    if (f.type === "scale") return value >= 1 && value <= (f.scale ?? 0);
    return !(
      (f.min !== undefined && value < f.min) ||
      (f.max !== undefined && value > f.max)
    );
  };
  const was = await replaceNum(db, owner, id, field, fits, value);
  return was === undefined ? undefined : was === null ? null : Number(was);
}
