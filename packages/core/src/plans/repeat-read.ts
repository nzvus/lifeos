/**
 * core/plans/repeat-read.ts — what «Ripeti» (PL-44, `repeat.ts`) knows of an entry before it
 * answers or writes: all of it in one statement (W-280 (5); `floors.json` box-open, tap-changed
 * P1), then judged here with no other read, but one: the hours his meals part the day at, asked
 * only of an entry whose thing repeats in a part of the day and not at its hour.
 */
import {
  and,
  eq,
  inArray,
  isNotNull,
  isNull,
  like,
  notExists,
  or,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { readClock } from "../day";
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
} from "../db/schema";
import type { DayClock, IsoDate } from "../engines/time";
import { DAY_PARTS, partBounds, type DayPart } from "../entries/day-part";
import { ownedBy, type Owner } from "../identity/owner";
import { AREAS } from "../kinds/catalog";
import { parseRecurrence } from "../kinds/recurrence";
import type { Change } from "../verbs/writer";
import { blocksOn, blockWhen, FROM, INTO, OF, type Block } from "./blocks";
import { coveredBy, covers, runningOn, type PlanEntry } from "./day-blocks";
import { keptLines, repeatLine, type RepeatLine, type RepeatPart } from "./repeat-lines";

/** One row as a JSON value, its keys as named here. */
const cell = (cols: Record<string, SQLWrapper>) => ({
  j: sql`jsonb_build_object(${sql.join(
    Object.entries(cols).map(([k, c]) => sql`${sql.raw(`'${k}'`)}, ${c}`),
    sql`, `,
  )})`.as("j"),
});
/** A query of `cell`s as one value of another's row, in the query's own order. */
const listed = <T>(q: SQLWrapper) =>
  sql<T[]>`(select coalesce(jsonb_agg("x"."j"), '[]'::jsonb) from ${q} as "x")`;
const none = <T>() => sql<T[]>`'[]'::jsonb`;
const asText = (c: SQLWrapper) => sql`${c}::text`;

type Stored = { itemId: string; field: string; text: string | null; num: string | null };
type Value = { field: string; num: string | null; text: string | null; bool: boolean };
type Line = Omit<Parameters<typeof repeatLine>[0], "values" | "sources"> & {
  id: string;
  field: string | null;
  num: string | null;
  source: string | null;
};
type OnDay = Omit<PlanEntry, "day" | "category" | "minute"> & { startAt: string | null };

/**
 * The user's live entry of the day, not a part of another, with all a command or the panel asks
 * of it, in one statement: its values and lines (`holds`); its blocco, and those one was moved
 * into; what the commands `lost` wrote; and what `repeatsOf` looks through: every live blocco,
 * the day's entries with their category and foods, the blocchi written on it. `always` false:
 * these last only when its own blocco is not there, live and by days.
 */
