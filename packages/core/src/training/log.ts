/**
 * core/training/log.ts — an exercise's log for Library (V-07): its done
 * sessions, newest first, each with its work sets and best e1RM (E6, warm-ups
 * left out; an exercise with no work set that day is not a session).
 */
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, trainingSets } from "../db/schema";
import { dayE1rm } from "../engines/training/sets";
import { pairSides } from "../engines/training/sides";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";

export type LoggedSet = {
  reps: number | null;
  loadKg: string | null;
  rir: number | null;
};
export type ExerciseSession = {
  day: IsoDate;
  sets: LoggedSet[];
  best: number | null;
  /** The session it was done in (REL-20), and that session's routine when it had one (REL-21). */
  sessionId?: string | null;
  routineId?: string | null;
};

/** Pure: the day's «forza stimata» of these sets (`dayE1rm`, TR-21 round 2); null when its best
 * set has over 10 reps, or none has reps and a load. */
export function bestE1rm(sets: readonly LoggedSet[]): number | null {
  return dayE1rm(
    sets.flatMap((s) =>
      s.reps === null || s.loadKg === null
        ? []
        : [{ reps: s.reps, kg: Number(s.loadKg) }],
    ),
  );
}

/** Each exercise's done sessions, newest first (all of them, or one exercise's). */
export async function readExerciseLog(
  db: Db,
  owner: Owner,
  exerciseId?: string,
): Promise<Map<string, ExerciseSession[]>> {
  const done = await db
    .select({
      id: entries.id,
      itemId: entries.itemId,
      day: entries.day,
      parentId: entries.parentId,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        ...(exerciseId ? [eq(entries.itemId, exerciseId)] : []),
      ),
    )
    .orderBy(desc(entries.day), desc(entries.createdAt));
  const out = new Map<string, ExerciseSession[]>();
  if (done.length === 0) return out;
  const sets = await db
    .select({
      entryId: trainingSets.entryId,
      position: trainingSets.position,
      side: trainingSets.side,
      reps: trainingSets.reps,
      loadKg: trainingSets.loadKg,
      rir: trainingSets.rir,
      warmup: trainingSets.warmup,
    })
    .from(trainingSets)
    .where(
      and(
        ownedBy(trainingSets, owner),
        inArray(
          trainingSets.entryId,
          done.map((d) => d.id),
        ),
        eq(trainingSets.done, true),
      ),
    )
    .orderBy(trainingSets.position);
  // Each session's routine (REL-21): the parent entry's item, when it has one.
  const parentIds = [...new Set(done.flatMap((d) => (d.parentId ? [d.parentId] : [])))];
  const parents = parentIds.length
    ? await db
        .select({ id: entries.id, itemId: entries.itemId })
        .from(entries)
        .where(and(ownedBy(entries, owner), inArray(entries.id, parentIds)))
    : [];
  const routineOf = new Map(parents.map((p) => [p.id, p.itemId]));
  const by = new Map<string, LoggedSet[]>();
  // a pair sx · dx is one set: a record is what both sides reached (TR-13)
  const rowsOf = new Map<string, typeof sets>();
  for (const s of sets) rowsOf.set(s.entryId, [...(rowsOf.get(s.entryId) ?? []), s]);
  for (const s of [...rowsOf.values()].flatMap((own) => pairSides(own)))
    if (!s.warmup)
      by.set(s.entryId, [
        ...(by.get(s.entryId) ?? []),
        { reps: s.reps, loadKg: s.loadKg, rir: s.rir },
      ]);
  for (const d of done) {
    const own = by.get(d.id) ?? [];
    // An exercise added to a session but never trained is not one of its sessions.
    if (!d.itemId || own.length === 0) continue;
    out.set(d.itemId, [
      ...(out.get(d.itemId) ?? []),
      {
        day: d.day,
        sets: own,
        best: bestE1rm(own),
        sessionId: d.parentId,
        routineId: d.parentId ? (routineOf.get(d.parentId) ?? null) : null,
      },
    ]);
  }
  return out;
}

/**
 * An exercise's records (TR-23), from its confirmed working sets, all time, shown from its
 * 3rd session: «forza stimata» (best e1RM, TR-21), «carico massimo», and the most reps at his
 * usual load («record a 40 kg»: the load he used in the most sessions, the heavier on a tie);
 * with no load (body libero): the most reps. Each with its day. Null under 3 sessions.
 * Not yet: «circa» loads left out, the longest time for an exercise a tempo (the log does not
 * read them).
 */
export type ExerciseRecords = {
  e1rm: { kg: number; day: IsoDate } | null;
  load: { kg: number; reps: number; day: IsoDate } | null;
  repsAt: { kg: number | null; reps: number; day: IsoDate } | null;
};

export function recordsOf(sessions: readonly ExerciseSession[]): ExerciseRecords | null {
  if (sessions.length < 3) return null;
  const out: ExerciseRecords = { e1rm: null, load: null, repsAt: null };
  const usedOn = new Map<number, number>();
  // Oldest first, so the first day a record was set is the one shown.
  const old = [...sessions].sort((a, b) => a.day.localeCompare(b.day));
  for (const s of old) {
    if (s.best !== null && (out.e1rm === null || s.best > out.e1rm.kg))
      out.e1rm = { kg: s.best, day: s.day };
    const loads = new Set<number>();
    for (const x of s.sets) {
      if (x.loadKg === null || x.reps === null) continue;
      const kg = Number(x.loadKg);
      if (!(kg > 0)) continue;
      loads.add(kg);
      if (
        out.load === null ||
        kg > out.load.kg ||
        (kg === out.load.kg && x.reps > out.load.reps)
      )
        out.load = { kg, reps: x.reps, day: s.day };
    }
    for (const kg of loads) usedOn.set(kg, (usedOn.get(kg) ?? 0) + 1);
  }
  const usual = [...usedOn].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? null;
  for (const s of old)
    for (const x of s.sets) {
      if (x.reps === null) continue;
      const kg = x.loadKg === null ? null : Number(x.loadKg);
      if (usual === null ? kg !== null && kg > 0 : kg !== usual) continue;
      if (out.repsAt === null || x.reps > out.repsAt.reps)
        out.repsAt = { kg: usual, reps: x.reps, day: s.day };
    }
  return out;
}

/**
 * The session a scheda's box draws: the one asked, when it is one of the scheda's own, else the
 * last one done with a working set, else the last one done (put on a day gone, its serie not said,
 * it has nothing to draw: W-219); null: none. `asked`: an id (`UUID`).
 */
export async function readRoutineSession(
  db: Db,
  owner: Owner,
  routineId: string,
  asked?: string,
): Promise<string | null> {
  const its = asked === undefined ? undefined : eq(entries.id, asked);
  // the outer row named by hand: a column in a subquery prints unqualified
  const trained = sql`exists (select 1 from ${entries} x
    join ${trainingSets} t on t.entry_id = x.id
    where x.parent_id = "entries"."id" and x.user_id = "entries"."user_id"
      and x.deleted_at is null and t.done and not t.warmup)`;
  const [one] = await db
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session"),
        eq(entries.itemId, routineId),
        isNull(entries.deletedAt),
        or(eq(entries.status, "done"), its),
      ),
    )
    .orderBy(
      ...(its ? [desc(its)] : []),
      desc(trained),
      desc(entries.day),
      desc(entries.createdAt),
    )
    .limit(1);
  return one?.id ?? null;
}
