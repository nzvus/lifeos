/**
 * core/read/rows.ts — a request's rows in one statement (PAT-114; the floors' row «one request
 * to the door»: 1). One row an entry of the types asked inside the frame, live as `readDays`
 * reads it (`day/read.ts`), carrying as JSON what hangs from it and the request names: its own
 * numbers, its lines with their snapshot, its sets, whether a live entry fulfils it, and the
 * clock that says what today is. Every table is `ownedBy` the owner, children included (DT-30).
 * Numbers leave the database as its own text: exact (DT-10). `entryRows` is the statement, its
 * knobs (`RowSpec`) grown only by what a read moved through it reads (Q-571 (a); slice 3);
 * `rowsOf` is the door's own spec of it.
 */
import {
  and,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
  type Column,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { SEAL } from "../band/said";
import type { Db } from "../db/db";
import { remembers } from "../db/kept";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryLinks,
  entryValues,
  settings,
  trainingSets,
} from "../db/schema";
import { isoWeek, type DayClock, type IsoDate, type Window } from "../engines/time";
import { begun } from "../entries/begun";
import { timingOf, type PastPlanned } from "../entries/timing";
import { ownedBy, type Owner } from "../identity/owner";
import { byDevice } from "../kinds/types";
import type { ReadFrame, ReadRequest } from "./request";
import { byWeeks } from "./weeks";
import { decodeWhole, wholeOf, type Whole } from "./whole";

/**
 * What a session's exercise adds up from its sets, as its day box counts them
 * (`features/day/boxes.ts` `sessionPills`; TR-25 «tonnage is work done»): the working sets
 * done, and their reps × load.
 */
export const SET_FIELDS = ["workingSets", "tonnageKg"] as const;
/** An interval's minutes from its start to its end (`readMinutes`' rule: none without both). */
export const SPAN_FIELD = "spanMin";
/** The route a session was done on (TRAIN-37), a word of its own (`logActivity`). */
export const ROUTE_FIELD = "routeId";

export type LineRow = {
  id: string;
  name: string;
  itemId: string | null;
  quantity: string;
  unit: string;
  /** The snapshot per 100 (ADR-0007), the fields asked only. */
  values: Record<string, string>;
  /** Its thing's own numbers in the catalog (`RowSpec.lines.things`), the fields asked only. */
  things: Record<string, string>;
};
export type SetRow = {
  position: number;
  side: "left" | "right" | null;
  warmup: boolean;
  done: boolean;
  reps: number | null;
  loadKg: string | null;
  /** With `sets: "all"` or asked by key: the effort, the clock, the cardio. */
  rir?: number | null;
  durationS?: number | null;
  distanceM?: string | null;
  inclinePct?: string | null;
  startedAt?: Date | null;
  endedAt?: Date | null;
};
/** The six keys of a set a count reads (`sets: true`). */
const WORK_SET_KEYS = ["position", "side", "warmup", "done", "reps", "loadKg"] as const;

