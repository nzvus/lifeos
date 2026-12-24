/**
 * core/plans/repeat.ts — «Ripeti» (PL-44): an entry repeated every day or on chosen weekdays, at an
 * hour or in a part of the day. It is a blocco (MOD-36): of the entry's kind with its foods, or of
 * its routine; from the day after, the day's Piano writes it as planned (`write-day.ts`, PL-40)
 * and its tick says done. The entry is linked to its blocco, so the same key on it, or on any row
 * the blocco wrote, changes the one repeat, never makes a second. Changed: the days to come and
 * the row still planned take the new hour; the amounts only when asked. Stopped: the blocco is
 * archived and the row still planned goes; what was done, or left planned on a day gone, stays.
 */
import { and, eq, gte, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { NAME_MAX } from "../catalog/family";
import { liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { DAY_PART, DAY_PARTS, type DayPart } from "../entries/day-part";
import { dayClock, time } from "../entries/inputs";
import { trashPlannedVerb } from "../entries/trash";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { typeOfItem } from "../kinds/catalog";
import { isoDay, parseRecurrence } from "../kinds/recurrence";
import { hasLines } from "../kinds/traits";
import { call, defineVerb, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { blockWhen, FROM, OF, PART } from "./blocks";
import { clockText } from "./day-type";
import {
  LOOSE,
  readLines,
  repeatLine,
  storedLines,
  type RepeatLine,
} from "./repeat-lines";

/** Every ISO weekday, Monday first. */
const DAYS = [1, 2, 3, 4, 5, 6, 7];

/** When it comes back: its ISO weekdays, and a clock minute (0…1439) or a part of the day. */
export type RepeatWhen = {
  days: number[];
  at: { minute: number } | { part: DayPart };
};
export const repeatWhen = z.object({
  days: z.array(z.number().int().min(1).max(7)).min(1),
  at: z.union([
    z.object({ minute: z.number().int().min(0).max(1439) }),
    z.object({ part: z.enum(DAY_PARTS) }),
  ]),
});

export type Repeated =
  | { ok: true; did: "made" | "changed"; blockId: string; name: string }
  /** `gone`: not the user's live entry; `cannot`: no foods and no routine to repeat. */
  | { ok: false; refused: "gone" | "cannot" };

/** What an entry gives a blocco: its kind with its foods, or its routine. */
type What = {
  name: string;
  area: string;
  kind: string | null;
  of: string | null;
  values: Record<string, string>;
  lines: RepeatLine[];
};

const registry = kindRegistry();
/** A meal's words that are not what was eaten: how its role was chosen. */
const NOT_KEPT = new Set(["roleSource"]);

async function entryRow(db: Db, owner: Owner, id: string) {
  const [e] = await db
    .select({
      kind: entries.kind,
      day: entries.day,
      blockId: entries.blockId,
      itemId: entries.itemId,
      itemName: catalogItems.name,
      catalog: catalogItems.catalog,
    })
    .from(entries)
    .leftJoin(
      catalogItems,
      and(eq(catalogItems.id, entries.itemId), eq(catalogItems.userId, entries.userId)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        isNull(entries.parentId),
        isNull(entries.deletedAt),
      ),
    );
  return e;
}
type EntryRow = NonNullable<Awaited<ReturnType<typeof entryRow>>>;

/** An entry's lines, as a blocco repeats them. */
async function linesOf(db: Db, owner: Owner, id: string): Promise<RepeatLine[]> {
  const rows = await db
    .select({
      id: entryLines.id,
      itemId: entryLines.itemId,
      productId: entryLines.productId,
      formatId: entryLines.formatId,
      name: entryLines.name,
      quantity: entryLines.quantity,
      unit: entryLines.unit,
    })
    .from(entryLines)
    .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)))
    .orderBy(entryLines.position);
  if (rows.length === 0) return [];
  const values = await db
    .select({
      lineId: entryLineValues.lineId,
      field: entryLineValues.field,
      num: entryLineValues.num,
    })
    .from(entryLineValues)
    .where(
      and(
        ownedBy(entryLineValues, owner),
        inArray(
          entryLineValues.lineId,
          rows.map((r) => r.id),
        ),
      ),
    );
  return rows.map(({ id: line, ...l }) =>
    repeatLine({
      ...l,
      values: Object.fromEntries(
        values.flatMap((v) => (v.lineId === line ? [[v.field, String(v.num)]] : [])),
      ),
    }),
  );
}

