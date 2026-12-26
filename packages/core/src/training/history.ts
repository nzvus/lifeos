/**
 * core/training/history.ts — what E6's trend, drop, rests and timing read
 * (dossiers/training.md §5): per exercise, its done sessions of the last
 * 120 days, oldest first, each with its sets (times and sides included),
 * its place in the session and the hard sets done before it for the same
 * muscles; and those sessions' exercises in order, for the person's timing.
 * Only days before `day` (the session's): a session opened later is judged
 * on what came before it. Owned by the owner.
 */
import { and, eq, gte, inArray, isNull, lt, sql, type Column } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { kept, remembers } from "../db/kept";
import { catalogValues, entries, entryValues, trainingSets } from "../db/schema";
import { pairSides, type MuscleDays, type TimedSet } from "../engines/training";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { entryRows } from "../read/rows";
import { mainMuscle, placesOf } from "./place";

export const HISTORY_DAYS = 120;

export type HistorySet = {
  reps: number | null;
  loadKg: string | null;
  rir: number | null;
  warmup: boolean;
  side: "left" | "right" | null;
  durationS: number | null;
  startedAt: number | null;
  endedAt: number | null;
};

export type HistorySession = {
  day: IsoDate;
  sessionId: string;
  /** Hard (working) sets done before it in the session for the same muscles. */
  before: number;
  /** Its place among that session's exercises for its main muscle, 0 = first (TR-20). */
  place: number;
  sets: HistorySet[];
};

export type TrainingHistory = {
  /** By exercise, oldest first. */
  byExercise: Map<string, HistorySession[]>;
  /** Each session's exercises in order, each its sets in order: the person's timing. */
  sessions: TimedSet[][][];
  /** Each past session's routine and working sets (all its exercises): a session's time chart
   * (VIS-115, Q-182 (a)). */
  past: Map<string, { day: IsoDate; routine: string | null; work: number }>;
};

type Row = {
  id: string;
  parentId: string;
  itemId: string;
  day: IsoDate;
  position: number;
};

/** Pure: the hard sets before each exercise entry, for muscles it shares with the earlier ones. */
export function hardSetsBefore(
  rows: readonly Row[],
  workSets: ReadonlyMap<string, number>,
  muscles: ReadonlyMap<string, readonly string[]>,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    const mine = muscles.get(r.itemId) ?? [];
    let n = 0;
    for (const o of rows)
      if (
        o.parentId === r.parentId &&
        o.position < r.position &&
        (muscles.get(o.itemId) ?? []).some((m) => mine.includes(m))
      )
        n += workSets.get(o.id) ?? 0;
    out.set(r.id, n);
  }
  return out;
}

/**
 * Pure: a session's exercises in its own order (Q-609 (a)): by their stored place, else the
 * order they were added in (after the placed; ties by id). The rows come back in the order
 * added, each with its place: sort a session's own by `position` to walk it.
 */