export type EntryRow = {
  id: string;
  kind: string;
  day: IsoDate;
  status: "planned" | "done" | "skipped";
  startAt: Date | null;
  endAt: Date | null;
  /** 1 is measured; under 1 an estimate (MOD-41). */
  confidence: string;
  parentId: string | null;
  itemId: string | null;
  itemName: string | null;
  /** Its own numbers: the fields asked (the door asks `servings` too). */
  values: Record<string, string>;
  /** Its own words and yes / no: the fields asked that hold text (a meal's `role`) or a bool. */
  plain: Record<string, string | boolean>;
  lines: LineRow[];
  sets: SetRow[];
  /** A live entry of its day fulfils it: the day shows that one (`composeDay`). */
  fulfilled: boolean;
};
/** Keys a row carries only when `RowSpec.columns` names them (slice 3c): fewer bytes. */
export type AskedRow = EntryRow & {
  createdAt: Date;
  /** The parent's item: a session's routine, for its exercise. */
  parentItemId: string | null;
  /** The blocco it was written from (PL-40). */
  blockId: string | null;
  /** Its thing's words in the catalog (`RowSpec.things`: an exercise's `pattern`). */
  things: Record<string, string>;
  /** The entry whole, every column of it and of what hangs from it (`whole.ts`; `readDays`). */
  whole: Whole;
  /**
   * Its day whole shows it as a voce of its own (`composeDay`'s roots): no live entry of its day
   * fulfils it, and it is not inside a live entry of its day that none fulfils (Q-613 (a): a day
   * read for some types draws the voci the day whole draws).
   */
  shown: boolean;
  /** A session begun: a set, or what only the gym writes (`entries/begun.ts`). */
  begun: boolean;
};
/** The columns of a row that names none. */
const OWN_COLUMNS: readonly (keyof EntryRow)[] = [
  "id",
  "kind",
  "day",
  "status",
  "startAt",
  "endAt",
  "confidence",
  "parentId",
  "itemId",
  "itemName",
  "values",
  "plain",
  "lines",
  "sets",
  "fulfilled",
];
const ASKED_ONLY = [
  "createdAt",
  "parentItemId",
  "blockId",
  "things",
  "whole",
  "shown",
  "begun",
] as const;

export type Rows = {
  entries: EntryRow[];
  clock: DayClock;
  pastPlanned: PastPlanned;
};

/**
 * What one statement reads: entries of `types` live in `frame` (days, either end open; or a
 * session and what hangs from it), narrowed by `only`, carrying what is asked and no more
 * (Neon bills the bytes).
 */
export type RowSpec<
  K extends keyof AskedRow = keyof EntryRow,
  L extends keyof LineRow = keyof LineRow,
> = {
  /** The types read; `"all"` every type (a day whole). */
  types: readonly string[] | "all";
  frame: { from?: IsoDate; to?: IsoDate } | { session: string };
  /** Also the rows of these types, of these states, in this other frame (slice 4: the water
   * box's sleep pieces, read from 8 days before its week, beside the week whole). */
  also?: {
    types: readonly string[];
    frame: { from?: IsoDate; to?: IsoDate };
    status?: readonly EntryRow["status"][];
  };
  /** Types read by their parent: a row of these whose parent is a row the frame and `only`
   * keep, whatever its own day or status (a session's exercises). */
  children?: readonly string[];
  /** The entry's own numbers. */
  fields: readonly string[];
  /** The entry's own words. */
  plain?: readonly string[];
  only?: {
    status?: readonly EntryRow["status"][];
    /** No parent: a voce of the day, never an exercise of a session. */
    top?: boolean;
    /** With a start: placed on the clock. */
    started?: boolean;
    /** Of these things (`item_id`): an exercise, a routine. */
    items?: readonly string[];
    /** Whose choice field holds this word (an activity's `category`, slice 6). */
    choice?: { field: string; is: string };
    /** The uses of these things (`plans/thing-days.ts`): the voce is of one, or holds it as a
     * line, as a child not skipped, or as the route it was done on; not one skipped, nor a
     * planned one that a live entry fulfils. The things by id, or by a select of ids. */
    uses?: readonly string[] | SQL;
    /** Of these ids: a select of them. */
    ids?: SQL;
  };
  /** Only the first rows of the frame, or its last ones; in the same order. */
  most?: { first: number } | { last: number };
  /** The row's columns that leave the database; all when not said (the door's). */
  columns?: readonly K[];
  /** Its lines, their snapshot's fields and their things' catalog numbers. */
  lines?: {
    fields: readonly string[];
    things?: readonly string[];
    /** The line's keys that leave the database; all when not said. */
    columns?: readonly L[];
    /** Only the lines whose name is like this (`ILIKE`, `%` any letters). */
    named?: string;
    /** Only the lines holding a field asked: in their snapshot, or their thing's. */
    holding?: "values" | "things";
    /** Only the entries with a line kept. */
    needed?: boolean;
  };
  /** Its sets: `true` the six keys a count reads, `"all"` the effort and the clock too, or
   * the keys asked (fewer bytes). */
  sets?: boolean | "all" | readonly (keyof SetRow)[];
  /** The fields of its thing's words in the catalog (the `things` column). */
  things?: readonly string[];
  /** The item's name, and whether a live entry of the day fulfils it (`composeDay`). */
  names?: boolean;
  fulfilled?: boolean;
  /** His clock and his setting for a planned day that is over. */
  clock?: boolean;
  /** What hangs from a row read only for these types, empty for the others (slice 5a: one
   * request of several parts, each its own; fewer subqueries run, a null left for the others). */
  for?: Partial<Record<Hanging, readonly string[]>>;
  /** On a device that remembers: asked by blocks of eight weeks however short its frame, so it is
   * the statement of a longer read's (`weeks.ts`; a day's sessions and its week's). */
  blocks?: boolean;
};
/** The columns a request's part may read for its own types only (`RowSpec.for`). */
type Hanging = "values" | "plain" | "lines" | "sets" | "things";