/** What the entry repeats, or null when it is neither foods nor a routine. */
async function whatOf(
  db: Db,
  owner: Owner,
  id: string,
  e: EntryRow,
): Promise<What | null> {
  if (!registry.has(e.kind)) return null;
  const kind = registry.get(e.kind);
  if (!hasLines(kind)) {
    const t = e.catalog ? typeOfItem(e.catalog) : undefined;
    return e.itemId && t?.savedFrom?.kind === e.kind && t.savedFrom.parts === "children"
      ? {
          name: e.itemName ?? kind.name,
          area: t.area,
          kind: null,
          of: e.itemId,
          values: {},
          lines: [],
        }
      : null;
  }
  const [lines, rows] = await Promise.all([
    linesOf(db, owner, id),
    db
      .select({
        field: entryValues.field,
        num: entryValues.num,
        text: entryValues.text,
        bool: entryValues.bool,
      })
      .from(entryValues)
      .where(and(ownedBy(entryValues, owner), eq(entryValues.entryId, id))),
  ]);
  if (!lines.some((l) => Number(l.quantity) > 0)) return null;
  const known = new Set(kind.fields.map((f) => f.key));
  const values: Record<string, string> = {};
  for (const r of rows) {
    const v =
      r.num !== null
        ? String(Number(r.num))
        : (r.text ?? (r.bool === null ? null : String(r.bool)));
    if (v !== null && known.has(r.field) && !NOT_KEPT.has(r.field)) values[r.field] = v;
  }
  return {
    name:
      values["label"] ||
      e.itemName ||
      lines
        .map((l) => l.name)
        .filter(Boolean)
        .join(", "),
    area: "Cibo",
    kind: e.kind,
    of: e.itemId,
    values,
    lines,
  };
}

/** What the blocco holds, written whole: its foods with its kind, or its routine. */
async function writeWhat(w: Writer, blockId: string, what: What) {
  await w.drop(catalogParts, eq(catalogParts.itemId, blockId));
  await w.drop(
    catalogValues,
    and(
      eq(catalogValues.itemId, blockId),
      inArray(catalogValues.field, ["kind", "defaults", OF]),
    )!,
  );
  if (what.kind === null) {
    await w.add(catalogParts, [{ itemId: blockId, position: 0, partItemId: what.of! }]);
    return;
  }
  const { parts, loose } = storedLines(what.lines);
  await w.add(
    catalogParts,
    parts.map((p) => ({ itemId: blockId, ...p })),
  );
  await w.add(catalogValues, [
    { itemId: blockId, field: "kind", text: what.kind },
    {
      itemId: blockId,
      field: "defaults",
      text: JSON.stringify({
        ...what.values,
        ...(loose.length ? { [LOOSE]: loose } : {}),
      }),
    },
    ...(what.of ? [{ itemId: blockId, field: OF, refItemId: what.of }] : []),
  ]);
}

const WHEN_FIELDS = ["when", "at", PART, "anchor", "offsetMin", "recurrence", FROM];

/** Its days and its hour or part, written whole, from `from` on. */
async function writeWhen(
  w: Writer,
  blockId: string,
  { days, at }: RepeatWhen,
  from: string,
) {
  const set = DAYS.filter((d) => days.includes(d));
  await w.drop(
    catalogValues,
    and(eq(catalogValues.itemId, blockId), inArray(catalogValues.field, WHEN_FIELDS))!,
  );
  const text = (field: string, value: string) => ({
    itemId: blockId,
    field,
    text: value,
  });
  await w.add(catalogValues, [
    text(
      "recurrence",
      JSON.stringify(
        set.length === 7 ? { type: "daily" } : { type: "weekdays", days: set },
      ),
    ),
    text(FROM, from),
    ...("part" in at
      ? [text(PART, at.part)]
      : [text("when", "time"), text("at", clockText(at.minute))]),
  ]);
}

