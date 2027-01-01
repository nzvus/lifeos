/**
 * core/plans/repeat-read.ts — what «Ripeti» (PL-44, `repeat.ts`) knows of an entry before it
 * answers or writes: all of it in one statement (W-280 (5); `floors.json` box-open, tap-changed
 * P1), the user's clock with it, then judged here with no other read.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { clockFrom, clockJson, type ClockJson } from "../day/read";
import { dayMinute } from "../day/timeline";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  changes,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
  settings,
} from "../db/schema";
import type { DayClock, IsoDate } from "../engines/time";
import { partBounds, type DayPart } from "../entries/day-part";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { parseRecurrence } from "../kinds/recurrence";
import type { Change } from "../verbs/writer";
import { allGone, blockOf, blocksOn, INTO, OF, oneThing, type Block } from "./blocks";
import { coveredBy, covers, inItsPart, runningOn, type PlanEntry } from "./day-blocks";
import { thingId } from "./entry-thing";
import { standsWhen } from "./repeat-kind";
import type { repeatLine, RepeatPart } from "./repeat-lines";
import { heldThing, nothingLeft, partOn, type HeldThing } from "./things-held";

/** The marca and the confezione of an entry's line, and of a blocco's part. */
const ON_LINE = ["product_id", "format_id"].map((c) => sql.raw("entry_lines." + c));
const ON_PART = partOn(sql.raw("catalog_parts.defaults"));

type Values = Record<string, string | undefined>;
type Ends = { startAt: string | null; endAt: string | null };
type Line = Parameters<typeof repeatLine>[0];
/** The row as it is read: `is`, what is known of its thing and of each line's food. */
type Read = Omit<Thing, "lines" | "gone"> & {
  is: HeldThing;
  lines: (Line & { is: HeldThing })[];
};
/** An entry as «Ripeti» knows it: `readThing`'s one row. */
export type Thing = {
  id: string;
  kind: string;
  day: IsoDate;
  blockId: string | null;
  /** What it is of (`repeat-thing.ts`): its saved pasto, routine, percorso or one esercizio. */
  itemId: string | null;
  /** That thing's, as `catalog`. */
  name: string | null;
  catalog: string | null;
  values: Values;
  lines: Line[];
  /** All it is of is archived: nothing of it can be repeated. */
  gone: boolean;
  /** Its own blocco, those that one was moved into, and with `all` or none its own every live one. */
  blocks: {
    id: string;
    name: string;
    live: boolean;
    values: Values;
    /** What is known of the saved thing it is of, and of each part. */
    ofIs: HeldThing;
    parts: (RepeatPart & { is: HeldThing })[];
  }[];
  /** The day's live entries, itself too, and the blocchi written on it, one trashed too. */
  onDay: (Omit<PlanEntry, "day" | "minute"> & Ends)[];
  written: string[];
  /** What the commands `lost` wrote, the first first. */
  lost: { id: string; rows: Change[] }[];
  /** The settings' row (`clockFrom`); null: none. */
  set: ClockJson | null;
  /** With `names`: every blocco's, an archived one's too. */
  names: string[];
  /** With `hold`: what it and its lines are of, locked to the command's end (`Writer.holds`). */
  held: string[];
};

/**
 * The user's live entry of the day, not a part of another, with all a command or the panel asks
 * of it. `all`: every live blocco and the day's entries, though its own blocco is live: a save
 * looks for another at the hour asked. `hold`: the things a blocco of it would name are locked as
 * its foreign keys lock them, in the statement that says which they are.
 */
