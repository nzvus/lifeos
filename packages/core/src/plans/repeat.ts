/**
 * core/plans/repeat.ts — «Ripeti» (PL-44): an entry repeated every day or on chosen weekdays, at an
 * hour or in a part of the day. It is a blocco (MOD-36): of the entry's kind with its foods, of a
 * kind alone (W-283: what comes back of it, `repeat-kind.ts`), or of its thing, a routine, an
 * esercizio alone or a percorso (`repeat-thing.ts`); from the day
 * after, the day's Piano writes it as planned (`write-day.ts`, PL-40)
 * and its tick says done. The entry is linked to its blocco, so the same key on it, or on any row
 * the blocco wrote, changes the one repeat, never makes a second. Changed: the days to come and
 * the row still planned take the new hour, and a row still planned on a weekday taken off goes; one
 * given another hour for that day only stays as it is;
 * the amounts only when asked. Stopped: the blocco is archived and the row still planned goes;
 * what was done, a session begun, or what was left planned on a day gone, stays. The same thing at
 * the same hour or part is one repeat, from whatever day it is asked (`repeatsOf`): an entry of it
 * changes and stops that one, and one moved to where another already stands becomes that other, on
 * the days of both.
 * A command whose answer was lost is asked again by its id (`asked`, ADR-0070): stored once, and
 * its «Annulla» goes back before the first.
 */