export async function readThing(
  db: Db,
  owner: Owner,
  id: string,
  p: { always: boolean; holds: boolean; lost?: readonly string[] },
) {
  const its = (col: typeof entries.day | typeof entries.blockId) =>
    db
      .select({ v: col })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id)));
  const block = and(
    ownedBy(catalogItems, owner),
    eq(catalogItems.catalog, "block"),
    isNull(catalogItems.deletedAt),
  );
  const own = inArray(catalogItems.id, its(entries.blockId));
  const search = p.always
    ? undefined
    : notExists(
        db
          .select({ one: sql`1` })
          .from(catalogItems)
          .innerJoin(
            catalogValues,
            and(
              ownedBy(catalogValues, owner),
              eq(catalogValues.itemId, catalogItems.id),
              eq(catalogValues.field, "recurrence"),
              or(
                like(catalogValues.text, '{"type":"daily"%'),
                like(catalogValues.text, '{"type":"weekdays"%'),
              ),
            ),
          )
          .where(and(block, own, isNull(catalogItems.archivedAt))),
      );
  const moved = (v: SQLWrapper) =>
    db
      .select({ v: sql`${v}`.as("v") })
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, owner), eq(catalogValues.field, INTO)));
  const wanted = and(
    block,
    or(
      own,
      and(
        or(
          isNull(catalogItems.archivedAt),
          inArray(catalogItems.id, moved(catalogValues.itemId)),
          inArray(asText(catalogItems.id), moved(catalogValues.text)),
        ),
        search,
      ),
    ),
  );
  const ids = () => db.select({ id: catalogItems.id }).from(catalogItems).where(wanted);
  const sameDay = and(
    ownedBy(entries, owner),
    inArray(entries.day, its(entries.day)),
    search,
  );
  const top = and(sameDay, isNull(entries.parentId), isNull(entries.deletedAt));
  const dayIds = () => db.select({ id: entries.id }).from(entries).where(top);
  const [e] = await db
    .select({
      kind: entries.kind,
      day: entries.day,
      blockId: entries.blockId,
      itemId: entries.itemId,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      holds: p.holds
        ? listed<Value>(
            db
              .select(
                cell({
                  field: entryValues.field,
                  num: asText(entryValues.num),
                  text: entryValues.text,
                  bool: entryValues.bool,
                }),
              )
              .from(entryValues)
              .where(and(ownedBy(entryValues, owner), eq(entryValues.entryId, id))),
          )
        : none<Value>(),
      lines: p.holds
        ? listed<Line>(
            db
              .select(
                cell({
                  id: entryLines.id,
                  itemId: entryLines.itemId,
                  productId: entryLines.productId,
                  formatId: entryLines.formatId,
                  name: entryLines.name,
                  quantity: asText(entryLines.quantity),
                  unit: entryLines.unit,
                  field: entryLineValues.field,
                  num: asText(entryLineValues.num),
                  source: entryLineValues.source,
                }),
              )
              .from(entryLines)
              .leftJoin(
                entryLineValues,
                and(
                  ownedBy(entryLineValues, owner),
                  eq(entryLineValues.lineId, entryLines.id),
                ),
              )
              .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)))
              .orderBy(entryLines.position),
          )
        : none<Line>(),
      blocks: listed<{ id: string; name: string; live: boolean }>(
        db
          .select(
            cell({
              id: catalogItems.id,
              name: catalogItems.name,
              live: sql`${catalogItems.archivedAt} is null`,
            }),
          )
          .from(catalogItems)
          .where(wanted)
          .orderBy(catalogItems.name),
      ),
      values: listed<Stored>(
        db
          .select(
            cell({
              itemId: catalogValues.itemId,
              field: catalogValues.field,
              text: sql`coalesce(${catalogValues.text}, ${catalogValues.refItemId}::text)`,
              num: asText(catalogValues.num),
            }),
          )
          .from(catalogValues)
          .where(
            and(ownedBy(catalogValues, owner), inArray(catalogValues.itemId, ids())),
          ),
      ),
      parts: listed<RepeatPart & { itemId: string }>(
        db
          .select(
            cell({
              itemId: catalogParts.itemId,
              position: catalogParts.position,
              partItemId: catalogParts.partItemId,
              quantity: asText(catalogParts.quantity),
              unit: catalogParts.unit,
              defaults: catalogParts.defaults,
            }),
          )
          .from(catalogParts)
          .where(and(ownedBy(catalogParts, owner), inArray(catalogParts.itemId, ids())))
          .orderBy(catalogParts.itemId, catalogParts.position),
      ),
      lost: p.lost?.length
        ? listed<{ id: string; rows: Change[] }>(
            db
              .select(cell({ id: changes.changeId, rows: changes.rows }))
              .from(changes)
              .where(and(ownedBy(changes, owner), inArray(changes.changeId, [...p.lost])))
              .orderBy(changes.seq),
          )
        : none<{ id: string; rows: Change[] }>(),
      // as the table holds them: of two entries alike the first stands for the blocco, and
      // `writeDayPlan`, which names no order, gets them so
      onDay: listed<OnDay>(
        db
          .select(
            cell({
              id: entries.id,
              kind: entries.kind,
              itemId: entries.itemId,
              startAt: entries.startAt,
              status: entries.status,
              blockId: entries.blockId,
            }),
          )
          .from(entries)
          .where(top)
          .orderBy(sql`"entries".ctid`),
      ),
      categories: listed<{ id: string; text: string }>(
        db
          .select(cell({ id: entryValues.entryId, text: entryValues.text }))
          .from(entryValues)
          .where(
            and(
              ownedBy(entryValues, owner),
              eq(entryValues.field, "category"),
              isNotNull(entryValues.text),
              inArray(entryValues.entryId, dayIds()),
            ),
          ),
      ),
      foods: listed<{ id: string; itemId: string }>(
        db
          .select(cell({ id: entryLines.entryId, itemId: entryLines.itemId }))
          .from(entryLines)
          .where(
            and(
              ownedBy(entryLines, owner),
              isNotNull(entryLines.itemId),
              inArray(entryLines.entryId, dayIds()),
            ),
          ),
      ),
      written: listed<{ id: string }>(
        db
          .select(cell({ id: entries.blockId }))
          .from(entries)
          .where(and(sameDay, isNotNull(entries.blockId))),
      ),
    })
    .from(entries)
    .leftJoin(
      catalogItems,
      and(eq(catalogItems.id, entries.itemId), ownedBy(catalogItems, owner)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.id, id),
        isNull(entries.parentId),
        isNull(entries.deletedAt),
      ),
    );
  if (!e) return undefined;
  const values = new Map<string, Record<string, string | undefined>>();
  for (const v of e.values) {
    const m = values.get(v.itemId) ?? {};
    m[v.field] = v.text ?? (v.num === null ? undefined : String(Number(v.num)));
    values.set(v.itemId, m);
  }
  return { ...e, id, values, written: new Set(e.written.map((x) => x.id)) };
}
export type Thing = NonNullable<Awaited<ReturnType<typeof readThing>>>;