export async function readThing(
  db: Db,
  owner: Owner,
  id: string,
  p: {
    all?: boolean;
    lost?: readonly string[];
    names?: boolean;
    hold?: boolean;
  } = {},
): Promise<Thing | undefined> {
  const named = sql`(select coalesce(json_agg(id), '[]') from (
    select id from ${catalogItems} where ${ownedBy(catalogItems, owner)} and id in (
      select item_id from it union select item_id from ${entryLines}
      where ${ownedBy(entryLines, owner)} and entry_id in (select id from it))
    for key share) as named)`;
  const said = sql`trim_scale(num)::text, text, bool::text`;
  const [row] = await db.select({ e: sql<Read>`e` }).from(sql`(
    with recursive it as (
      select id, kind, day, block_id, ${thingId} as item_id from ${entries}
      where ${ownedBy(entries, owner)} and ${eq(entries.id, id)}
        and parent_id is null and deleted_at is null),
    own(id) as (
      select block_id from it union
      select text::uuid from ${catalogValues} join own on item_id = own.id
      where ${ownedBy(catalogValues, owner)} and field = ${INTO}),
    blocks as (
      select id, name, archived_at is null as live from ${catalogItems}
      where ${ownedBy(catalogItems, owner)} and catalog = 'block' and deleted_at is null),
    look as (select 1 where ${p.all === true} or not exists (
      select from it join blocks on blocks.id = block_id and live
        join ${catalogValues} on catalog_values.item_id = blocks.id
      where ${ownedBy(catalogValues, owner)} and field = 'recurrence'
        and text not like '%inCycle%')),
    on_day as (
      select entries.*, ${thingId} as thing_id from ${entries} join it using (day)
      where ${ownedBy(entries, owner)} and exists (select from look))
    select json_build_object(
      'id', it.id, 'kind', it.kind, 'day', it.day,
      'blockId', it.block_id, 'itemId', it.item_id,
      'name', catalog_items.name, 'catalog', catalog_items.catalog,
      'is', ${heldThing(owner, sql.raw("it.item_id"))},
      'values', (select coalesce(json_object_agg(field, coalesce(${said})), '{}') from ${entryValues}
        where ${ownedBy(entryValues, owner)} and entry_id = it.id),
      'lines', (select coalesce(json_agg(json_build_object(
          'itemId', item_id, 'productId', product_id, 'formatId', format_id,
          'name', name, 'quantity', quantity::text, 'unit', unit,
          'is', ${heldThing(owner, sql.raw("entry_lines.item_id"), ON_LINE)},
          'values', coalesce(v.nums, '{}'), 'sources', v.sources) order by position), '[]')
        from ${entryLines} left join lateral (
          select json_object_agg(field, num::text) as nums,
            json_object_agg(field, source) filter (where source is not null) as sources
          from ${entryLineValues}
          where ${ownedBy(entryLineValues, owner)} and line_id = entry_lines.id) v on true
        where ${ownedBy(entryLines, owner)} and entry_id = it.id),
      'blocks', (select coalesce(json_agg(json_build_object(
          'id', id, 'name', name, 'live', live,
          'values', (select coalesce(json_object_agg(field, coalesce(${said}, ref_item_id::text)), '{}')
            from ${catalogValues}
            where ${ownedBy(catalogValues, owner)} and item_id = blocks.id),
          'ofIs', (select ${heldThing(owner, sql.raw("catalog_values.ref_item_id"))}
            from ${catalogValues}
            where ${ownedBy(catalogValues, owner)} and item_id = blocks.id and field = ${OF}),
          'parts', (select coalesce(json_agg(json_build_object(
              'position', position, 'partItemId', part_item_id,
              'quantity', quantity::text, 'unit', unit, 'defaults', defaults,
              'is', ${heldThing(owner, sql.raw("catalog_parts.part_item_id"), ON_PART)})
              order by position), '[]')
            from ${catalogParts}
            where ${ownedBy(catalogParts, owner)} and item_id = blocks.id))
          order by name), '[]')
        from blocks
        where id in (select id from own) or live and exists (select from look)),
      'names', (select coalesce(json_agg(name), '[]') from blocks where ${p.names === true}),
      'held', ${p.hold ? named : sql`'[]'::json`},
      'set', (select ${clockJson} from ${settings} where ${ownedBy(settings, owner)}),
      'onDay', (select coalesce(json_agg(json_build_object(
          'id', id, 'kind', kind, 'itemId', thing_id, 'startAt', start_at, 'endAt', end_at,
          'status', status, 'blockId', block_id,
          'category', (select text from ${entryValues}
            where ${ownedBy(entryValues, owner)} and entry_id = on_day.id
              and field = 'category'),
          'foods', (select coalesce(json_agg(item_id), '[]') from ${entryLines}
            where ${ownedBy(entryLines, owner)} and entry_id = on_day.id
              and item_id is not null))), '[]')
        from on_day where parent_id is null and deleted_at is null),
      'written', (select coalesce(json_agg(block_id), '[]') from on_day
        where block_id is not null),
      'lost', (select coalesce(json_agg(json_build_object('id', change_id, 'rows', rows)
          order by seq), '[]') from ${changes}
        where ${ownedBy(changes, owner)}
          and ${inArray(changes.changeId, [...(p.lost ?? [])])})) as e
    from it left join ${catalogItems}
      on catalog_items.id = it.item_id and ${ownedBy(catalogItems, owner)}) as one`);
  if (!row) return undefined;
  const { is, ...e } = row.e;
  const { itemId: thing, lines, blocks } = e;
  return {
    ...e,
    lines: lines.map(({ is: _, ...l }) => l),
    gone: nothingLeft({
      of: thing ? { id: thing, is } : null,
      things: lines.flatMap((l) => (l.itemId ? [{ id: l.itemId, is: l.is }] : [])),
      loose: lines.some((l) => !l.itemId),
    }),
    // one whose thing is archived is as one stopped
    blocks: blocks.map((b) => ({ ...b, live: b.live && !allGone(b) })),
  };
}

