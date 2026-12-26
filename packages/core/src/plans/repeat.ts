/**
 * core/plans/repeat.ts — «Ripeti» (PL-44): an entry repeated every day or on chosen weekdays, at an
 * hour or in a part of the day. It is a blocco (MOD-36): of the entry's kind with its foods, or of
 * its routine; from the day after, the day's Piano writes it as planned (`write-day.ts`, PL-40)
 * and its tick says done. The entry is linked to its blocco, so the same key on it, or on any row
 * the blocco wrote, changes the one repeat, never makes a second. Changed: the days to come and
 * the row still planned take the new hour, and a row still planned on a weekday taken off goes;
 * the amounts only when asked. Stopped: the blocco is archived and the row still planned goes;
 * what was done, or left planned on a day gone, stays. The same thing at the same hour or part is
 * one repeat, from whatever day it is asked (`repeatsOf`): an entry of it changes and stops that
 * one, and one moved to where another already stands becomes that other, on the days of both.
 * A command whose answer was lost is asked again by its id (`asked`, ADR-0070): stored once, and
 * its «Annulla» goes back before the first.
 */
import { and, eq, gte, inArray, isNull } from "drizzle-orm";
import * as z from "zod";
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
import {
  addDays,
  instantAt,
  isoWeekday,
  wallToDay,
  type DayClock,
  type IsoDate,
} from "../engines/time";
import { DAY_PART, DAY_PARTS, type DayPart } from "../entries/day-part";
import { dayClock, time } from "../entries/inputs";
import { trashPlannedVerb } from "../entries/trash";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { typeOfItem } from "../kinds/catalog";
import { isoDay, parseRecurrence } from "../kinds/recurrence";
import { hasLines } from "../kinds/traits";
import { wroteBy } from "../sync/list";
import { defineVerb, run, within, type Verb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { blockWhen, entryHead, FROM, INTO, OF, PART, TITLE } from "./blocks";
import { clockText } from "./day-type";
import {
  LOOSE,
  keptLines,
  repeatLine,
  storedLines,
  type RepeatLine,
} from "./repeat-lines";
import { writtenOn } from "./day-blocks";
import { repeatsOf } from "./write-day";

/** Every ISO weekday, Monday first. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
/** How a repeat on these weekdays, Monday first, is stored. */
export const recurrenceOn = (days: number[]) =>
  JSON.stringify(days.length === 7 ? { type: "daily" } : { type: "weekdays", days });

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

/** A command as the screen asks it: its id, and those before it whose answer never came. */
export const asked = z.object({ id: z.uuid(), lost: z.array(z.uuid()).max(20) });
export type Asked = z.infer<typeof asked>;

/** `before`: what the commands with no answer wrote; the «Annulla» goes back before them too. */
export type Repeated =
  | {
      ok: true;
      did: "made" | "changed";
      blockId: string;
      name: string;
      /** The days it comes back on now: with those of the repeat it was moved onto. */
      days: number[];
      before: Change[];
    }
  /** `gone`: not the user's live entry; `cannot`: no foods and no routine to repeat. */
  | { ok: false; refused: "gone" | "cannot" };

/** What an entry gives a blocco: its kind with its foods, or its routine. */
type What = {
  /** Its name, or its foods' names: cut to fit, it loses whole ones. */
  names: string[];
  area: string;
  kind: string | null;
  of: string | null;
  values: Record<string, string>;
  lines: RepeatLine[];
};

const registry = kindRegistry();
/** A meal's words that are not what was eaten: how its role was chosen. */
const NOT_KEPT = new Set(["roleSource"]);

/** The user's live entry of the day, not a part of another. */
async function entryRow(db: Db, owner: Owner, id: string) {
  const e = await entryHead(db, owner, id);
  return e?.parentId === null ? e : undefined;
}
type EntryRow = NonNullable<Awaited<ReturnType<typeof entryRow>>>;

/** An entry's lines, as a blocco repeats them: each with its values, one read. */
async function linesOf(db: Db, owner: Owner, id: string): Promise<RepeatLine[]> {
  const rows = await db
    .select({
      line: entryLines,
      field: entryLineValues.field,
      num: entryLineValues.num,
      source: entryLineValues.source,
    })
    .from(entryLines)
    .leftJoin(
      entryLineValues,
      and(ownedBy(entryLineValues, owner), eq(entryLineValues.lineId, entryLines.id)),
    )
    .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)))
    .orderBy(entryLines.position);
  const lines = new Map<string, Parameters<typeof repeatLine>[0]>();
  for (const { line, field, num, source } of rows) {
    const { itemId, productId, formatId, name, quantity, unit } = line;
    const l = lines.get(line.id) ?? {
      ...{ itemId, productId, formatId, name, quantity, unit },
      values: {},
    };
    if (field !== null) l.values[field] = String(num);
    if (field !== null && source !== null) l.sources = { ...l.sources, [field]: source };
    lines.set(line.id, l);
  }
  return [...lines.values()].map(repeatLine);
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
          names: [e.name ?? kind.name ?? ""],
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
    names:
      values["label"] || e.name
        ? [values["label"] || e.name!]
        : lines.map((l) => l.name).filter(Boolean),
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