import { and, eq, gte, inArray, isNull, not, or, sql } from "drizzle-orm";
import * as z from "zod";
import { NAME_MAX } from "../catalog/family";
import { liveTwin } from "../catalog/live";
import { clockFrom } from "../day/read";
import { dayMinute } from "../day/timeline";
import type { Db } from "../db/db";
import { Stale } from "../db/whole";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryValues,
} from "../db/schema";
import {
  addDays,
  instantAt,
  isoWeekday,
  logicalDay,
  wallToDay,
  type DayClock,
  type IsoDate,
} from "../engines/time";
import { begun, holdWithParts } from "../entries/begun";
import { DAY_PART, DAY_PARTS, type DayPart } from "../entries/day-part";
import { dayClock, time } from "../entries/inputs";
import { trashPlannedVerb } from "../entries/trash";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { typeOfItem } from "../kinds/catalog";
import { isoDay, parseRecurrence } from "../kinds/recurrence";
import { hasLines } from "../kinds/traits";
import { defineVerb, run, within, type Verb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { blockWhen, FROM, INTO, OF, PART, TITLE, type BlockWhen } from "./blocks";
import { LASTS, ownLength } from "./own-length";
import {
  AREA_OF,
  comesAlone,
  comesEmpty,
  hasLength,
  lengthOf,
  spanAt,
  standsWhen,
  valuesAgain,
} from "./repeat-kind";
import {
  LOOSE,
  keptLines,
  repeatLine,
  storedLines,
  type RepeatLine,
  type RepeatPart,
} from "./repeat-lines";
import {
  blockRow,
  endsOf,
  itsBlock,
  readBlockOf,
  readThing,
  repeatsOf,
  type Thing,
} from "./repeat-read";
import { comesBackAs, entryMade } from "./repeat-thing";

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
  /** `gone`: not the user's live entry; `cannot`: nothing in it to repeat. */
  | { ok: false; refused: "gone" | "cannot" };

/** What an entry gives a blocco: its kind with its foods, or its thing. */
type What = {
  /** Its name, or its foods' names: cut to fit, it loses whole ones. */
  names: string[];
  area: string;
  kind: string | null;
  of: string | null;
  values: Record<string, string>;
  lines: RepeatLine[];
  /** How long it lasts, for a night, a nap or a percorso (minutes). */
  lasts?: number | null;
};

const registry = kindRegistry();
/** A meal's words that are not what was eaten: how its role was chosen. */
const NOT_KEPT = new Set(["roleSource"]);

/** A kind's names on the screen, which has them: a blocco of a kind alone is called by its own. */
type Names = Readonly<Record<string, string>> | undefined;

/** How long the entry lasts; null: no length of its own. */
function longOf(e: Thing) {
  const own = e.onDay.find((v) => v.id === e.id);
  return own ? lengthOf(registry.get(e.kind), endsOf(own)) : null;
}

/** An entry of a kind alone, with what comes back of it. */
function aloneOf(e: Thing, names: Names): What {
  const kind = registry.get(e.kind);
  return {
    names: [names?.[kind.key] ?? kind.key],
    area: AREA_OF[kind.domain],
    kind: kind.key,
    of: null,
    values: valuesAgain(kind, e.values),
    lines: [],
    lasts: longOf(e),
  };
}

/** What the entry repeats, or null when it is no foods, of no thing and no kind that comes alone. */
function whatOf(e: Thing, names?: Names): What | null {
  if (!registry.has(e.kind)) return null;
  const kind = registry.get(e.kind);
  if (comesAlone(kind)) return aloneOf(e, names);
  if (!hasLines(kind)) {
    const t = e.catalog ? typeOfItem(e.catalog) : undefined;
    return e.itemId && t && comesBackAs(e.catalog!, e.kind)
      ? {
          names: [e.name ?? kind.name ?? ""],
          area: t.area,
          kind: null,
          of: e.itemId,
          values: {},
          lines: [],
          lasts: entryMade(e.catalog!)?.made === "along" ? longOf(e) : null,
        }
      : null;
  }
  const lines = e.lines.map(repeatLine);
  if (!lines.some((l) => Number(l.quantity) > 0)) return null;
  const known = new Set(kind.fields.map((f) => f.key));
  const values: Record<string, string> = {};
  for (const [field, v] of Object.entries(e.values))
    if (v != null && known.has(field) && !NOT_KEPT.has(field)) values[field] = v;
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

type BlockValue = { field: string; text?: string; num?: string; refItemId?: string };

/** What the blocco holds: its foods with its kind, or its thing. */
function heldBy(what: What) {
  const long: BlockValue[] = what.lasts
    ? [{ field: LASTS, num: String(what.lasts) }]
    : [];
  if (what.kind === null)
    return { parts: [{ position: 0, partItemId: what.of! }], values: long };
  const { parts, loose } = storedLines(what.lines);
  const defaults = { ...what.values, ...(loose.length ? { [LOOSE]: loose } : {}) };
  const values: BlockValue[] = [
    { field: "kind", text: what.kind },
    { field: "defaults", text: JSON.stringify(defaults) },
    ...(what.of ? [{ field: OF, refItemId: what.of }] : []),
    ...long,
  ];
  return { parts, values };
}
const WHAT_FIELDS = ["kind", "defaults", OF];

/** «08:30»: how a blocco's `at` is stored (`blockWhen` reads it back). */
const clockText = (min: number) =>
  String(Math.floor(min / 60) % 24).padStart(2, "0") +
  ":" +
  String(min % 60).padStart(2, "0");

/** Its days and its hour or part, from `from` on. */
function whenValues({ days, at }: RepeatWhen, from: string): BlockValue[] {
  return [
    { field: "recurrence", text: recurrenceOn(WEEKDAYS.filter((d) => days.includes(d))) },
    { field: FROM, text: from },
    ...("part" in at
      ? [{ field: PART, text: at.part }]
      : [
          { field: "when", text: "time" },
          { field: "at", text: clockText(at.minute) },
        ]),
  ];
}
const WHEN_FIELDS = ["when", "at", PART, "anchor", "offsetMin", "recurrence", FROM, INTO];

const valuesNamed = (blockId: string, fields: string[]) =>
  and(eq(catalogValues.itemId, blockId), inArray(catalogValues.field, fields))!;
const ofBlock = (blockId: string, values: BlockValue[]) =>
  values.map((v) => ({ itemId: blockId, ...v }));

/** A blocco's days and hour written whole: it stands by itself again; what it holds is as it was. */
export async function writeWhen(
  w: Writer,
  blockId: string,
  when: RepeatWhen,
  from: string,
) {
  await w.dropLater(catalogValues, valuesNamed(blockId, WHEN_FIELDS));
  await w.addLater(catalogValues, ofBlock(blockId, whenValues(when, from)));
}

/**
 * The blocco written whole, a statement a table: its days and hour, and what it holds. `made`: it
 * is new, with these values more: nothing to drop.
 */
async function writeBlock(
  w: Writer,
  blockId: string,
  p: { what: What; when: BlockValue[]; made?: BlockValue[] },
) {
  const { parts, values } = heldBy(p.what);
  if (!p.made) {
    await w.dropLater(catalogParts, eq(catalogParts.itemId, blockId));
    const its = [...WHAT_FIELDS, ...WHEN_FIELDS, ...(p.what.lasts ? [LASTS] : [])];
    await w.dropLater(catalogValues, valuesNamed(blockId, its));
  }
  await w.addLater(
    catalogParts,
    parts.map((x) => ({ itemId: blockId, ...x })),
  );
  const all = [...(p.made ?? []), ...values, ...p.when];
  await w.addLater(catalogValues, ofBlock(blockId, all));
}

/**
 * The first day a repeat asked now writes: the day after the entry it is asked on, or after today.
 * One already there keeps its own while that is still to come (the earliest of `starts`).
 */
export function firstDay(starts: readonly string[], today: IsoDate, day: string): string {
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
async function freeName(w: Writer, e: Thing, names: readonly string[]) {
  // as the entry was read with them; one that differs by its case alone is the database's to say
  const taken = async (name: string) =>
    e.names.includes(name) ||
    (e.names.some((n) => n.toLowerCase() === name.toLowerCase()) &&
      !!(await liveTwin(w.db, w.owner, "block", name)));
  const title = namesIn(names, NAME_MAX);
  for (let n = 1; ; n += 1) {
    const end = n === 1 ? "" : " " + n;
    const name = namesIn(names, NAME_MAX - end.length) + end;
    if (!(await taken(name))) return { name, title: n === 1 ? null : title };
  }
}

/**
 * What the user typed on a row still planned: its note, or a value of a kind that comes back empty
 * (`comesEmpty`: a peso, an umore, a night's score). Nobody else could say it again.
 */
const empties = registry.all.filter(comesEmpty);
const typed = sql`(${entries.note} <> '' or (${inArray(
  entries.kind,
  empties.map((k) => k.key),
)} and exists (select 1 from ${entryValues} v where v.entry_id = "entries"."id" and v.field in (${sql.join(
  [...new Set(empties.flatMap((k) => k.fields.map((f) => f.key)))].map((f) => sql`${f}`),
  sql`, `,
)}))))`;

/**
 * The rows the blocco wrote from `today` on, still to begin and with nothing typed on them: what a
 * change and a stop reach.
 */
const stillPlanned = (blockId: string, today: string) =>
  and(
    eq(entries.blockId, blockId),
    eq(entries.source, "template"),
    eq(entries.status, "planned"),
    gte(entries.day, today),
    isNull(entries.deletedAt),
    not(begun),
    not(typed),
  )!;

/** A repeat as it stands: its hour or part (null: placed by another), its days, its first day. */
export const standOf = (b: {
  id: string;
  when: BlockWhen;
  recurrence: ReturnType<typeof parseRecurrence>;
  from?: string | null | undefined;
}) => ({ id: b.id, at: placeOf(b.when), days: daysOf(b), from: b.from ?? null });
export type Stand = ReturnType<typeof standOf>;
/** The same of a blocco read with its entry. */
const standOfRow = (b: NonNullable<ReturnType<typeof blockRow>>) =>
  standOf({ ...b, when: blockWhen(b.values), from: b.values[FROM] });

/** What says where a blocco's row stands on its day: its hour, or its part of the day. */
const PLACE = {
  ...{ id: entries.id, day: entries.day, kind: entries.kind },
  ...{ startAt: entries.startAt, endAt: entries.endAt },
  part: entryValues.text,
};
const partOf = and(
  eq(entryValues.entryId, entries.id),
  eq(entryValues.userId, entries.userId),
  eq(entryValues.field, DAY_PART),
);
type Ends = { startAt: Date | null; endAt: Date | null };
/** Whether the user gave a row a place of its own, that day only: not where its repeat put it. */
function movedBy(
  r: Ends & { day: string; kind: string; part: string | null },
  at: Stand["at"],
  clock: DayClock,
) {
  if (!at) return false;
  if ("part" in at) return r.startAt !== null || r.part !== at.part;
  const its = registry.has(r.kind) ? standsWhen(registry.get(r.kind), r) : r.startAt;
  const minute = its && dayMinute(its, r.day as IsoDate, clock);
  return minute !== wallToDay(at.minute, clock.boundaryMin);
}

/** The blocco's own length, read when one of these rows lasts and has no hour yet; null: none. */
async function lengthKept(
  w: Writer,
  blockId: string,
  rows: readonly (Ends & { kind: string })[],
) {
  const bare = (r: { kind: string; endAt: Date | null }) =>
    !r.endAt && registry.has(r.kind) && hasLength(registry.get(r.kind));
  if (!rows.some(bare)) return null;
  return ownLength(w.db, w.owner, blockId);
}

/**
 * Held to the end of the command: two taps, or Oggi's first opening (`write-day.ts`), come one
 * after the other. `no key update`: what only names the blocco goes on.
 */
export const holdBlock = (
  w: Writer,
  blockId: string,
  how: "update" | "no key update" = "update",
) =>
  w.db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, blockId)))
    .for(how);