export function placed<T extends { id: string; createdAt: Date }>(
  rows: readonly T[],
  stored: (row: T) => number | undefined,
): (T & { position: number })[] {
  return [...rows]
    .sort(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .map((r, i) => ({ ...r, position: stored(r) ?? 1000 + i }));
}

export async function readTrainingHistory(
  db: Db,
  owner: Owner,
  exerciseIds: readonly string[],
  /** The session left out (the one being judged); null: none (the Library's scores). */
  except: string | null,
  day: IsoDate,
): Promise<TrainingHistory> {
  const rows = await readHistoryRows(
    db,
    owner,
    exerciseIds,
    addDays(day, -HISTORY_DAYS),
    day,
  );
  return historyOf(rows, exerciseIds, except, day);
}

/** What a history is made of, as read once (`readHistoryRows`); `historyOf` makes it. */
export type HistoryRows = {
  uses: { parentId: string | null; day: string }[];
  children: {
    id: string;
    parentId: string | null;
    itemId: string | null;
    day: string;
    createdAt: Date;
  }[];
  positions: { entryId: string; num: string | null }[];
  sets: ({ entryId: string; position: number } & Omit<
    HistorySet,
    "startedAt" | "endedAt"
  > & { startedAt: Date | null; endedAt: Date | null })[];
  /** An exercise's muscles, and whether it is a cardio (it trains none, TR-50). */
  groups: { itemId: string; text: string | null; cardio: boolean }[];
  parents: { id: string; itemId: string | null }[];
};

/** A done set as the statement sends it, its keys left out (fewer bytes): position, reps, load,
 * rir, warm-up, side, seconds, start and end in ms. */
type SetCells = [
  number,
  number | null,
  string | null,
  number | null,
  boolean,
  "left" | "right" | null,
  number | null,
  number | null,
  number | null,
];

/**
 * The rows of these exercises' histories for every day from `from` up to `before` (excluded):
 * their done uses, each with its session and day, and those sessions' exercises, positions,
 * done sets, muscles and routines. One read for several histories of the same exercises in the
 * frame — a session's before it and with it (Q-617 (a)) — each made by `historyOf`. No
 * statement with no exercise, else one: a row an exercise of those sessions, carrying what
 * hangs from it, by day, then the order added (Q-608 (a)). Its own statement, not the door's
 * (PAT-114): the door reads a session by its own day and brings every set, 2× the bytes. It
 * starts with `select`, or the conditional layer would not know it as a read (W-183).
 */
export async function readHistoryRows(
  db: Db,
  owner: Owner,
  exerciseIds: readonly string[],
  from: IsoDate,
  before: IsoDate,
): Promise<HistoryRows> {
  const wanted = [...new Set(exerciseIds)];
  if (wanted.length === 0)
    return { uses: [], children: [], positions: [], sets: [], groups: [], parents: [] };
  if (remembers(db))
    return historyRowsIn(await everyRow(db, owner), new Set(wanted), from, before);
  return historyRowsOf(await askHistory(db, owner, { wanted, from, before }));
}

type HistoryRow = Awaited<ReturnType<typeof askHistory>>[number];
/** On a device that remembers (W-237 A1): the rows of every exercise and day, once for all. */
const everyRow = (db: Db, owner: Owner): Promise<HistoryRow[]> =>
  kept(db, owner, "historyRows", {}, () => askHistory(db, owner, null));

/**
 * The statement's rows for these exercises in the frame, out of those with no exercise and no day
 * named: a use is one of them that is of these exercises and in the frame, and a row is kept when
 * its session has such a use — the statement's own two conditions; the order is by day either way.
 */
function historyRowsIn(
  rows: readonly HistoryRow[],
  wanted: ReadonlySet<string>,
  from: IsoDate,
  before: IsoDate,
): HistoryRows {
  const used = (r: HistoryRow) =>
    r.used &&
    r.itemId !== null &&
    wanted.has(r.itemId) &&
    r.day >= from &&
    r.day < before;
  const sessions = new Set(rows.flatMap((r) => (used(r) ? [r.parentId] : [])));
  return historyRowsOf(
    rows.filter((r) => sessions.has(r.parentId)).map((r) => ({ ...r, used: used(r) })),
  );
}

/** The statement; `of` null: every exercise, every day. */
function askHistory(
  db: Db,
  owner: Owner,
  of: { wanted: string[]; from: IsoDate; before: IsoDate } | null,
) {
  const use = alias(entries, "use_e");
  /** A live, done use of these exercises in the frame. */
  const used = (e: typeof entries | typeof use) =>
    and(
      ownedBy(e, owner),
      eq(e.kind, "session_exercise"),
      eq(e.status, "done"),
      isNull(e.deletedAt),
      of ? inArray(e.itemId, of.wanted) : undefined,
      of ? gte(e.day, of.from) : undefined,
      of ? lt(e.day, of.before) : undefined,
    );
  /** The row the select is on: inside a subquery a bare column is the inner table's. */
  const own = (column: string) => sql.raw(`"entries"."${column}"`);
  const ms = (c: Column) => sql`floor(extract(epoch from ${c}) * 1000)::bigint`;
  const t = trainingSets;
  return db
    .select({
      id: entries.id,
      parentId: entries.parentId,
      itemId: entries.itemId,
      day: entries.day,
      createdAt: entries.createdAt,
      used: sql<boolean>`(${used(entries)}) is true`,
      position: sql<string | null>`(select coalesce(${entryValues.num}, 0)::text
        from ${entryValues} where ${entryValues.entryId} = ${own("id")}
          and ${ownedBy(entryValues, owner)} and ${entryValues.field} = 'position')`,
      sets: sql<
        SetCells[] | null
      >`(select json_agg(json_build_array(${t.position}, ${t.reps},
          ${t.loadKg}::text, ${t.rir}, ${t.warmup}, ${t.side}, ${t.durationS},
          ${ms(t.startedAt)}, ${ms(t.endedAt)}) order by ${t.position})
        from ${t} where ${t.entryId} = ${own("id")} and ${ownedBy(t, owner)} and ${t.done})`,
      muscles: sql<string | null>`(select ${catalogValues.text} from ${catalogValues}
        where ${catalogValues.itemId} = ${own("item_id")} and ${ownedBy(catalogValues, owner)}
          and ${catalogValues.field} = 'muscleGroups')`,
      cardio: sql<boolean>`exists (select 1 from ${catalogValues}
        where ${catalogValues.itemId} = ${own("item_id")} and ${ownedBy(catalogValues, owner)}
          and ${catalogValues.field} = 'kind' and ${catalogValues.text} = 'cardio')`,
      // its session's routine (the time chart, Q-182 (a))
      routine: sql<string | null>`(select r.item_id from entries r
        where r.id = ${own("parent_id")} and r.user_id = ${owner.id})`,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        sql`${entries.parentId} = any(array(${db
          .select({ id: use.parentId })
          .from(use)
          .where(used(use))}))`,
      ),
    )
    .orderBy(entries.day, entries.createdAt, entries.id);
}

function historyRowsOf(rows: HistoryRow[]): HistoryRows {
  const at = (v: number | null) => (v === null ? null : new Date(v));
  const muscles = new Map(rows.map((r) => [r.itemId, r]));
  const routines = new Map(rows.map((r) => [r.parentId, r.routine]));
  return {
    uses: rows.filter((r) => r.used),
    children: rows,
    positions: rows.flatMap((r) =>
      r.position === null ? [] : [{ entryId: r.id, num: r.position }],
    ),
    sets: rows.flatMap((r) =>
      (r.sets ?? []).map(
        ([position, reps, loadKg, rir, warmup, side, durationS, start, end]) => ({
          entryId: r.id,
          position,
          reps,
          loadKg,
          rir,
          warmup,
          side,
          durationS,
          startedAt: at(start),
          endedAt: at(end),
        }),
      ),
    ),
    groups: [...muscles].flatMap(([itemId, r]) =>
      itemId && r.muscles !== null ? [{ itemId, text: r.muscles, cardio: r.cardio }] : [],
    ),
    parents: [...routines].flatMap(([id, itemId]) => (id ? [{ id, itemId }] : [])),
  };
}

/**
 * Pure: the history of `exerciseIds` up to `day` (excluded), `except` left out, from rows read
 * for those exercises over a frame holding the day −120 to `day` (`readHistoryRows`). Only the
 * uses are filtered back to the history's own days and session; its sessions' exercises
 * follow, and what hangs from an exercise or a session (positions, sets, muscles, routines) is
 * found by its id.
 */
export function historyOf(
  read: HistoryRows,
  exerciseIds: readonly string[],
  except: string | null,
  day: IsoDate,
): TrainingHistory {
  const empty: TrainingHistory = { byExercise: new Map(), sessions: [], past: new Map() };
  if (exerciseIds.length === 0) return empty;
  const since = addDays(day, -HISTORY_DAYS);
  // a use with no session is dropped below, as the old `<>` dropped it
  const mine = read.uses.filter(
    (m) => m.day >= since && m.day < day && m.parentId !== except,
  );
  const sessionIds = [...new Set(mine.flatMap((m) => (m.parentId ? [m.parentId] : [])))];
  if (sessionIds.length === 0) return empty;
  const ours = new Set(sessionIds);
  const children = read.children.filter(
    (c) => c.parentId !== null && ours.has(c.parentId),
  );
  const { sets, groups, parents } = read;
  const pos = new Map(read.positions.map((p) => [p.entryId, Number(p.num ?? 0)]));
  const rows: Row[] = placed(
    children.flatMap((c) =>
      c.parentId && c.itemId ? [{ ...c, parentId: c.parentId, itemId: c.itemId }] : [],
    ),
    (c) => pos.get(c.id),
  ).map((c) => ({
    id: c.id,
    parentId: c.parentId,
    itemId: c.itemId,
    day: c.day,
    position: c.position,
  }));
  // a pair sx · dx is one set, from sx's start to dx's end (TR-13)
  const rowsOf = new Map<string, typeof sets>();
  for (const s of sets) rowsOf.set(s.entryId, [...(rowsOf.get(s.entryId) ?? []), s]);
  const setsOf = new Map<string, HistorySet[]>();
  for (const [entryId, own] of rowsOf)
    setsOf.set(
      entryId,
      pairSides(own).map((s) => ({
        reps: s.reps,
        loadKg: s.loadKg,
        rir: s.rir,
        warmup: s.warmup,
        side: s.side ?? null,
        durationS: s.durationS,
        startedAt: s.startedAt?.getTime() ?? null,
        endedAt: s.endedAt?.getTime() ?? null,
      })),
    );
  const work = new Map(
    rows.map((r) => [r.id, (setsOf.get(r.id) ?? []).filter((s) => !s.warmup).length]),
  );
  const muscles = new Map(
    groups.map((g) => [
      g.itemId,
      (g.text ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ]),
  );
  const before = hardSetsBefore(rows, work, muscles);
  // Each exercise's place among those for its main muscle in its session (TR-20).
  const cardio = new Set(groups.flatMap((g) => (g.cardio ? [g.itemId] : [])));
  const inSession = new Map<string, Row[]>();
  for (const r of rows)
    inSession.set(r.parentId, [...(inSession.get(r.parentId) ?? []), r]);
  const place = new Map(
    [...inSession.values()].flatMap((own) => [
      ...placesOf(
        own.map((r) => ({
          id: r.id,
          muscle: mainMuscle({
            kind: cardio.has(r.itemId) ? "cardio" : null,
            muscles: muscles.get(r.itemId) ?? [],
          }),
          position: r.position,
          sets: setsOf.get(r.id) ?? [],
        })),
      ),
    ]),
  );
  const byExercise = new Map<string, HistorySession[]>();
  const wanted = new Set(exerciseIds);
  for (const r of [...rows].sort((a, b) => a.day.localeCompare(b.day))) {
    const own = setsOf.get(r.id) ?? [];
    if (!wanted.has(r.itemId) || own.length === 0) continue;
    byExercise.set(r.itemId, [
      ...(byExercise.get(r.itemId) ?? []),
      {
        day: r.day,
        sessionId: r.parentId,
        before: before.get(r.id) ?? 0,
        place: place.get(r.id) ?? 0,
        sets: own,
      },
    ]);
  }
  const sessions = sessionIds.map((sid) =>
    rows
      .filter((r) => r.parentId === sid)
      .sort((a, b) => a.position - b.position)
      .map((r) => setsOf.get(r.id) ?? []),
  );
  const routineOf = new Map(parents.map((x) => [x.id, x.itemId]));
  const past = new Map<string, { day: IsoDate; routine: string | null; work: number }>();
  for (const r of rows) {
    const was = past.get(r.parentId);
    past.set(r.parentId, {
      day: r.day as IsoDate,
      routine: routineOf.get(r.parentId) ?? null,
      work: (was?.work ?? 0) + (work.get(r.id) ?? 0),
    });
  }
  return { byExercise, sessions, past };
}

/**
 * The days each main muscle was trained (Q-631 (a), TR-50): a done exercise with a done working
 * set, by the first of its muscles, from `HISTORY_DAYS` and four weeks before `day` to `day`
 * included — so the oldest session of a history has its own four weeks — with the log's first
 * day. A cardio trains no muscle here: the standard is about strength work (ACSM 2026, WHO
 * 2020). One statement, a row a muscle: the sets stay in the database (the door would bring
 * every one of 148 days, PAT-114: 70 KB for 4, 7,3 ms for 2,8, W-249). Answers by exercise from
 * the catalog as read: null for a cardio, or an exercise with no muscle.
 */
export async function readMuscleDays(
  db: Db,
  owner: Owner,
  day: IsoDate,
  catalog: readonly { id: string; kind: string | null; muscles: readonly string[] }[],
): Promise<(exerciseId: string | undefined) => MuscleDays | null> {
  const kinds = alias(catalogValues, "kind_v");
  const since = addDays(day, -(HISTORY_DAYS + 4 * 7));
  const every = remembers(db);
  // null for a cardio or an exercise with no muscle: its days still say when the log began
  const main = sql<
    string | null
  >`case when ${kinds.text} is distinct from 'cardio' then trim(split_part(${catalogValues.text}, ',', 1)) end`;
  const rows = await db
    .select({
      muscle: main,
      // a device that remembers asks every day, the same for each day drawn (W-237 A1)
      days: every
        ? sql<string[] | null>`json_agg(distinct ${entries.day})`
        : sql<
            string[] | null
          >`json_agg(distinct ${entries.day}) filter (where ${entries.day} between ${since} and ${day})`,
      first: sql<string>`min(${entries.day})::text`,
    })
    .from(entries)
    .innerJoin(
      trainingSets,
      and(
        eq(trainingSets.entryId, entries.id),
        ownedBy(trainingSets, owner),
        eq(trainingSets.done, true),
        eq(trainingSets.warmup, false),
      ),
    )
    .leftJoin(
      catalogValues,
      and(
        eq(catalogValues.itemId, entries.itemId),
        ownedBy(catalogValues, owner),
        eq(catalogValues.field, "muscleGroups"),
      ),
    )
    .leftJoin(
      kinds,
      and(
        eq(kinds.itemId, entries.itemId),
        ownedBy(kinds, owner),
        eq(kinds.field, "kind"),
      ),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
      ),
    )
    .groupBy(sql`1`);
  const first = rows.map((r) => r.first).sort()[0] ?? null;
  const by = new Map(
    rows.map((r) => [r.muscle, (r.days ?? []).filter((d) => d >= since && d <= day)]),
  );
  const mainOf = new Map(
    catalog.flatMap((e) =>
      e.kind !== "cardio" && e.muscles[0] ? [[e.id, e.muscles[0]] as const] : [],
    ),
  );
  return (id) => {
    const muscle = id === undefined ? undefined : mainOf.get(id);
    return muscle === undefined ? null : { days: by.get(muscle) ?? [], first };
  };
}

/**
 * The working sets of the last `days` days up to `day` included, per
 * exercise (the session in progress counts what is already done): what
 * E6's weekly volume reads (session.md §5.4). Exercises used in the last 28
 * days come with it, with no sets when none this week, so the volume can
 * name what is missing. Owned by the owner.
 */
export async function readWeekWork(
  db: Db,
  owner: Owner,
  day: IsoDate,
  days = 7,
): Promise<{ exerciseId: string; sets: number }[]> {
  // the door's rows (PAT-114; slice 3c): the 28 days' exercises with their sets
  const { entries: kids } = await entryRows(db, owner, {
    types: ["session_exercise"],
    frame: { from: addDays(day, -27), to: day },
    fields: [],
    sets: ["position", "side", "warmup", "done"],
    columns: ["id", "itemId", "day", "sets"],
  });
  const from = addDays(day, -(days - 1));
  const out = new Map<string, number>();
  for (const k of kids) {
    if (!k.itemId) continue;
    // a pair sx · dx counts once (TR-13)
    const own = pairSides(k.sets.filter((x) => x.done && !x.warmup)).length;
    const n = k.day >= from ? own : 0;
    if (n > 0 || own > 0) out.set(k.itemId, (out.get(k.itemId) ?? 0) + n);
  }
  return [...out].map(([exerciseId, n]) => ({ exerciseId, sets: n }));
}