const WHEN_FIELDS = ["when", "at", PART, "anchor", "offsetMin", "recurrence", FROM, INTO];

/** Its days and its hour or part, written whole, from `from` on: it stands by itself again. */
async function writeWhen(
  w: Writer,
  blockId: string,
  { days, at }: RepeatWhen,
  from: string,
) {
  const set = WEEKDAYS.filter((d) => days.includes(d));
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
    text("recurrence", recurrenceOn(set)),
    text(FROM, from),
    ...("part" in at
      ? [text(PART, at.part)]
      : [text("when", "time"), text("at", clockText(at.minute))]),
  ]);
}

/**
 * The first day a repeat asked now writes: the day after the entry it is asked on, or after today.
 * One already there keeps its own while that is still to come (the earliest of `starts`).
 */
function firstDay(starts: readonly string[], today: IsoDate, day: string): string {
  const next = addDays(today, 1);
  const [own] = [...starts].sort();
  if (own !== undefined) return own > next ? own : next;
  return addDays(day > today ? (day as IsoDate) : today, 1);
}

/** As many whole names as `max` holds; the first alone is cut when it does not fit. Pure. */
export function namesIn(names: readonly string[], max: number): string {
  const [first = "", ...more] = names.map((n) => n.trim());
  let name = first.slice(0, max).replace(/[\s,]+$/, "");
  for (const n of first.length > max ? [] : more) {
    if (name.length + 2 + n.length > max) break;
    name += ", " + n;
  }
  return name;
}

/** A name no live blocco has: this one, else with a number after it and, beside it, this one. */
async function freeName(w: Writer, names: readonly string[]) {
  const title = namesIn(names, NAME_MAX);
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? "" : " " + n;
    const name = namesIn(names, NAME_MAX - end.length) + end;
    if (!(await liveTwin(w.db, w.owner, "block", name)))
      return { name, title: n === 1 ? null : title };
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

/** Those rows at the new hour, or in the new part of the day; on a weekday taken off, gone. */
async function moveRows(
  w: Writer,
  blockId: string,
  today: string,
  { days, at }: RepeatWhen,
  clock: DayClock,
  now: Date,
) {
  const planned = await w.db
    .select({ id: entries.id, day: entries.day })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)))
    .for("update");
  const stays = (r: { day: string }) => days.includes(isoWeekday(r.day as IsoDate));
  const off = planned.filter((r) => !stays(r));
  await within(w, trashPlannedVerb, { ids: off.map((r) => r.id), at: now });
  for (const { id, day } of planned.filter(stays)) {
    await w.drop(
      entryValues,
      and(eq(entryValues.entryId, id), eq(entryValues.field, DAY_PART))!,
    );
    if ("part" in at)
      await w.add(entryValues, [{ entryId: id, field: DAY_PART, text: at.part }]);
    const minute = "part" in at ? null : wallToDay(at.minute, clock.boundaryMin);
    await w.change(entries, eq(entries.id, id), {
      startAt: minute === null ? null : instantAt(day as IsoDate, minute, clock),
      endAt: null,
    });
  }
}

/**
 * The entry as a command finds it, locked — two taps at once make one blocco, the second changes
 * it —, its blocco when it has one to change, and what the commands with no answer wrote: `done`
 * when this one is among them.
 */
