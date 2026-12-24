/**
 * core/training/session.ts — a session's writes as verbs through the door (PAT-24; the path's
 * step 4, task 5b): started, an exercise added, today's sets and readiness, finished, reopened,
 * its exercises reordered, changed, taken out and put back. Each keeps the rules it had in
 * `write.ts` (V-05, TR-07, Q-417 (a)) and writes through the Writer; the times it stamps are in
 * its input, so a command replays the same rows (ADR-0070).
 */
import { and, count, eq, isNotNull, isNull, not, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, entries, entryValues, trainingSets } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { time } from "../entries/inputs";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { liveEntry } from "./write";

/** One number of an entry, made or replaced (`entry_values`' key: entry and field). */
const setValue = (w: Writer, entryId: string, field: string, num: string) =>
  w.put(entryValues, { entryId, field, num }, { num });

/** A session's exercise at `position`; its id. */
async function addChild(
  w: Writer,
  sessionId: string,
  day: string,
  exerciseId: string,
  position: number,
) {
  const [x] = await w.add(entries, [
    {
      kind: "session_exercise",
      day,
      status: "planned",
      parentId: sessionId,
      itemId: exerciseId,
      source: "typed",
    },
  ]);
  await w.add(entryValues, [
    { entryId: x!.id, field: "position", num: String(position) },
  ]);
  return x!.id;
}

/** Starts a session on `day` at `startAt` with these exercises in order; its id. One
 *  planned on a day to come may have no time (`startAt` null; Q-440 (a), MOD-15). */
export const startSessionVerb = defineVerb({
  name: "startSession",
  input: z.object({
    day: isoDay,
    startAt: time.nullable(),
    routineId: z.string().nullable(),
    exerciseIds: z.array(z.string()),
  }),
  write: async (w, p) => {
    const [s] = await w.add(entries, [
      {
        kind: "session",
        day: p.day,
        status: "planned",
        startAt: p.startAt,
        itemId: p.routineId,
        source: "typed",
      },
    ]);
    for (const [position, exerciseId] of p.exerciseIds.entries())
      await addChild(w, s!.id, p.day, exerciseId, position);
    return s!.id;
  },
});

export function startSession(
  db: Db,
  owner: Owner,
  p: {
    day: IsoDate;
    startAt: Date | null;
    routineId: string | null;
    exerciseIds: readonly string[];
  },
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
): Promise<string> {
  return call(db, owner, startSessionVerb, p, into);
}

/** Adds an exercise at the end of a live session; its entry id, or null. */
export const addExerciseVerb = defineVerb({
  name: "addExercise",
  input: z.object({ sessionId: z.string(), exerciseId: z.string() }),
  write: async (w, { sessionId, exerciseId }) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s) return null;
    const [n] = await w.db
      .select({ n: count() })
      .from(entries)
      .where(
        and(
          ownedBy(entries, w.owner),
          eq(entries.parentId, sessionId),
          isNull(entries.deletedAt),
        ),
      );
    return addChild(w, sessionId, s.day, exerciseId, n!.n);
  },
});

export function addExercise(
  db: Db,
  owner: Owner,
  sessionId: string,
  exerciseId: string,
): Promise<string | null> {
  return call(db, owner, addExerciseVerb, { sessionId, exerciseId });
}

/** A whole number from 1 to `max`, or null (cleared). */
const inRange = (value: number | null, max: number) =>
  value === null || (Number.isInteger(value) && value >= 1 && value <= max);

/** One small number of a live entry of `kind`, set (1–`max`) or cleared (null). */
function setSmall(field: string, kind: string, max: number) {
  return async (w: Writer, id: string, value: number | null) => {
    if (!(await liveEntry(w.db, w.owner, id, kind))) return false;
    if (!inRange(value, max)) return false;
    if (value === null)
      await w.drop(
        entryValues,
        and(eq(entryValues.entryId, id), eq(entryValues.field, field))!,
      );
    else await setValue(w, id, field, String(value));
    return true;
  };
}

const setSets = setSmall("sets", "session_exercise", 10);
/** How many set he does today of a session's exercise (1–10, Q-379 (a)); null: the proposed ones. */
export const setExerciseSetsVerb = defineVerb({
  name: "setExerciseSets",
  input: z.object({ exerciseEntryId: z.string(), value: z.number().nullable() }),
  write: (w, { exerciseEntryId, value }) => setSets(w, exerciseEntryId, value),
});

export async function setExerciseSets(
  db: Db,
  owner: Owner,
  exerciseEntryId: string,
  value: number | null,
): Promise<boolean> {
  // not a whole 1–10: nothing changes, as before the door (the verb refuses NaN)
  if (!inRange(value, 10)) return false;
  return call(db, owner, setExerciseSetsVerb, { exerciseEntryId, value });
}

const setReady = setSmall("readiness", "session", 5);
/** How ready the person feels at the start (1–5), on the session; null clears it. */
export const setReadinessVerb = defineVerb({
  name: "setReadiness",
  input: z.object({ sessionId: z.string(), value: z.number().nullable() }),
  write: (w, { sessionId, value }) => setReady(w, sessionId, value),
});

export async function setReadiness(
  db: Db,
  owner: Owner,
  sessionId: string,
  value: number | null,
): Promise<boolean> {
  if (!inRange(value, 5)) return false;
  return call(db, owner, setReadinessVerb, { sessionId, value });
}

/** A session's live exercises (`entries` of this parent). */
const childrenOf = (sessionId: string) =>
  and(eq(entries.parentId, sessionId), isNull(entries.deletedAt))!;

// An exercise with a set; the outer row named by hand (a column in a subquery prints unqualified).
const hasSets = sql`exists (select 1 from ${trainingSets} where ${trainingSets.entryId} = "entries"."id")`;

