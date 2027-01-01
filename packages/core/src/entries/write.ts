/**
 * core/entries/write.ts — the entries repository's writes. An entry and its
 * values go in one transaction, owned by the owner (ADR-0057): a half-made
 * entry never shows on a day. Every change is `ownedBy` the owner: another
 * person's id changes nothing and reads as "not found" (null / false).
 * Removing moves to the 30-day trash (`deleted_at`, schema.md); restoring
 * brings it back as it was.
 *
 * Each write is a verb through the door (PAT-24, ADR-0070), in a file by its job — the state
 * (`status.ts`), the times (`times.ts`), the trash (`trash.ts`), the lines (`lines.ts`), one
 * value (`values.ts`) — re-exported here; the entry itself, whole, is here.
 */
import { and, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import * as z from "zod";
import { DEVICE } from "../band/said";
import { driftAsked, keepStatus, tickAsked } from "../catalog/keep-past";
import type { Db } from "../db/db";
import { catalogItems, entries, entryValues, settings } from "../db/schema";
import { together } from "../db/together";
import { ownedBy, type Owner } from "../identity/owner";
import type { IsoDate } from "../engines/time";
import { isEaten } from "../kinds";
import { keepRepeat, manyADay, repeatAsked } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { NOTE_MAX, type CheckedEntry } from "./check";
import { saidNow } from "./said";
import { readTiming } from "../account/timing";
import { deviceField, putBeside, sameMinute } from "./beside";
import { checkedEntry, time } from "./inputs";
import { sourcesAsked, withSources } from "./line-sources";
import { dropLines, linesLater, ownLines } from "./lines";
import { PAST_PLAN, setEntryStatus, swapPlannedStart, type Status } from "./status";
import { stateAt, stateMoved, TIMING_DEFAULTS, timingOf } from "./timing";
import { entryAsked } from "./values";

export { setEntryChoice, setEntryNum, setEntryServings } from "./values";
export { setEntryStatus, swapPlannedStart, type Status };
export { moveEntry, setEntryEnd, setEntryTime } from "./times";
export { restoreEntry, trashEntry, trashPlanned } from "./trash";
export {
  addEntryLine,
  removeEntryLine,
  setEntryLineBrand,
  setEntryLineQuantity,
} from "./lines";

/**
 * The time decides the state (MOD-15 as amended, reframe §11; his 15 and 20 Nov): after now + the
 * slack an entry is planned, at now or before it is done, whatever the form said. Skipped is kept.
 */
export function statusAt<S extends "planned" | "done" | "skipped">(
  status: S,
  startAt: Date | null | undefined,
  now: Date = new Date(),
  slackMin: number = TIMING_DEFAULTS.slackMin,
): "planned" | "done" | "skipped" {
  return stateAt(status, startAt, slackMin, now);
}

/** An entry's values as rows of `entry_values`; `only`: of these fields. */
const valueRows = (
  id: string,
  values: z.infer<typeof checkedEntry>["values"],
  only?: readonly string[],
) =>
  values
    .filter((v) => !only || only.includes(v.field))
    .map((v) => ({
      entryId: id,
      field: v.field,
      num: v.num ?? null,
      text: v.text ?? null,
      bool: v.bool ?? null,
    }));
const valuesIn = (id: string, fields: string[]) =>
  and(eq(entryValues.entryId, id), inArray(entryValues.field, fields))!;

/** What a sheet or a composer sends of an entry there already. */
const sheet = z.object({
  id: z.string(),
  e: checkedEntry,
  managed: z.array(z.string()),
  /** When it was typed (`beside.ts`). */
  now: time.optional(),
  /** Planned, it leaves the hour it stands for a repeat at (`manyADay`). */
  leaves: z.boolean().optional(),
});

/**
 * A new entry with its values, lines and their snapshot, sent with the verb's other writes in one
 * statement (`addLater`); `binned`: in the Cestino from the start, as one taken out at that hour.
 */
export async function entryLater(
  w: Writer,
  id: string,
  e: z.infer<typeof checkedEntry>,
  binned?: Date,
) {
  // read before the writes wait
  const [given, done] = [e.lines ?? [], e.status === "done"];
  const asked = {
    ...sourcesAsked(w, given, { saved: e.itemId }),
    ...(done && driftAsked(w, given)),
  };
  // a pasto of typed lines alone, or of none, asks nothing
  const read = Object.keys(asked).length ? await w.underLock(asked) : {};
  const lines = await ownLines(w, withSources(given, read), done, undefined, read);
  await w.addLater(entries, [
    {
      id,
      kind: e.kind,
      day: e.day,
      status: e.status,
      startAt: e.startAt,
      endAt: e.endAt,
      note: e.note,
      itemId: e.itemId ?? null,
      confidence: e.confidence ?? "1",
      blockId: e.blockId ?? null,
      source: e.blockId ? "template" : "typed",
      ...(binned ? { deletedAt: binned } : {}),
    },
  ]);
  await w.addLater(entryValues, valueRows(id, e.values));
  await linesLater(w, id, lines);
}

/**
 * Writes an entry as it is given — its state already judged by the time (`createEntry`) — with
 * its values, lines and their snapshot; its id (the one it was given, ADR-0070, else a new one).
 */
export const createEntryVerb = defineVerb({
  name: "createEntry",
  input: checkedEntry,
  write: async (w, e, given) => {
    const id = given ?? crypto.randomUUID();
    await entryLater(w, id, e);
    return id;
  },
});

/** Writes a checked entry with its lines and their snapshot, its state judged at `now`; its id. */
export async function createEntry(
  db: Db,
  owner: Owner,
  e: CheckedEntry,
  now: Date = new Date(),
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string> {
  // An entry a ritmo writes (blockId) keeps its planned: only what he typed takes its state from
  // the time.
  const status = e.blockId
    ? e.status
    : statusAt(e.status, e.startAt, now, (await readTiming(db, owner)).slackMin);
  return call(db, owner, createEntryVerb, { ...e, status }, into, id);
}

/**
 * An entry with no object gets one (a meal of foods saved as a meal, as «Salva anche come
 * pasto» does on the composer): only when it has none; false when not his or already held.
 */
export const linkEntryItemVerb = defineVerb({
  name: "linkEntryItem",
  input: z.object({ id: z.string(), itemId: z.string() }),
  write: async (w, { id, itemId }) => {
    const rows = await w.change(
      entries,
      and(eq(entries.id, id), isNull(entries.itemId), isNull(entries.deletedAt))!,
      { itemId },
    );
    return rows.length === 1;
  },
});

export function linkEntryItem(
  db: Db,
  owner: Owner,
  id: string,
  itemId: string,
): Promise<boolean> {
  return call(db, owner, linkEntryItemVerb, { id, itemId });
}

/**
 * The day's reading of a running total (steps, BD-40) at `at`, if any: its live done entry at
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
        // a device's day is not a reading of the user's: a typed count goes beside it (BD-40)
        ne(entries.source, DEVICE),
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

/**
 * A live entry's note typed in its band (PAT-13; Q-387 (a): the old page's last doors move into the
 * box). Trimmed; "" takes it away; longer than `NOTE_MAX` refused. Answers the note it had ("" for
 * none), for «Annulla»; undefined when nothing changed (not his, no such entry, too long).
 */
export const setEntryNoteVerb = defineVerb({
  name: "setEntryNote",
  input: z.object({ id: z.string(), note: z.string(), now: time.optional() }),
  write: async (w, { id, note, now }) => {
    const text = note.trim();
    if (text.length > NOTE_MAX) return undefined;
    const [row] = await w.db
      .select({ note: entries.note })
      .from(entries)
      .where(
        and(ownedBy(entries, w.owner), eq(entries.id, id), isNull(entries.deletedAt)),
      )
      .for("update");
    if (!row) return undefined;
    await w.change(entries, eq(entries.id, id), { note: text });
    // on a reminder with nothing said yet: said now
    if (!row.note && text && now) await saidNow(w, id, now);
    return row.note;
  },
});

export async function setEntryNote(
  db: Db,
  owner: Owner,
  id: string,
  note: string,
  now: Date = new Date(),
): Promise<string | undefined> {
  if (note.trim().length > NOTE_MAX) return undefined;
  return call(db, owner, setEntryNoteVerb, { id, note, now });
}

/** A live row a device wrote, with its numbers. */
async function deviceRow(w: Writer, live: SQL) {
  const rows = await w.db
    .select({
      kind: entries.kind,
      day: entries.day,
      source: entries.source,
      startAt: entries.startAt,
      endAt: entries.endAt,
      field: entryValues.field,
      num: entryValues.num,
    })
    .from(entries)
    .leftJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), ownedBy(entryValues, w.owner)),
    )
    .where(and(ownedBy(entries, w.owner), live, eq(entries.source, DEVICE)));
  const count = (field: string) => Number(rows.find((r) => r.field === field)?.num);
  return rows[0] && { ...rows[0], count };
}