/**
 * A repeat held (`holdBlock`) as it was read ahead of the wait; stopped, started again, or on other
 * days or at another hour since, the command reads it again (W-287).
 */
async function heldAs(w: Writer, was: Stand, live: boolean) {
  await holdBlock(w, was.id, "no key update");
  // a statement of its own: it sees what the one that held it wrote
  const now = blockRow(await readBlockOf(w.db, w.owner, was.id), was.id);
  if (now?.live !== live || JSON.stringify(standOfRow(now)) !== JSON.stringify(was))
    throw new Stale("a repeat changed since it was read");
}

/**
 * Those rows at the new hour, or in the new part of the day; on a weekday taken off, gone. One
 * given another hour for that day only stays as it is (PL-44; `calendar.md`): `was` says where the
 * repeat stood, `came` whether each row of the one moved into it was moved so.
 */
export async function moveRows(
  w: Writer,
  blockId: string,
  today: string,
  { days, at }: RepeatWhen,
  p: {
    clock: DayClock;
    at: Date;
    was: Stand["at"];
    came?: ReadonlyMap<string, boolean> | undefined;
  },
) {
  const { clock } = p;
  // the blocco as it is now first: a row written before that is among them
  await w.send();
  const rows = await w.db
    .select(PLACE)
    .from(entries)
    .leftJoin(entryValues, partOf)
    .where(and(ownedBy(entries, w.owner), stillPlanned(blockId, today)))
    .for("update", { of: entries });
  const planned = rows.filter((r) => !(p.came?.get(r.id) ?? movedBy(r, p.was, clock)));
  const stays = (r: { day: string }) => days.includes(isoWeekday(r.day as IsoDate));
  const off = planned.filter((r) => !stays(r));
  if (off.length)
    await within(w, trashPlannedVerb, { ids: off.map((r) => r.id), at: p.at });
  // a night, a nap or a percorso that had no hour has no length of its own: its blocco's
  const long = "part" in at ? null : await lengthKept(w, blockId, planned);
  for (const { id, day, kind, ...ends } of planned.filter(stays)) {
    await w.dropLater(
      entryValues,
      and(eq(entryValues.entryId, id), eq(entryValues.field, DAY_PART))!,
    );
    if ("part" in at)
      await w.addLater(entryValues, [{ entryId: id, field: DAY_PART, text: at.part }]);
    const minute = "part" in at ? null : wallToDay(at.minute, clock.boundaryMin);
    const to = minute === null ? null : instantAt(day as IsoDate, minute, clock);
    const own = registry.has(kind) ? registry.get(kind) : null;
    await w.changeLater(
      entries,
      eq(entries.id, id),
      own ? spanAt(own, to, lengthOf(own, ends) ?? long) : { startAt: to, endAt: null },
    );
  }
}