async function found(
  w: Writer,
  p: { id: string; clock: DayClock; asked?: Asked | undefined },
) {
  await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, p.id)))
    .for("update");
  const e = await entryRow(w.db, w.owner, p.id);
  if (!e) return null;
  const { asked: ask } = p;
  const lost = ask ? await wroteBy(w.db, w.owner, [...ask.lost, ask.id]) : [];
  return {
    ...{ e, ...(await itsBlock(w.db, w.owner, p.id, e, p.clock)) },
    before: lost.flatMap((l) => l.rows),
    done: lost.some((l) => l.id === ask?.id),
  };
}

/** The blocco of this id, or the one it was moved into (`moveInto`). */
async function standing(db: Db, owner: Owner, id: string) {
  const seen = new Set<string>();
  let at = { blockId: id, old: await blockRow(db, owner, id) };
  for (;;) {
    seen.add(at.blockId);
    const into = at.old?.live ? undefined : at.old?.values[INTO];
    const old = into && !seen.has(into) ? await blockRow(db, owner, into) : null;
    if (!into || !old) return at;
    at = { blockId: into, old };
  }
}

/** The blocco an entry repeats by: its own, else the one that repeats its thing already. */
async function itsBlock(db: Db, owner: Owner, id: string, e: EntryRow, clock: DayClock) {
  const its = e.blockId ? await standing(db, owner, e.blockId) : null;
  // one it was moved into is its own, stopped or not
  if (its && (its.old?.live || its.blockId !== e.blockId)) return { ...its, same: null };
  const own = its?.old ?? null;
  const same = await repeatsOf(db, owner, id, e.day as IsoDate, clock);
  return same.id
    ? { blockId: same.id, old: await blockRow(db, owner, same.id), same }
    : { blockId: e.blockId, old: own, same };
}

/**
 * An entry of no blocco, or of one moved into this, is this one's from now on, so its key finds it
 * again; not where that one wrote its row the same day (one a day each).
 */
async function link(w: Writer, id: string, e: EntryRow, blockId: string) {
  if (
    e.blockId !== blockId &&
    !(await writtenOn(w.db, w.owner, e.day as IsoDate)).has(blockId)
  )
    await w.change(entries, eq(entries.id, id), { blockId });
}

/** A repeat ended: its blocco archived, its rows still planned gone. */
async function end(w: Writer, blockId: string, today: string, at: Date) {
  await w.change(catalogItems, eq(catalogItems.id, blockId), { archivedAt: at });
  const rows = await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)));
  await within(w, trashPlannedVerb, { ids: rows.map((r) => r.id), at });
}

/**
 * A repeat moved to where the same thing is repeated already (`into`): its rows still planned are
 * that one's, or go on a day it has written, and so are its entries from now on.
 */
async function moveInto(
  w: Writer,
  blockId: string,
  into: string,
  today: string,
  at: Date,
) {
  const rows = await w.db
    .select({ id: entries.id, day: entries.day })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)));
  for (const { id, day } of rows)
    if (!(await writtenOn(w.db, w.owner, day as IsoDate)).has(into))
      await w.change(entries, eq(entries.id, id), { blockId: into });
  await end(w, blockId, today, at);
  await w.add(catalogValues, [{ itemId: blockId, field: INTO, text: into }]);
}

const daysOf = (b: { recurrence: ReturnType<typeof parseRecurrence> }) =>
  b.recurrence?.type === "weekdays" ? b.recurrence.days : WEEKDAYS;

const madeOne = (rows: readonly Change[]) =>
  rows.some((c) => c.table === "catalog_items" && !c.before.length);