/**
 * `updateEntry` of a pasto or an «assunzione»: what it looks at in one read, then its writes together
 * (W-286 (2)). Null, nothing written: the row is a device's, or of another kind.
 */
async function saveEaten(
  w: Writer,
  { id, e, managed, leaves }: z.infer<typeof sheet>,
  columns: Partial<typeof entries.$inferInsert>,
): Promise<boolean | null> {
  const done = e.status === "done";
  const on = { entry: id, anew: e.day };
  const read = await w.underLock({
    entry: entryAsked(w.db, w.owner, id),
    ...((e.lines || leaves) && { repeat: repeatAsked(w, id) }),
    ...(e.lines && sourcesAsked(w, e.lines, { entry: id, saved: e.itemId })),
    ...(e.lines && done && driftAsked(w, e.lines, on)),
    ...(!e.lines && { tick: tickAsked(w, id, e.status) }),
  });
  const [row] = read.entry;
  if (!row) return false;
  if (row.source === DEVICE || !isEaten(row.kind)) return null;
  if (read.repeat) await keepRepeat(w, id, e.day, read.repeat);
  if (read.tick) await keepStatus(w, id, row.status, e.status, read.tick[0]);
  await w.changeLater(entries, eq(entries.id, id), columns);
  if (managed.length) await w.dropLater(entryValues, valuesIn(id, managed));
  await w.addLater(entryValues, valueRows(id, e.values, managed));
  if (e.lines) {
    const own = await ownLines(w, withSources(e.lines, read), done, on, read);
    await dropLines(w, id);
    await linesLater(w, id, own);
  }
  return true;
}