/** The user's clock and the day it is; left out, they are read with the entry (`found`). */
const itsClock = z.object({ today: isoDay.optional(), clock: dayClock.optional() });

/**
 * The entry as a command finds it, locked — two taps at once make one blocco, the second changes
 * it — with the blocco it names (`held`: a day of that one acted on, `repeat-day.ts`, comes before or after), its blocco when
 * it has one to change, and what the commands with no answer wrote: `done` when this one is among
 * them.
 */
async function found(
  w: Writer,
  p: { id: string; at: Date; asked?: Asked | undefined } & z.infer<typeof itsClock>,
  more?: Parameters<typeof readThing>[3],
) {
  const its = and(ownedBy(entries, w.owner), eq(entries.id, p.id));
  const [first] = await w.db.select({ held: sql<string | null>`held` }).from(
    sql`(with it as (select id, block_id from ${entries} where ${its} for update),
      block as (select id from ${catalogItems} where ${ownedBy(catalogItems, w.owner)}
        and id = (select block_id from it) for no key update)
      select (select id from block) as held) as one`,
  );
  // a statement of its own: it sees what the one that held the lock wrote
  const { asked: ask } = p;
  const lost = ask ? [...ask.lost, ask.id] : [];
  const e = await readThing(w.db, w.owner, p.id, { ...more, lost });
  if (!e) return null;
  w.holds([p.id, ...e.held, ...(first!.held ? [first!.held] : [])]);
  const clock = p.clock ?? clockFrom(e.set).clock;
  return {
    ...{ e, clock, today: p.today ?? logicalDay(p.at, clock), ...itsBlock(e, clock) },
    held: first!.held,
    before: e.lost.flatMap((l) => l.rows),
    done: e.lost.some((l) => l.id === ask?.id),
  };
}