/** The live blocchi read with the entry, as `readBlocks` answers them. */
const liveBlocks = (e: Thing): Block[] =>
  e.blocks.flatMap((b) => (b.live ? blockOf(b) : []));

const registry = kindRegistry();
const instant = (t: string | null) => (t ? new Date(t) : null);
/** An entry's two ends, as they were read. */
export const endsOf = (e: Ends) => ({
  startAt: instant(e.startAt),
  endAt: instant(e.endAt),
});
/** Where an entry stands on its day: a night at its waking. */
const railOf = (kind: string, e: Ends) =>
  registry.has(kind) ? standsWhen(registry.get(kind), endsOf(e)) : instant(e.startAt);

/** The hour (a wall minute) or the part of the day a thing is repeated at. */
type Place = { minute: number } | { part: DayPart };
/** Whether a blocco's own hour, or part of the day, is this one. */
export const standsAt = ({ when: w }: Pick<Block, "when">, place: Place) =>
  "part" in place
    ? w.kind === "part" && w.part === place.part
    : w.kind === "time" && w.atMin % 1440 === place.minute;
/** `id`: the blocco the entry stands for; `at`: the one that repeats its thing at a place. */
export type RepeatsOf = { id: string | null; at: (place: Place) => string | null };

/**
 * The repeats there are of an entry's thing, among the blocchi that come back by days and hold
 * this one thing (PL-44), whatever the day it is asked from: the same thing at the same hour or
 * part is the same repeat, or it would be planned twice. Its own is that one, else the one it
 * fulfils that day; never a type's, a rotation, a ciclo's.
 */