/** An entry's lines, as a blocco repeats them: each with its values. */
export function linesOf(e: Thing): RepeatLine[] {
  const lines = new Map<string, Parameters<typeof repeatLine>[0]>();
  for (const { id, field, num, source, ...line } of e.lines) {
    const l = lines.get(id) ?? { ...line, values: {} };
    if (field !== null) l.values[field] = String(num);
    if (field !== null && source !== null) l.sources = { ...l.sources, [field]: source };
    lines.set(id, l);
  }
  return [...lines.values()].map(repeatLine);
}

/** A blocco's `defaults`; anything else than an object is none. */
function defaultsOf(text: string | undefined): Record<string, unknown> {
  try {
    const d: unknown = JSON.parse(text || "{}");
    return d && typeof d === "object" && !Array.isArray(d) ? { ...d } : {};
  } catch {
    return {};
  }
}

/** The live blocchi read with the entry, as `readBlocks` answers them (held to it by a test). */
function liveBlocks(e: Thing): Block[] {
  return e.blocks.flatMap(({ id, name, live }): Block[] => {
    const v = e.values.get(id) ?? {};
    const recurrence = parseRecurrence(v["recurrence"]);
    const area = AREAS.find((a) => a === v["area"]);
    if (!live || !recurrence || !area) return [];
    const parts = e.parts.filter((p) => p.itemId === id);
    const defaults = defaultsOf(v["defaults"]);
    const lines = v["kind"] ? keptLines(parts, defaults) : null;
    const items = lines
      ? []
      : parts.map((p) => ({ itemId: p.partItemId, quantity: p.quantity }));
    const durationMin = v["durationMin"] ? Number(v["durationMin"]) : null;
    return [
      {
        ...{ id, name, area, items, lines, defaults, recurrence, durationMin },
        ...{ kind: v["kind"] ?? null, of: v[OF] ?? null, from: v[FROM] ?? null },
        when: blockWhen(v),
      },
    ];
  });
}

/** The hour (a wall minute) or the part of the day a thing is repeated at. */
type Place = { minute: number } | { part: DayPart };
/** `id`: the blocco the entry stands for; `at`: the one that repeats its thing at a place. */
export type RepeatsOf = { id: string | null; at: (place: Place) => string | null };