/**
 * An entry of no blocco, or of one moved into this, is this one's from now on, so its key finds it
 * again; not where that one wrote its row the same day (one a day each).
 */
async function link(w: Writer, e: Thing, blockId: string) {
  if (e.blockId !== blockId && !e.written.includes(blockId))
    await w.changeLater(entries, eq(entries.id, e.id), { blockId });
}

/**
 * A repeat ended: its blocco archived, its rows still planned gone, each with its esercizi at the
 * same instant (`entries/trash.ts`); a row it wrote names no other repeat (`nameRepeats`). They
 * are those planned once held: a tick or a set being saved is waited for, and stays (W-287).
 */
export async function end(w: Writer, blockId: string, today: string, at: Date) {
  const gone = stillPlanned(blockId, today);
  await w.send();
  await holdWithParts(w, gone);
  const theirs = sql`${entries.parentId} in (select ${entries.id} from ${entries}
    where ${ownedBy(entries, w.owner)} and ${gone})`;
  await w.changeLater(catalogItems, eq(catalogItems.id, blockId), { archivedAt: at });
  await w.changeLater(entries, or(gone, and(theirs, isNull(entries.deletedAt)))!, {
    deletedAt: at,
  });
}

/**
 * A repeat moved to where the same thing is repeated already (`into`): its rows still planned are
 * that one's, or go on a day it has written, and so are its entries from now on. A day it was
 * taken out of stays without it: its binned row is that one's, unless that one filled the day too
 * and was left there. Answers the rows that came, each with whether it had an hour of its own.
 */