/** A name no live blocco has: this one, else with a number after it. */
async function freeName(w: Writer, wanted: string): Promise<string> {
  const base = wanted.trim().slice(0, NAME_MAX).trim();
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? "" : " " + n;
    const name = base.slice(0, NAME_MAX - end.length).trim() + end;
    if (!(await liveTwin(w.db, w.owner, "block", name))) return name;
  }
}

/** The values of a blocco of the user, archived or not; null when there is none to change. */
async function blockRow(db: Db, owner: Owner, id: string) {
  const [row] = await db
    .select({ name: catalogItems.name, archivedAt: catalogItems.archivedAt })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, "block"),
        isNull(catalogItems.deletedAt),
      ),
    );
  if (!row) return null;
  const rows = await db
    .select({
      field: catalogValues.field,
      text: catalogValues.text,
      ref: catalogValues.refItemId,
    })
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, id)));
  const values = Object.fromEntries(
    rows.map((r) => [r.field, r.text ?? r.ref ?? undefined]),
  );
  const recurrence = parseRecurrence(values["recurrence"]);
  // one that comes with a ciclo's step is the ciclo's: «Ripeti» makes its own beside it
  return recurrence?.type === "inCycle"
    ? null
    : { ...row, live: row.archivedAt === null, values, recurrence };
}

/** The rows the blocco wrote from `today` on, still planned: what a change and a stop reach. */
const stillPlanned = (blockId: string, today: string) =>
  and(
    eq(entries.blockId, blockId),
    eq(entries.source, "template"),
    eq(entries.status, "planned"),
    gte(entries.day, today),
    isNull(entries.deletedAt),
  )!;

/** Those rows at the new hour, or in the new part of the day with none. */
async function moveRows(
  w: Writer,
  blockId: string,
  today: string,
  at: RepeatWhen["at"],
  clock: DayClock,
) {
  const rows = await w.db
    .select({ id: entries.id, day: entries.day })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)))
    .for("update");
  for (const { id, day } of rows) {
    await w.drop(
      entryValues,
      and(eq(entryValues.entryId, id), eq(entryValues.field, DAY_PART))!,
    );
    if ("part" in at)
      await w.add(entryValues, [{ entryId: id, field: DAY_PART, text: at.part }]);
    const minute =
      "part" in at ? null : at.minute < clock.boundaryMin ? at.minute + 1440 : at.minute;
    await w.change(entries, eq(entries.id, id), {
      startAt: minute === null ? null : instantAt(day as IsoDate, minute, clock),
      endAt: null,
    });
  }
}

export const repeatEntryVerb = defineVerb({
  name: "repeatEntry",
  input: z.object({
    id: z.string(),
    when: repeatWhen,
    /** The amounts of this entry from now on, over those the blocco repeats. */
    amounts: z.boolean(),
    today: isoDay,
    clock: dayClock,
  }),
  write: async (w, p, given): Promise<Repeated> => {
    // locked: two taps at once make one blocco, the second changes it
    await w.db
      .select({ id: entries.id })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), eq(entries.id, p.id)))
      .for("update");
    const e = await entryRow(w.db, w.owner, p.id);
    if (!e) return { ok: false, refused: "gone" };
    const old = e.blockId ? await blockRow(w.db, w.owner, e.blockId) : null;
    const today = p.today as IsoDate;
    if (e.blockId && old) {
      // one stopped starts again, with this entry's amounts
      if (p.amounts || !old.live) {
        const what = await whatOf(w.db, w.owner, p.id, e);
        if (!what) return { ok: false, refused: "cannot" };
        await writeWhat(w, e.blockId, what);
      }
      if (!old.live)
        await w.change(catalogItems, eq(catalogItems.id, e.blockId), {
          archivedAt: null,
        });
      await writeWhen(w, e.blockId, p.when, addDays(today, 1));
      await moveRows(w, e.blockId, today, p.when.at, p.clock);
      return { ok: true, did: "changed", blockId: e.blockId, name: old.name };
    }
    const what = await whatOf(w.db, w.owner, p.id, e);
    if (!what) return { ok: false, refused: "cannot" };
    const name = await freeName(w, what.name);
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "block", name },
    ]);
    const blockId = row!.id;
    await w.add(catalogValues, [{ itemId: blockId, field: "area", text: what.area }]);
    await writeWhat(w, blockId, what);
    await writeWhen(
      w,
      blockId,
      p.when,
      addDays(e.day > today ? (e.day as IsoDate) : today, 1),
    );
    // an entry a ciclo's blocco wrote stays that one's: its day would write it again
    if (!e.blockId) await w.change(entries, eq(entries.id, p.id), { blockId });
    return { ok: true, did: "made", blockId, name };
  },
});