/** A row with the columns asked, its lines with the keys asked (`RowSpec.columns`). */
export type Narrow<K extends keyof AskedRow, L extends keyof LineRow> = Pick<
  Omit<AskedRow, "lines"> & { lines: Pick<LineRow, L>[] },
  K
>;

/** The frame's days; a session has no days of its own: its rows say them. */
export function windowOf(frame: ReadFrame): Window | null {
  if ("from" in frame) return frame;
  if ("day" in frame) return { from: frame.day, to: frame.day };
  return "week" in frame ? isoWeek(frame.week) : null;
}

/** The row the select is on, named whole: inside a subquery a bare column is the inner table's. */
const outer = (column: string) => sql.raw(`"entries"."${column}"`);
/** The parent a child is read by (`RowSpec.children`). */
const parent = alias(entries, "parent");
/** A live entry `e`: not in the trash, nor its parent (`readDays`' own rule). */
const liveText = (e: string) =>
  `${e}.deleted_at is null and not exists (select 1 from entries p where p.id = ${e}.parent_id and p.user_id = ${e}.user_id and p.deleted_at is not null)`;
const live = (e: string) => sql.raw(liveText(e));
/** A live entry of the day of entry `e` fulfils it: the day whole shows that one (`composeDay`). */
const fulfilledIn = (e: string) =>
  sql.raw(
    `exists (select 1 from entry_links fl join entries ff on ff.id = fl.from_id and ff.user_id = fl.user_id where fl.to_id = ${e}.id and fl.user_id = ${e}.user_id and fl.relation = 'fulfils' and ${liveText("ff")} and ff.day = ${e}.day)`,
  );

export async function rowsOf(db: Db, owner: Owner, req: ReadRequest): Promise<Rows> {
  const lineFields = req.fields.filter(
    (f) => !SET_FIELDS.includes(f as never) && f !== SPAN_FIELD,
  );
  // a count reads no line, unless it is cut per thing: a line's thing is its ingredient
  const wantsLines = lineFields.length > 0 || req.per === "thing";
  const { entries, settings } = await entryRows(db, owner, {
    types: req.types,
    frame: "session" in req.frame ? req.frame : windowOf(req.frame)!,
    fields: [...lineFields, "servings"],
    ...(req.types.some(byDevice) ? { plain: [SEAL] } : {}),
    ...(wantsLines ? { lines: { fields: lineFields } } : {}),
    sets: req.fields.some((f) => SET_FIELDS.includes(f as never)),
    ...(req.choice ? { only: { choice: req.choice } } : {}),
    names: true,
    fulfilled: true,
    clock: true,
  });
  return { entries, ...settings! };
}

/**
 * `RowSpec`'s rows, ordered by day, start, id; `settings` only when its clock is asked. Only the
 * columns asked leave the database, and only the lines kept (Neon bills the bytes).
 */