export async function moveInto(
  w: Writer,
  /** The entry it is asked on; null: none, asked by the blocco. */
  e: Thing | null,
  own: Stand,
  into: Stand,
  /** `stopped`: that one was read as stopped, and starts again; `others`: of the same thing too, at
   *  this very place: a day one of them has, or falls on, is theirs. */
  p: { today: string; clock: DayClock; at: Date; stopped?: boolean; others?: Stand[] },
): Promise<Map<string, boolean>> {
  // Oggi's opening may be writing that one's row of a day: it comes before the read, or after all
  // this, when the day is taken (W-287 (7)). Stopped or changed since it was read: read again
  await heldAs(w, into, !p.stopped);
  const others = p.others ?? [];
  const rows = await w.db
    .select({
      ...PLACE,
      ...{ blockId: entries.blockId, deletedAt: entries.deletedAt },
      planned: sql<boolean>`${stillPlanned(own.id, p.today)}`,
    })
    .from(entries)
    .leftJoin(entryValues, partOf)
    .where(
      and(
        ownedBy(entries, w.owner),
        inArray(
          entries.blockId,
          [own, into, ...others].map((b) => b.id),
        ),
        gte(entries.day, p.today),
      ),
    );
  const its = new Set(rows.flatMap((r) => (r.blockId === own.id ? [] : [r.day])));
  const on = (b: Stand, day: string) =>
    b.days.includes(isoWeekday(day as IsoDate)) && (b.from ?? day) <= day;
  const falls = (day: string) => on(into, day);
  const come = rows.filter(
    (r) =>
      r.blockId === own.id &&
      !its.has(r.day) &&
      !others.some((b) => on(b, r.day)) &&
      (r.planned || (r.deletedAt && !falls(r.day))),
  );
  if (come.length) {
    const ids = come.map((r) => r.id);
    await w.change(entries, inArray(entries.id, ids), { blockId: into.id });
  }
  if (e && come.some((r) => r.day === e.day)) e.written.push(into.id);
  await end(w, own.id, p.today, p.at);
  await w.add(catalogValues, [{ itemId: own.id, field: INTO, text: into.id }]);
  return new Map(come.map((r) => [r.id, movedBy(r, own.at, p.clock)]));
}

export const daysOf = (b: { recurrence: ReturnType<typeof parseRecurrence> }) =>
  b.recurrence?.type === "weekdays" ? b.recurrence.days : WEEKDAYS;

const madeOne = (rows: readonly Change[]) =>
  rows.some((c) => c.table === "catalog_items" && !c.before.length);