/** «Ripeti» on the entry `id`: made, or its blocco changed. */
export function repeatEntry(
  db: Db,
  owner: Owner,
  p: z.infer<typeof repeatEntryVerb.input>,
): Promise<Repeated> {
  return call(db, owner, repeatEntryVerb, p);
}

export const stopRepeatVerb = defineVerb({
  name: "stopRepeat",
  input: z.object({ id: z.string(), today: isoDay, at: time }),
  write: async (w, { id, today, at }) => {
    const e = await entryRow(w.db, w.owner, id);
    const old = e?.blockId ? await blockRow(w.db, w.owner, e.blockId) : null;
    if (!e?.blockId || !old?.live) return false;
    await w.change(catalogItems, eq(catalogItems.id, e.blockId), { archivedAt: at });
    const rows = await w.db
      .select({ id: entries.id })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), stillPlanned(e.blockId, today)));
    await within(w, trashPlannedVerb, { ids: rows.map((r) => r.id), at });
    return true;
  },
});

/** The repeat of the entry `id` stopped; false when it has none. */
export function stopRepeat(
  db: Db,
  owner: Owner,
  id: string,
  today: IsoDate,
  at: Date = new Date(),
): Promise<boolean> {
  return call(db, owner, stopRepeatVerb, { id, today, at });
}

/** How an entry repeats now, for the key's panel; null: it does not. */
export type RepeatNow = {
  days: number[];
  /** Its hour or part; null for one placed by another (after waking, before a session). */
  at: RepeatWhen["at"] | null;
  /** This entry's foods or amounts are not the ones repeated. */
  differs: boolean;
};

export async function readRepeat(
  db: Db,
  owner: Owner,
  id: string,
): Promise<RepeatNow | null> {
  const e = await entryRow(db, owner, id);
  const b = e?.blockId ? await blockRow(db, owner, e.blockId) : null;
  if (!e?.blockId || !b?.live) return null;
  const when = blockWhen(b.values);
  return {
    days: b.recurrence?.type === "weekdays" ? b.recurrence.days : DAYS,
    at:
      when.kind === "time"
        ? { minute: when.atMin % 1440 }
        : when.kind === "part"
          ? { part: when.part }
          : null,
    differs: b.values["kind"]
      ? await changed(db, owner, e.blockId, b.values["defaults"], id)
      : false,
  };
}

/** Whether an entry's foods, their amounts or its servings are not the blocco's. */
async function changed(
  db: Db,
  owner: Owner,
  blockId: string,
  stored: string | undefined,
  id: string,
): Promise<boolean> {
  const defaults = JSON.parse(stored ?? "{}") as Record<string, unknown>;
  const [parts, lines, servings] = await Promise.all([
    db
      .select({
        position: catalogParts.position,
        partItemId: catalogParts.partItemId,
        quantity: catalogParts.quantity,
        unit: catalogParts.unit,
        defaults: catalogParts.defaults,
      })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, blockId))),
    linesOf(db, owner, id),
    db
      .select({ num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, "servings"),
        ),
      ),
  ]);
  const kept = readLines(parts, defaults);
  if (!kept) return false;
  const said = (ls: readonly RepeatLine[], n: unknown) =>
    JSON.stringify([
      Number(n ?? 1),
      ls
        .filter((l) => Number(l.quantity) > 0)
        .map((l) => [l.itemId ?? l.name, Number(l.quantity)]),
    ]);
  return said(kept, defaults["servings"]) !== said(lines, servings[0]?.num);
}