export function repeatsOf(e: Thing, clock: DayClock): RepeatsOf {
  const { day } = e;
  const blocks = liveBlocks(e);
  // the entry is judged by what it holds: with its own blocco it would stand for that one
  const known = e.onDay.map(({ startAt, endAt, ...v }): PlanEntry => {
    const at = railOf(v.kind, { startAt, endAt });
    return {
      ...v,
      day,
      minute: at && dayMinute(at, day, clock),
      ...(v.id === e.id ? { blockId: null } : {}),
    };
  });
  const entry = known.find((v) => v.id === e.id);
  const its = entry ? blocks.filter((b) => oneThing(b) && covers(b, entry)) : [];
  if (!entry || !its.length) return { id: null, at: () => null };
  const parts = its.some((b) => b.when.kind === "part");
  const bounds = parts
    ? partBounds(clock.boundaryMin, clockFrom(e.set).roleBounds)
    : undefined;
  const at: RepeatsOf["at"] = (place) => its.find((b) => standsAt(b, place))?.id ?? null;
  if (entry.minute !== null) {
    const minute = entry.minute;
    const same =
      at({ minute: ((minute % 1440) + 1440) % 1440 }) ??
      its.find((b) => inItsPart(b, minute, bounds))?.id;
    if (same) return { id: same, at };
  }
  const due = blocksOn(blocks, day).flatMap(({ block }) =>
    e.written.includes(block.id) ? [] : [block],
  );
  const stands = coveredBy(known, due, runningOn(blocks, day), [], bounds).get(e.id);
  return { id: its.find((b) => b.id === stands)?.id ?? null, at };
}

/** A blocco as it is stored, without what it holds. */
type Stored = Omit<Thing["blocks"][number], "parts" | "ofIs">;

/** The blocco of this id, and those it was moved into: what `standing` asks, with no entry. */
export async function readBlockOf(db: Db, owner: Owner, id: string) {
  const blocks: Stored[] = [];
  for (let next: string | undefined = id; next && !blocks.some((b) => b.id === next);) {
    const rows = await db
      .select({
        name: catalogItems.name,
        archivedAt: catalogItems.archivedAt,
        field: catalogValues.field,
        text: catalogValues.text,
        ref: catalogValues.refItemId,
      })
      .from(catalogItems)
      .leftJoin(
        catalogValues,
        and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, catalogItems.id)),
      )
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, next),
          eq(catalogItems.catalog, "block"),
          isNull(catalogItems.deletedAt),
        ),
      );
    const [row] = rows;
    if (!row) break;
    const values: Values = Object.fromEntries(
      rows.flatMap((r) => (r.field ? [[r.field, r.text ?? r.ref ?? undefined]] : [])),
    );
    const live = row.archivedAt === null;
    blocks.push({ id: next, name: row.name, live, values });
    next = live ? undefined : values[INTO];
  }
  return { blocks };
}

/** A blocco of the user as it was read, archived or not; null when there is none to change. */
export function blockRow<B extends Stored>(e: { blocks: readonly B[] }, id: string) {
  const row = e.blocks.find((b) => b.id === id);
  if (!row) return null;
  const recurrence = parseRecurrence(row.values["recurrence"]);
  // one that comes with a ciclo's step is the ciclo's: «Ripeti» makes its own beside it
  return recurrence?.type === "inCycle" ? null : { ...row, recurrence };
}

/** The blocco of this id, or the one it was moved into (`moveInto`). */
export function standing<B extends Stored>(e: { blocks: readonly B[] }, id: string) {
  const seen = new Set<string>();
  let at = { blockId: id, old: blockRow(e, id) };
  for (;;) {
    seen.add(at.blockId);
    const into = at.old?.live ? undefined : at.old?.values[INTO];
    const old = into && !seen.has(into) ? blockRow(e, into) : null;
    if (!into || !old) return at;
    at = { blockId: into, old };
  }
}

/** The blocco an entry repeats by: its own, else the one that repeats its thing already. */
export function itsBlock(e: Thing, clock: DayClock) {
  const its = e.blockId ? standing(e, e.blockId) : null;
  // one it was moved into is its own, stopped or not
  if (its && (its.old?.live || its.blockId !== e.blockId)) return { ...its, same: null };
  const same = repeatsOf(e, clock);
  return same.id
    ? { blockId: same.id, old: blockRow(e, same.id), same }
    : { blockId: e.blockId, old: its?.old ?? null, same };
}