/** Ends a live session at `endAt`: it and its exercises are done, with its minutes. */
export const finishSessionVerb = defineVerb({
  name: "finishSession",
  input: z.object({ sessionId: z.string(), endAt: time }),
  write: async (w, { sessionId, endAt }) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s) return false;
    const start = s.startAt && s.startAt < endAt ? s.startAt : null;
    await w.change(entries, eq(entries.id, sessionId), {
      status: "done",
      ...(start ? { endAt } : {}),
    });
    // An exercise with no set was not done: skipped, so «last time» never points at it.
    await w.change(entries, and(childrenOf(sessionId), hasSets)!, { status: "done" });
    await w.change(entries, and(childrenOf(sessionId), not(hasSets))!, {
      status: "skipped",
    });
    if (start)
      await setValue(
        w,
        sessionId,
        "durationMin",
        String(Math.round((endAt.getTime() - start.getTime()) / 60_000)),
      );
    return true;
  },
});

export function finishSession(
  db: Db,
  owner: Owner,
  sessionId: string,
  endAt: Date,
): Promise<boolean> {
  return call(db, owner, finishSessionVerb, { sessionId, endAt });
}

/** «Riprendi»: a finished session is in progress again — no end, no minutes, its exercises open. */
export const reopenSessionVerb = defineVerb({
  name: "reopenSession",
  input: z.object({ sessionId: z.string() }),
  write: async (w, { sessionId }) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s || s.status !== "done") return false;
    await w.change(entries, eq(entries.id, sessionId), {
      status: "planned",
      endAt: null,
    });
    await w.change(entries, childrenOf(sessionId), { status: "planned" });
    await w.drop(
      entryValues,
      and(eq(entryValues.entryId, sessionId), eq(entryValues.field, "durationMin"))!,
    );
    return true;
  },
});

export function reopenSession(db: Db, owner: Owner, sessionId: string): Promise<boolean> {
  return call(db, owner, reopenSessionVerb, { sessionId });
}

/**
 * A live session's exercises in a new order (session.md §5.2: «Fai dopo»,
 * and its «Annulla»): positions 0… as given. Every id must be a live exercise
 * of the session; false otherwise, and nothing changes.
 */
export const reorderExercisesVerb = defineVerb({
  name: "reorderExercises",
  input: z.object({ sessionId: z.string(), entryIds: z.array(z.string()) }),
  write: async (w, { sessionId, entryIds }) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s) return false;
    const kids = await w.db
      .select({ id: entries.id })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), childrenOf(sessionId)));
    const live = new Set(kids.map((k) => k.id));
    if (entryIds.length !== live.size || !entryIds.every((id) => live.has(id)))
      return false;
    for (const [i, id] of entryIds.entries())
      await setValue(w, id, "position", String(i));
    return true;
  },
});

export function reorderExercises(
  db: Db,
  owner: Owner,
  sessionId: string,
  entryIds: readonly string[],
): Promise<boolean> {
  return call(db, owner, reorderExercisesVerb, { sessionId, entryIds });
}

/**
 * «Cambia» (session.md §5.2, a machine taken): an exercise not begun becomes
 * another of the person's exercises, at the same place. Its id before, for
 * «Annulla»; null if it has sets, is not this owner's, or the exercise is not.
 */
export const substituteExerciseVerb = defineVerb({
  name: "substituteExercise",
  input: z.object({ entryId: z.string(), exerciseId: z.string() }),
  write: async (w, { entryId, exerciseId }) => {
    const [x] = await w.db
      .select({ itemId: entries.itemId })
      .from(entries)
      .where(
        and(
          ownedBy(entries, w.owner),
          eq(entries.id, entryId),
          eq(entries.kind, "session_exercise"),
          isNull(entries.deletedAt),
        ),
      );
    if (!x) return null;
    const [sets] = await w.db
      .select({ n: count() })
      .from(trainingSets)
      .where(and(ownedBy(trainingSets, w.owner), eq(trainingSets.entryId, entryId)));
    if (sets!.n > 0) return null;
    const [ex] = await w.db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.id, exerciseId),
          eq(catalogItems.catalog, "exercise"),
          isNull(catalogItems.deletedAt),
        ),
      );
    if (!ex) return null;
    await w.change(entries, eq(entries.id, entryId), { itemId: exerciseId });
    return x.itemId;
  },
});

export function substituteExercise(
  db: Db,
  owner: Owner,
  entryId: string,
  exerciseId: string,
): Promise<string | null> {
  return call(db, owner, substituteExerciseVerb, { entryId, exerciseId });
}

/**
 * «Togli» an exercise from a session (Q-417 (a), W-129 (17)), or put it back: the exercise
 * leaves with its set — they stay stored on it, nothing is deleted — and comes back whole.
 * False when it is not his, not a session's exercise, or already so. `at`: when it left.
 */
export const dropExerciseVerb = defineVerb({
  name: "dropExercise",
  input: z.object({ entryId: z.string(), drop: z.boolean(), at: time }),
  write: async (w, { entryId, drop, at }) => {
    const rows = await w.change(
      entries,
      and(
        eq(entries.id, entryId),
        eq(entries.kind, "session_exercise"),
        drop ? isNull(entries.deletedAt) : isNotNull(entries.deletedAt),
      )!,
      { deletedAt: drop ? at : null },
    );
    return rows.length > 0;
  },
});

export function dropExercise(
  db: Db,
  owner: Owner,
  entryId: string,
  drop: boolean,
): Promise<boolean> {
  return call(db, owner, dropExerciseVerb, { entryId, drop, at: new Date() });
}