export async function entryRows<
  K extends keyof AskedRow = keyof EntryRow,
  L extends keyof LineRow = keyof LineRow,
>(
  db: Db,
  owner: Owner,
  spec: RowSpec<K, L>,
  /** One statement, on a device that remembers too (`weeks.ts` asks its weeks so). */
  alone = false,
): Promise<{ entries: Narrow<K, L>[]; settings: Omit<Rows, "entries"> | null }> {
  if (!alone && !spec.most && remembers(db)) {
    const all = spec.columns ?? (OWN_COLUMNS as readonly K[]);
    const ask = (one: RowSpec<K, L>) => entryRows(db, owner, one, true);
    const entries = await byWeeks(db, owner, spec, all, ask);
    if (entries) return { entries, settings: null };
  }
  const { query, answer } = entryAsk(db, owner, spec);
  return answer(await query);
}

/** `entryRows`' one statement, not sent, and what its rows answer: to be asked beside others
 * (`db/together.ts`). */
export function entryAsk<
  K extends keyof AskedRow = keyof EntryRow,
  L extends keyof LineRow = keyof LineRow,
>(db: Pick<Db, "select">, owner: Owner, spec: RowSpec<K, L>) {
  const numbers = (field: unknown, num: unknown) =>
    sql`coalesce(jsonb_object_agg(${field}, ${num}::text), '{}'::jsonb)`;
  const none = sql`'{}'::jsonb`;
  const lines = spec.lines;
  const things = lines?.things ?? [];
  const f = spec.frame;
  const only = spec.only ?? {};
  /** Its numbers as text; its words and yes / no as themselves. */
  const own = (fields: readonly string[], numeric: boolean) =>
    fields.length === 0
      ? none
      : sql`(select ${
          numeric
            ? numbers(entryValues.field, entryValues.num)
            : sql`coalesce(jsonb_object_agg(${entryValues.field},
                coalesce(to_jsonb(${entryValues.text}), to_jsonb(${entryValues.bool}))), '{}'::jsonb)`
        }
        from ${entryValues}
        where ${entryValues.entryId} = ${outer("id")} and ${ownedBy(entryValues, owner)}
          and ${numeric ? sql`${entryValues.num} is not null` : sql`(${entryValues.text} is not null or ${entryValues.bool} is not null)`}
          and ${inArray(entryValues.field, [...fields])})`;
  const lineValues = sql`(select ${numbers(entryLineValues.field, entryLineValues.num)}
    from ${entryLineValues}
    where ${entryLineValues.lineId} = ${entryLines.id} and ${ownedBy(entryLineValues, owner)}
      and ${inArray(entryLineValues.field, [...(lines?.fields ?? [])])})`;
  const lineThings =
    things.length === 0
      ? none
      : sql`(select ${numbers(catalogValues.field, catalogValues.num)}
    from ${catalogValues}
    where ${catalogValues.itemId} = ${entryLines.itemId}
      and ${ownedBy(catalogValues, owner)} and ${catalogValues.num} is not null
      and ${inArray(catalogValues.field, [...things])})`;
  const LINE: Record<keyof LineRow, SQL> = {
    id: sql`${entryLines.id}`,
    name: sql`${entryLines.name}`,
    itemId: sql`${entryLines.itemId}`,
    quantity: sql`${entryLines.quantity}::text`,
    unit: sql`${entryLines.unit}`,
    values: lineValues,
    things: lineThings,
  };
  const lineKeys = lines?.columns ?? (Object.keys(LINE) as (keyof LineRow)[]);
  /** The lines kept of the entry the select is on. */
  const keptLines = and(
    sql`${entryLines.entryId} = ${outer("id")}`,
    ownedBy(entryLines, owner),
    lines?.named ? ilike(entryLines.name, lines.named) : undefined,
    lines?.holding === "values"
      ? sql`exists (select 1 from ${entryLineValues}
        where ${entryLineValues.lineId} = ${entryLines.id} and ${ownedBy(entryLineValues, owner)}
          and ${inArray(entryLineValues.field, [...lines.fields])})`
      : undefined,
    lines?.holding === "things"
      ? sql`exists (select 1 from ${catalogValues}
        where ${catalogValues.itemId} = ${entryLines.itemId}
          and ${ownedBy(catalogValues, owner)} and ${catalogValues.num} is not null
          and ${inArray(catalogValues.field, [...things])})`
      : undefined,
  );
  /** `only.uses`, of the row `e` of `t`. */
  const usesOf = (
    t: typeof entries | typeof parent,
    e: string,
    things: readonly string[] | SQL,
  ) => {
    const ids = "getSQL" in things ? things : [...things];
    const its = (c: SQLWrapper) => inArray(c, ids);
    // a value holds the id as its text
    const itsText = Array.isArray(ids)
      ? its(entryValues.text)
      : sql`${entryValues.text} in (select i::text from ${ids} as one(i))`;
    return and(
      ne(t.status, "skipped"),
      sql`not ${fulfilledIn(e)}`,
      or(
        its(t.itemId),
        sql`exists (select 1 from ${entryLines}
          where ${entryLines.entryId} = ${sql.raw(e)}.id and ${ownedBy(entryLines, owner)}
            and ${its(entryLines.itemId)})`,
        sql`exists (select 1 from entries ch
          where ch.parent_id = ${sql.raw(e)}.id and ch.user_id = ${owner.id}
            and ch.deleted_at is null and ch.status <> 'skipped'
            and ${its(sql`ch.item_id`)})`,
        sql`exists (select 1 from ${entryValues}
          where ${entryValues.entryId} = ${sql.raw(e)}.id and ${ownedBy(entryValues, owner)}
            and ${entryValues.field} = ${ROUTE_FIELD}
            and ${itsText})`,
      ),
    );
  };
  /** The rows the frame and `only` keep, of `t` (the select's table, or its parents'). */
  const framed = (t: typeof entries | typeof parent) =>
    and(
      only.uses
        ? usesOf(t, t === entries ? '"entries"' : '"parent"', only.uses)
        : undefined,
      spec.types === "all" ? undefined : inArray(t.kind, [...spec.types]),
      "session" in f
        ? or(eq(t.id, f.session), eq(t.parentId, f.session))
        : and(
            f.from ? gte(t.day, f.from) : undefined,
            f.to ? lte(t.day, f.to) : undefined,
          ),
      only.status ? inArray(t.status, [...only.status]) : undefined,
      only.top ? isNull(t.parentId) : undefined,
      only.started ? isNotNull(t.startAt) : undefined,
      only.items ? inArray(t.itemId, [...only.items]) : undefined,
      only.ids ? inArray(t.id, only.ids) : undefined,
      only.choice
        ? // the row named whole: inside the subquery a bare column is the inner table's
          sql`exists (select 1 from ${entryValues}
            where ${entryValues.entryId} = ${sql.raw(`"${t === entries ? "entries" : "parent"}"."id"`)}
              and ${ownedBy(entryValues, owner)} and ${entryValues.field} = ${only.choice.field}
              and ${entryValues.text} = ${only.choice.is})`
        : undefined,
    );
  const also = spec.also;
  /** The rows the spec keeps, and its `also`'s (a spec keeping every row keeps them already). */
  const kept = (rows: SQL | undefined) =>
    also && rows
      ? or(
          rows,
          and(
            inArray(entries.kind, [...also.types]),
            also.frame.from ? gte(entries.day, also.frame.from) : undefined,
            also.frame.to ? lte(entries.day, also.frame.to) : undefined,
            also.status ? inArray(entries.status, [...also.status]) : undefined,
          ),
        )
      : rows;
  const where: (SQL | undefined)[] = [
    ownedBy(entries, owner),
    kept(
      spec.children?.length
        ? or(
            framed(entries),
            and(
              inArray(entries.kind, [...spec.children]),
              inArray(
                entries.parentId,
                db
                  .select({ id: parent.id })
                  .from(parent)
                  .where(
                    and(ownedBy(parent, owner), framed(parent), isNull(parent.deletedAt)),
                  ),
              ),
            ),
          )
        : framed(entries),
    ),
    // only top rows asked: no parent to look for in the trash (0,1 to 0,3 ms a request, W-249)
    only.top && !also && !spec.children?.length
      ? isNull(entries.deletedAt)
      : live('"entries"'),
    lines?.needed
      ? sql`exists (select 1 from ${entryLines} where ${keptLines})`
      : undefined,
  ];
  const SET: Record<keyof SetRow, SQL | Column> = {
    position: trainingSets.position,
    side: trainingSets.side,
    warmup: trainingSets.warmup,
    done: trainingSets.done,
    reps: trainingSets.reps,
    loadKg: sql`${trainingSets.loadKg}::text`,
    rir: trainingSets.rir,
    durationS: trainingSets.durationS,
    distanceM: sql`${trainingSets.distanceM}::text`,
    inclinePct: sql`${trainingSets.inclinePct}::text`,
    startedAt: trainingSets.startedAt,
    endedAt: trainingSets.endedAt,
  };
  const setKeys =
    spec.sets === "all"
      ? (Object.keys(SET) as (keyof SetRow)[])
      : spec.sets === true || !spec.sets
        ? WORK_SET_KEYS
        : spec.sets;
  const COLUMNS: Record<keyof AskedRow, SQL | Column> = {
    id: entries.id,
    kind: entries.kind,
    day: entries.day,
    status: entries.status,
    startAt: entries.startAt,
    endAt: entries.endAt,
    confidence: sql<string>`${entries.confidence}::text`,
    parentId: entries.parentId,
    itemId: entries.itemId,
    itemName: spec.names
      ? sql<string | null>`(select ${catalogItems.name} from ${catalogItems}
        where ${catalogItems.id} = ${outer("item_id")} and ${ownedBy(catalogItems, owner)})`
      : sql<string | null>`null`,
    createdAt: entries.createdAt,
    blockId: entries.blockId,
    parentItemId: sql<string | null>`(select pp.item_id from entries pp
      where pp.id = ${outer("parent_id")} and pp.user_id = ${owner.id})`,
    things:
      (spec.things ?? []).length === 0
        ? none
        : sql`(select ${numbers(catalogValues.field, catalogValues.text)}
          from ${catalogValues}
          where ${catalogValues.itemId} = ${outer("item_id")}
            and ${ownedBy(catalogValues, owner)} and ${catalogValues.text} is not null
            and ${inArray(catalogValues.field, [...spec.things!])})`,
    values: own(spec.fields, true),
    plain: own(spec.plain ?? [], false),
    lines: !lines
      ? sql`'[]'::jsonb`
      : sql`(select coalesce(jsonb_agg(jsonb_build_object(${sql.join(
          lineKeys.map((k) => sql`${sql.raw(`'${k}'`)}, ${LINE[k]}`),
          sql`, `,
        )}) order by ${entryLines.position}), '[]'::jsonb)
        from ${entryLines} where ${keptLines})`,
    sets: spec.sets
      ? sql`(select coalesce(jsonb_agg(jsonb_build_object(${sql.join(
          setKeys.map((k) => sql`${sql.raw(`'${k}'`)}, ${SET[k]}`),
          sql`, `,
        )}) order by ${trainingSets.position}), '[]'::jsonb)
          from ${trainingSets}
          where ${trainingSets.entryId} = ${outer("id")} and ${ownedBy(trainingSets, owner)})`
      : sql`'[]'::jsonb`,
    whole: wholeOf(owner, outer),
    shown: sql<boolean>`(not ${fulfilledIn('"entries"')} and not exists (select 1 from entries pa
      where pa.id = ${outer("parent_id")} and pa.user_id = ${owner.id} and ${live("pa")}
        and pa.day = ${outer("day")} and not ${fulfilledIn("pa")}))`,
    begun: sql<boolean>`${begun}`,
    fulfilled: spec.fulfilled
      ? sql<boolean>`exists (select 1 from ${entryLinks}
        join entries f on f.id = ${entryLinks.fromId} and f.user_id = ${entryLinks.userId}
        where ${entryLinks.toId} = ${outer("id")} and ${ownedBy(entryLinks, owner)}
          and ${entryLinks.relation} = 'fulfils' and ${live("f")} and f.day = ${outer("day")})`
      : sql<boolean>`false`,
  };
  for (const [k, types] of Object.entries(spec.for ?? {}) as [
    Hanging,
    readonly string[],
  ][])
    COLUMNS[k] = sql`(case when ${inArray(entries.kind, [...types])} then ${COLUMNS[k]}
      else null end)`;
  const keys =
    spec.columns ??
    (Object.keys(COLUMNS) as (keyof AskedRow)[]).filter(
      (k) => !(ASKED_ONLY as readonly string[]).includes(k),
    );
  /** A set's clock leaves as JSON text: back to a `Date`, as drizzle gives a column. */
  const when = (v: unknown) => (v == null ? null : new Date(v as string));
  const query = db
    .select({
      ...Object.fromEntries(keys.map((k) => [k, COLUMNS[k]])),
      ...(spec.clock
        ? {
            timeZone: settings.timezone,
            boundaryMin: settings.dayBoundaryMin,
            timing: sql<unknown>`${settings.prefs} -> 'timing'`,
          }
        : {}),
    } as Record<string, SQL>)
    .from(entries);
  const most = spec.most;
  const all = (
    spec.clock
      ? query.leftJoin(
          settings,
          and(eq(settings.userId, entries.userId), ownedBy(settings, owner)),
        )
      : query
  ).where(and(...where));
  const order = [entries.day, entries.startAt, entries.id];
  const last = most && "last" in most;
  const sorted = all.orderBy(...(last ? order.map((c) => desc(c)) : order));
  const answer = (got: Record<string, unknown>[]) => {
    // on a copy: the rows given may be remembered
    const rows = last ? [...got].reverse() : got;
    const first = rows[0] as
      { timeZone?: string; boundaryMin?: number; timing?: unknown } | undefined;
    return {
      entries: rows.map(({ timeZone: _z, boundaryMin: _b, timing: _t, ...e }) => {
        if ("whole" in e) e.whole = decodeWhole(e.whole);
        // a part's column on another part's row leaves the database as null (cheaper than JSON)
        for (const k of Object.keys(spec.for ?? {}))
          if (e[k] === null) e[k] = k === "lines" || k === "sets" ? [] : {};
        // on copies: the rows given may be remembered and asked again (the device, W-237 A1)
        if (Array.isArray(e.sets))
          e.sets = (e.sets as SetRow[]).map((x) => ({
            ...x,
            ...("startedAt" in x ? { startedAt: when(x.startedAt) } : {}),
            ...("endedAt" in x ? { endedAt: when(x.endedAt) } : {}),
          }));
        return e as Narrow<K, L>;
      }),
      settings: spec.clock
        ? {
            // no settings row: the schema's own defaults, as `readClock` answers
            clock: {
              timeZone: first?.timeZone ?? (settings.timezone.default as string),
              boundaryMin:
                first?.boundaryMin ?? (settings.dayBoundaryMin.default as number),
            },
            pastPlanned: timingOf({ timing: first?.timing }).pastPlanned,
          }
        : null,
    };
  };
  return {
    query: most ? sorted.limit(last ? most.last : most.first) : sorted,
    answer: answer as (got: Record<string, unknown>[]) => {
      entries: Narrow<K, L>[];
      settings: Omit<Rows, "entries"> | null;
    },
  };
}