/**
 * Changes a live entry from its sheet or its composer, its state already judged by the time
 * (`updateEntry`): the entry's own columns; the values of `managed` fields only (a field the
 * form does not show keeps its value); and, when `e.lines` is given, its lines, written again
 * with the snapshot they carry (an old line keeps its own, ADR-0007). False when there is no
 * such live entry for this owner.
 */
export const updateEntryVerb = defineVerb({
  name: "updateEntry",
  input: sheet,
  write: async (w, asked, given) => {
    const { id, e, managed: all, now, leaves } = asked;
    const columns = {
      day: e.day,
      status: e.status,
      startAt: e.startAt,
      endAt: e.endAt,
      note: e.note,
      ...(e.itemId !== undefined ? { itemId: e.itemId } : {}),
      ...(e.confidence !== undefined ? { confidence: e.confidence } : {}),
    };
    const live = and(eq(entries.id, id), isNull(entries.deletedAt))!;
    const saved = isEaten(e.kind) ? await saveEaten(w, asked, columns) : null;
    if (saved !== null) return saved;
    if (e.lines !== undefined || leaves) await keepRepeat(w, id, e.day);
    let done = await w.change(entries, and(live, ne(entries.source, DEVICE))!, columns);
    let managed = all;
    if (done.length === 0) {
      // none: gone, or a row a device wrote (`beside.ts`), read only here
      const row = await deviceRow(w, live);
      if (!row) return false;
      const field = deviceField(row);
      if (field) {
        // its count, day and hours stay: a count typed on its sheet goes beside it; the sheet's
        // other values are the user's, on the row
        managed = all.filter((f) => f !== field);
        const typed = e.values.find((v) => v.field === field)?.num;
        if (all.includes(field) && typed != null && Number(typed) !== row.count(field))
          await putBeside(w, { ...row, field }, Number(typed), now ?? new Date(), given);
      }
      const [startAt, endAt] = [
        sameMinute(e.startAt, row.startAt),
        sameMinute(e.endAt, row.endAt),
      ];
      done = await w.change(
        entries,
        live,
        field ? { note: e.note } : { ...columns, startAt, endAt },
      );
    }
    if (done.length === 0) return false;
    const [had, has] = [w.changes.at(-1)!.before[0]!, done[0]!];
    if (e.lines === undefined && isEaten(has.kind))
      await keepStatus(w, id, String(had["status"]), has.status);
    if (managed.length > 0) await w.drop(entryValues, valuesIn(id, managed));
    await w.add(entryValues, valueRows(id, e.values, managed));
    if (e.lines !== undefined) {
      const ask = sourcesAsked(w, e.lines, { entry: id, saved: e.itemId });
      const read = Object.keys(ask).length ? await together(w.db, ask) : {};
      const lines = withSources(e.lines, read);
      const on = { entry: id, anew: e.day };
      const own = await ownLines(w, lines, has.status === "done", on);
      await dropLines(w, id);
      await linesLater(w, id, own);
    }
    return true;
  },
});

/**
 * An entry saved from its page. One planned, and not said done there, waits for its tick whatever
 * its hour (PL-42), as one moved on the rail (`stateMoved`).
 */
export async function updateEntry(
  db: Db,
  owner: Owner,
  id: string,
  e: CheckedEntry,
  managed: readonly string[],
): Promise<boolean> {
  const now = new Date();
  // with the user's slack, in one read (`statements.db.test.ts`)
  const [was] = await db
    .select({
      status: entries.status,
      kind: entries.kind,
      prefs: settings.prefs,
      repeats: sql<boolean>`exists (select 1 from ${catalogItems} b
        where b.user_id = "entries"."user_id" and b.catalog = 'block'
          and b.archived_at is null and b.deleted_at is null)`,
    })
    .from(entries)
    .leftJoin(settings, eq(settings.userId, entries.userId))
    .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)));
  if (!was) return false;
  const judged = was.status === "planned" ? stateMoved : stateAt;
  const status = judged(e.status, e.startAt, timingOf(was.prefs).slackMin, now);
  // said done there, at its hour: what the plan before it kept goes (`status.ts`)
  const past = was.status === "planned" && status === "done" && e.startAt;
  return call(db, owner, updateEntryVerb, {
    id,
    e: { ...e, status },
    managed: past ? [...managed, ...PAST_PLAN] : [...managed],
    now,
    leaves: was.status === "planned" && was.repeats && manyADay(was.kind),
  });
}
