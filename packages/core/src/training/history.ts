/**
 * core/training/history.ts — what E6's trend, drop, rests and timing read
 * (dossiers/training.md §5): per exercise, its done sessions of the last
 * 120 days, oldest first, each with its sets (times and sides included),
 * its place in the session and the hard sets done before it for the same
 * muscles; and those sessions' exercises in order, for the person's timing.
 * Only days before `day` (the session's): a session opened later is judged
 * on what came before it. Owned by the owner.
 */
import { and, eq, gte, inArray, isNull, lt } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues, entries, entryValues, trainingSets } from "../db/schema";
import { pairSides, type TimedSet } from "../engines/training";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { entryRows } from "../read/rows";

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
  /** Its place among the exercises done in that session, 0 = first (the order effect). */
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
export type HistoryRows = Awaited<ReturnType<typeof readHistoryRows>>;

/**
 * The rows of these exercises' histories for every day from `from` up to `before` (excluded):
 * their done uses, each with its session and day, and those sessions' exercises, positions,
 * done sets, muscles and routines. One read for several histories of the same exercises in the
 * frame — a session's before it and with it (Q-617 (a)) — each made by `historyOf`. No
 * statement with no exercise; one when none was done in the frame.
 */
export async function readHistoryRows(
  db: Db,
  owner: Owner,
  exerciseIds: readonly string[],
  from: IsoDate,
  before: IsoDate,
) {
  const none = {
    uses: [] as { parentId: string | null; day: string }[],
    children: [] as {
      id: string;
      parentId: string | null;
      itemId: string | null;
      day: string;
      createdAt: Date;
    }[],
    positions: [] as { entryId: string; num: string | null }[],
    sets: [] as {
      entryId: string;
      position: number;
      reps: number | null;
      loadKg: string | null;
      rir: number | null;
      warmup: boolean;
      side: "left" | "right" | null;
      durationS: number | null;
      startedAt: Date | null;
      endedAt: Date | null;
    }[],
    groups: [] as { itemId: string; text: string | null }[],
    parents: [] as { id: string; itemId: string | null }[],
  };
  if (exerciseIds.length === 0) return none;
  const uses = await db
    .select({ parentId: entries.parentId, day: entries.day })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        inArray(entries.itemId, [...new Set(exerciseIds)]),
        gte(entries.day, from),
        lt(entries.day, before),
      ),
    );
  const sessionIds = [...new Set(uses.flatMap((m) => (m.parentId ? [m.parentId] : [])))];
  if (sessionIds.length === 0) return { ...none, uses };
  const children = await db
    .select({
      id: entries.id,
      parentId: entries.parentId,
      itemId: entries.itemId,
      day: entries.day,
      createdAt: entries.createdAt,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        inArray(entries.parentId, sessionIds),
      ),
    );
  const childIds = children.map((c) => c.id);
  const [positions, sets, groups, parents] = await Promise.all([
    db
      .select({ entryId: entryValues.entryId, num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          inArray(entryValues.entryId, childIds),
          eq(entryValues.field, "position"),
        ),
      ),
    // only what a HistorySet holds: a row's ids and the other columns were half the bytes (W-183)
    db
      .select({
        entryId: trainingSets.entryId,
        position: trainingSets.position,
        reps: trainingSets.reps,
        loadKg: trainingSets.loadKg,
        rir: trainingSets.rir,
        warmup: trainingSets.warmup,
        side: trainingSets.side,
        durationS: trainingSets.durationS,
        startedAt: trainingSets.startedAt,
        endedAt: trainingSets.endedAt,
      })
      .from(trainingSets)
      .where(
        and(
          ownedBy(trainingSets, owner),
          inArray(trainingSets.entryId, childIds),
          eq(trainingSets.done, true),
        ),
      )
      .orderBy(trainingSets.position),
    db
      .select({ itemId: catalogValues.itemId, text: catalogValues.text })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, [
            ...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : []))),
          ]),
          eq(catalogValues.field, "muscleGroups"),
        ),
      ),
    // each session's routine (its time chart, Q-182 (a))
    db
      .select({ id: entries.id, itemId: entries.itemId })
      .from(entries)
      .where(and(ownedBy(entries, owner), inArray(entries.id, sessionIds))),
  ]);
  return { uses, children, positions, sets, groups, parents };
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
  // a null session is left out as SQL's `<>` leaves it (and dropped below with none)
  const mine = read.uses.filter(
    (m) =>
      m.day >= since &&
      m.day < day &&
      (except === null || (m.parentId ?? except) !== except),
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
  // Each exercise's place among those done (with sets) in its session.
  const place = new Map<string, number>();
  for (const sid of new Set(rows.map((r) => r.parentId)))
    rows
      .filter((r) => r.parentId === sid && (setsOf.get(r.id)?.length ?? 0) > 0)
      .sort((a, b) => a.position - b.position)
      .forEach((r, i) => place.set(r.id, i));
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