/**
 * The repeats there are of an entry's thing, among the blocchi that come back by days and hold
 * this one thing (PL-44), whatever the day it is asked from: the same thing at the same hour or
 * part is the same repeat, or it would be planned twice. Its own is that one, else the one it
 * fulfils that day; never a type's, a rotation, a ciclo's.
 */
export async function repeatsOf(
  db: Db,
  owner: Owner,
  e: Thing,
  clock: DayClock,
): Promise<RepeatsOf> {
  const day = e.day as IsoDate;
  const blocks = liveBlocks(e);
  const oneThing = (b: Block) =>
    (b.recurrence.type === "daily" || b.recurrence.type === "weekdays") &&
    (!!b.lines || (b.kind === null && b.items.length === 1));
  const kinds = new Set(blocks.flatMap((b) => (b.lines ? [b.kind] : [])));
  const running = runningOn(blocks, day);
  const known = e.onDay.map(({ startAt, ...v }): PlanEntry => {
    // it is judged by what it holds: with its own blocco its foods would not be read
    const blockId = v.id === e.id ? null : (v.blockId ?? null);
    const foods = kinds.has(v.kind) && !(blockId && running.has(blockId));
    return {
      ...{ ...v, day, blockId },
      category: e.categories.find((c) => c.id === v.id)?.text ?? null,
      minute: startAt ? dayMinute(new Date(startAt), day, clock) : null,
      ...(foods
        ? { foods: e.foods.flatMap((f) => (f.id === v.id ? [f.itemId] : [])) }
        : {}),
    };
  });
  const entry = known.find((v) => v.id === e.id);
  const its = entry ? blocks.filter((b) => oneThing(b) && covers(b, entry)) : [];
  if (!entry || !its.length) return { id: null, at: () => null };
  const at: RepeatsOf["at"] = (place) =>
    its.find(({ when: w }) =>
      "part" in place
        ? w.kind === "part" && w.part === place.part
        : w.kind === "time" && w.atMin % 1440 === place.minute,
    )?.id ?? null;
  if (entry.minute !== null) {
    const minute = entry.minute;
    let same = at({ minute: ((minute % 1440) + 1440) % 1440 });
    if (!same && its.some((b) => b.when.kind === "part")) {
      const { roleBounds } = await readClock(db, owner);
      const bounds = partBounds(clock.boundaryMin, roleBounds);
      const part = DAY_PARTS.find((p) => minute >= bounds[p][0] && minute < bounds[p][1]);
      same = part ? at({ part }) : null;
    }
    if (same) return { id: same, at };
  }
  const due = blocksOn(blocks, day).flatMap(({ block }) =>
    e.written.has(block.id) ? [] : [block],
  );
  const stands = coveredBy(known, due, running).get(e.id);
  return { id: its.find((b) => b.id === stands)?.id ?? null, at };
}

/** A blocco of the user as it was read, archived or not; null when there is none to change. */
export function blockRow(e: Thing, id: string) {
  const row = e.blocks.find((b) => b.id === id);
  if (!row) return null;
  const values = e.values.get(id) ?? {};
  const recurrence = parseRecurrence(values["recurrence"]);
  // one that comes with a ciclo's step is the ciclo's: «Ripeti» makes its own beside it
  return recurrence?.type === "inCycle"
    ? null
    : { name: row.name, live: row.live, values, recurrence };
}

/** The blocco of this id, or the one it was moved into (`moveInto`). */
function standing(e: Thing, id: string) {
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
export async function itsBlock(db: Db, owner: Owner, e: Thing, clock: DayClock) {
  const its = e.blockId ? standing(e, e.blockId) : null;
  // one it was moved into is its own, stopped or not
  if (its && (its.old?.live || its.blockId !== e.blockId)) return { ...its, same: null };
  const same = await repeatsOf(db, owner, e, clock);
  return same.id
    ? { blockId: same.id, old: blockRow(e, same.id), same }
    : { blockId: e.blockId, old: its?.old ?? null, same };
}