/** A command run under the screen's own id for it, when it has one. */
async function command<I extends { asked?: Asked | undefined }, R>(
  db: Db,
  owner: Owner,
  verb: Verb<I, R>,
  p: I,
): Promise<R> {
  const r = await run(db, owner, verb, p, { changeId: p.asked?.id });
  if (!r.ok) throw new Error(`${verb.name}: ${r.refused} ${r.detail}`);
  return r.value;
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
    /** Now: when a row still planned goes. */
    at: time,
    asked: asked.optional(),
  }),
  write: async (w, p, given): Promise<Repeated> => {
    const it = await found(w, p);
    if (!it) return { ok: false, refused: "gone" };
    const { e, before } = it;
    let { blockId: its, old } = it;
    const today = p.today as IsoDate;
    let when = p.when;
    const starts = old?.live ? [old.values[FROM] ?? today] : [];
    if (!it.done) {
      const same =
        it.same ?? (await repeatsOf(w.db, w.owner, p.id, e.day as IsoDate, p.clock));
      const there = same.at(p.when.at);
      if (there && there !== its) {
        // moved to where the same thing is repeated already: one repeat, on the days of both
        if (its && old?.live) await moveInto(w, its, there, today, p.at);
        its = there;
        old = await blockRow(w.db, w.owner, there);
        if (old?.live) starts.push(old.values[FROM] ?? today);
        const both = [...when.days, ...(old ? daysOf(old) : [])];
        when = { ...when, days: WEEKDAYS.filter((d) => both.includes(d)) };
      }
    }
    if (its && old) {
      const did = madeOne(before) ? "made" : "changed";
      const said = { ok: true, did, blockId: its, name: old.name, before } as const;
      if (it.done) return { ...said, days: daysOf(old) };
      // one stopped starts again, with this entry's amounts
      if (p.amounts || !old.live) {
        const what = await whatOf(w.db, w.owner, p.id, e);
        if (!what) return { ok: false, refused: "cannot" };
        await writeWhat(w, its, what);
      }
      if (!old.live)
        await w.change(catalogItems, eq(catalogItems.id, its), { archivedAt: null });
      await writeWhen(w, its, when, firstDay(starts, today, e.day));
      await moveRows(w, its, today, when, p.clock, p.at);
      await link(w, p.id, e, its);
      return { ...said, days: when.days };
    }
    // stored before, and its blocco deleted since
    if (it.done) return { ok: false, refused: "gone" };
    const what = await whatOf(w.db, w.owner, p.id, e);
    if (!what) return { ok: false, refused: "cannot" };
    const { name, title } = await freeName(w, what.names);
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "block", name },
    ]);
    const blockId = row!.id;
    await w.add(catalogValues, [
      { itemId: blockId, field: "area", text: what.area },
      ...(title ? [{ itemId: blockId, field: TITLE, text: title }] : []),
    ]);
    await writeWhat(w, blockId, what);
    await writeWhen(w, blockId, p.when, firstDay([], today, e.day));
    // an entry a ciclo's blocco wrote stays that one's: its day would write it again
    await link(w, p.id, e, blockId);
    return { ok: true, did: "made", blockId, name, days: when.days, before };
  },
});

/** «Ripeti» on the entry `id`: made, or its blocco changed. */
export function repeatEntry(
  db: Db,
  owner: Owner,
  p: z.infer<typeof repeatEntryVerb.input>,
): Promise<Repeated> {
  return command(db, owner, repeatEntryVerb, p);
}

export const stopRepeatVerb = defineVerb({
  name: "stopRepeat",
  input: z.object({
    id: z.string(),
    today: isoDay,
    clock: dayClock,
    at: time,
    asked: asked.optional(),
  }),
  /** What the commands with no answer wrote (`Repeated`'s `before`); false: nothing to stop. */
  write: async (w, p): Promise<Change[] | false> => {
    const { today, at } = p;
    const it = await found(w, p);
    if (it?.done) return it.before;
    if (!it?.blockId || !it.old?.live) return false;
    await link(w, p.id, it.e, it.blockId);
    await end(w, it.blockId, today, at);
    return it.before;
  },
});

/** The repeat of the entry `id` stopped; false when it has none. */
export function stopRepeat(
  db: Db,
  owner: Owner,
  p: z.infer<typeof stopRepeatVerb.input>,
): Promise<Change[] | false> {
  return command(db, owner, stopRepeatVerb, p);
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
  clock: DayClock,
): Promise<RepeatNow | null> {
  const e = await entryRow(db, owner, id);
  if (!e) return null;
  const { blockId, old: b } = await itsBlock(db, owner, id, e, clock);
  if (!blockId || !b?.live) return null;
  const when = blockWhen(b.values);
  return {
    days: daysOf(b),
    at:
      when.kind === "time"
        ? { minute: when.atMin % 1440 }
        : when.kind === "part"
          ? { part: when.part }
          : null,
    differs: b.values["kind"]
      ? await changed(db, owner, blockId, b.values["defaults"], id)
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
  const kept = keptLines(parts, defaults);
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