/** A command run under the screen's own id for it, when it has one. */
export async function command<I extends { asked?: Asked | undefined }, R>(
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
    ...itsClock.shape,
    /** Now: when a row still planned goes. */
    at: time,
    asked: asked.optional(),
    names: z.record(z.string(), z.string()).optional(),
  }),
  write: async (w, p, given): Promise<Repeated> => {
    const it = await found(w, p, { all: true, names: true, hold: true });
    if (!it) return { ok: false, refused: "gone" };
    const { e, before, clock, today } = it;
    let { blockId: its, old } = it;
    let when = p.when;
    let came: Map<string, boolean> | undefined;
    // an entry with no repeat of its own counts from the day after, on one still to begin too
    const starts: string[] = it.same ? [firstDay([], today, e.day)] : [];
    if (old?.live) starts.push(old.values[FROM] ?? today);
    if (!it.done) {
      const same = it.same ?? repeatsOf(e, clock);
      const there = same.at(p.when.at);
      if (there && there !== its) {
        // moved to where the same thing is repeated already: one repeat, on the days of both
        const into = blockRow(e, there);
        if (old?.live && into)
          came = await moveInto(w, e, standOfRow(old), standOfRow(into), {
            ...{ today, clock, at: p.at },
            stopped: !into.live,
          });
        else if (into) await heldAs(w, standOfRow(into), into.live);
        its = there;
        old = into;
        if (old?.live) starts.push(old.values[FROM] ?? today);
        const both = [...when.days, ...(old ? daysOf(old) : [])];
        when = { ...when, days: WEEKDAYS.filter((d) => both.includes(d)) };
      }
    }
    // an archived thing's: it would never come (PL-40); one going on by other foods may change
    if (!it.done && e.gone && !old?.live) return { ok: false, refused: "cannot" };
    if (its && old) {
      const did = madeOne(before) ? "made" : "changed";
      const said = { ok: true, did, blockId: its, name: old.name, before } as const;
      if (it.done) return { ...said, days: daysOf(old) };
      // one stopped starts again, with this entry's amounts
      const takes = p.amounts || !old.live;
      const what = takes ? whatOf(e, p.names) : null;
      if (takes && !what) return { ok: false, refused: "cannot" };
      if (!old.live)
        await w.changeLater(catalogItems, eq(catalogItems.id, its), { archivedAt: null });
      const from = firstDay(starts, today, e.day);
      if (what) await writeBlock(w, its, { what, when: whenValues(when, from) });
      else await writeWhen(w, its, when, from);
      const by = { clock, at: p.at, was: standOfRow(old).at, came };
      await moveRows(w, its, today, when, by);
      await link(w, e, its);
      return { ...said, days: when.days };
    }
    // stored before, and its blocco deleted since
    if (it.done) return { ok: false, refused: "gone" };
    const what = whatOf(e, p.names);
    if (!what) return { ok: false, refused: "cannot" };
    const { name, title } = await freeName(w, e, what.names);
    const blockId = given ?? crypto.randomUUID();
    await w.addLater(catalogItems, [{ id: blockId, catalog: "block", name }]);
    await writeBlock(w, blockId, {
      what,
      when: whenValues(p.when, firstDay([], today, e.day)),
      made: [
        { field: "area", text: what.area },
        ...(title ? [{ field: TITLE, text: title }] : []),
      ],
    });
    // an entry a ciclo's blocco wrote stays that one's: its day would write it again
    await link(w, e, blockId);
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
    ...itsClock.shape,
    at: time,
    asked: asked.optional(),
  }),
  /** What the commands with no answer wrote (`Repeated`'s `before`); false: nothing to stop. */
  write: async (w, p): Promise<Change[] | false> => {
    const it = await found(w, p);
    if (it?.done) return it.before;
    if (!it?.blockId || !it.old?.live) return false;
    if (it.blockId !== it.held) await holdBlock(w, it.blockId, "no key update");
    await link(w, it.e, it.blockId);
    await end(w, it.blockId, it.today, p.at);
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

/** A blocco's hour or part; null: it is placed by another. */
export function placeOf(when: BlockWhen): RepeatNow["at"] {
  if (when.kind === "time") return { minute: when.atMin % 1440 };
  return when.kind === "part" ? { part: when.part } : null;
}

export async function readRepeat(
  db: Db,
  owner: Owner,
  id: string,
  /** The user's, when the caller has it; else read with the entry. */
  clock?: DayClock,
): Promise<RepeatNow | null> {
  const e = await readThing(db, owner, id);
  if (!e) return null;
  const { old: b } = itsBlock(e, clock ?? clockFrom(e.set).clock);
  if (!b?.live) return null;
  return {
    days: daysOf(b),
    at: placeOf(blockWhen(b.values)),
    differs: b.values["kind"] ? changed(e, b.values["defaults"], b.parts) : false,
  };
}

/** Whether an entry's foods, their amounts or its servings are not the blocco's. */
function changed(
  e: Thing,
  stored: string | undefined,
  parts: readonly RepeatPart[],
): boolean {
  const defaults = JSON.parse(stored ?? "{}") as Record<string, unknown>;
  const kept = keptLines(parts, defaults);
  if (!kept) {
    // a kind alone: the amount that comes back; a number only asked for never differs
    const its = Object.entries(whatOf(e)?.values ?? {});
    return its.some(([field, v]) => field in defaults && defaults[field] !== v);
  }
  const said = (ls: readonly RepeatLine[], n: unknown) =>
    JSON.stringify([
      Number(n ?? 1),
      ls
        .filter((l) => Number(l.quantity) > 0)
        .map((l) => [l.itemId ?? l.name, Number(l.quantity)]),
    ]);
  return (
    said(kept, defaults["servings"]) !==
    said(e.lines.map(repeatLine), e.values["servings"])
  );
}
