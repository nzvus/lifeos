/**
 * core/training/session.ts — a session's writes as verbs through the door (PAT-24; the path's
 * step 4, task 5b): started, an exercise added, today's sets and readiness, finished, reopened,
 * its exercises reordered, changed, taken out and put back. Each keeps the rules it had in
 * `write.ts` (V-05, TR-07, Q-417 (a)) and writes through the Writer; the times it stamps are in
 * its input, so a command replays the same rows (ADR-0070).
 */
import {
  and,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lte,
  or,
  sql,
} from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, entries, entryValues, trainingSets } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { time } from "../entries/inputs";
import { keepRepeat } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { anySet, holdSession, minutes } from "./sets";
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
  status: "planned" | "skipped" = "planned",
  /** Its id, when its screen made one (ADR-0070). */
  made: string | null = null,
) {
  const [x] = await w.add(entries, [
    {
      ...(made ? { id: made } : {}),
      kind: "session_exercise",
      day,
      status,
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

/** A session's live exercises (`entries` of this parent). */
const childrenOf = (sessionId: string) =>
  and(eq(entries.parentId, sessionId), isNull(entries.deletedAt))!;

// An exercise's place in its session; the outer row named by hand (a column in a subquery prints unqualified).
const itsPlace = sql`(select ${entryValues.num} from ${entryValues} where ${entryValues.entryId} = "entries"."id" and ${entryValues.field} = 'position')`;

/** Two taps this close on the same routine are one: no session is trained in between. */
const ONE_TAP_MS = 15_000;

/** The session the first of two taps began, of the same exercises; the second waits for it here. */
async function justBegun(
  w: Writer,
  p: { day: string; routineId: string | null; exerciseIds: string[] },
  at: Date,
) {
  await w.db.execute(sql`select pg_advisory_xact_lock(hashtext(${w.owner.id}))`);
  const had = await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        ownedBy(entries, w.owner),
        eq(entries.kind, "session"),
        eq(entries.day, p.day),
        eq(entries.status, "planned"),
        isNull(entries.deletedAt),
        p.routineId ? eq(entries.itemId, p.routineId) : isNull(entries.itemId),
        gt(entries.startAt, new Date(at.getTime() - ONE_TAP_MS)),
        lte(entries.startAt, new Date(at.getTime() + ONE_TAP_MS)),
        // begun by a tap, not planned for this minute
        gt(entries.createdAt, new Date(at.getTime() - ONE_TAP_MS)),
      ),
    );
  for (const { id } of had) {
    const parts = await w.db
      .select({ itemId: entries.itemId })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), eq(entries.parentId, id)));
    const [mine, theirs] = [p.exerciseIds, parts.map((x) => x.itemId)].map((x) =>
      [...x].sort().join(),
    );
    if (mine === theirs) return id;
  }
  return null;
}

/** Starts a session on `day` at `startAt` with these exercises in order; its id. One
 *  planned on a day to come may have no time (`startAt` null; Q-440 (a), MOD-15). `done`: put on a
 *  day gone, its serie not said: as «Finisci» leaves one with none (`finishSession`), so no exercise
 *  of it is a «last time», and nothing is judged on it (W-219). */
export const startSessionVerb = defineVerb({
  name: "startSession",
  input: z.object({
    day: isoDay,
    startAt: time.nullable(),
    routineId: z.string().nullable(),
    exerciseIds: z.array(z.string()),
    /** Begun by a tap at this moment: one tap tried again begins none (`ONE_TAP_MS`). */
    tappedAt: time.optional(),
    done: z.boolean().optional(),
  }),
  write: async (w, p, given) => {
    const same = p.tappedAt && (await justBegun(w, p, p.tappedAt));
    if (same) return same;
    const [s] = await w.add(entries, [
      {
        ...(given ? { id: given } : {}),
        kind: "session",
        day: p.day,
        status: p.done ? "done" : "planned",
        startAt: p.startAt,
        itemId: p.routineId,
        source: "typed",
      },
    ]);
    for (const [position, exerciseId] of p.exerciseIds.entries())
      await addChild(
        w,
        s!.id,
        p.day,
        exerciseId,
        position,
        p.done ? "skipped" : "planned",
      );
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
    tappedAt?: Date;
    done?: boolean;
  },
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string> {
  return call(db, owner, startSessionVerb, p, into, id);
}

/**
 * A session of one esercizio and no scheda is of that esercizio (`plans/repeat-thing.ts`): planned by
 * hand over its repeat, it stays that one's when the esercizio is changed, taken out or joined.
 */
async function keepOne(w: Writer, sessionId: string | null) {
  if (!sessionId) return;
  const s = await liveEntry(w.db, w.owner, sessionId, "session");
  if (s?.status === "planned" && !s.itemId) await keepRepeat(w, sessionId);
}

/** Adds an exercise at the end of a live session, with the id it is given (ADR-0070); its entry id, or null. */
export const addExerciseVerb = defineVerb({
  name: "addExercise",
  input: z.object({ sessionId: z.string(), exerciseId: z.string() }),
  write: async (w, { sessionId, exerciseId }, given) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s) return null;
    // after the last one, one taken off too: it comes back to its own place (`dropExercise`)
    const [there] = await w.db
      .select({
        n: sql<number>`(count(*) filter (where ${entries.deletedAt} is null))::int`,
        next: sql<number>`greatest(count(*), max(${itsPlace}) + 1)::int`,
      })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), eq(entries.parentId, sessionId)));
    if (there!.n === 1) await keepOne(w, sessionId);
    return addChild(w, sessionId, s.day, exerciseId, there!.next, "planned", given);
  },
});

export function addExercise(
  db: Db,
  owner: Owner,
  sessionId: string,
  exerciseId: string,
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string | null> {
  return call(db, owner, addExerciseVerb, { sessionId, exerciseId }, undefined, id);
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

// An exercise with a set; the outer row named by hand (a column in a subquery prints unqualified).
const hasSets = sql`exists (select 1 from ${trainingSets} where ${trainingSets.entryId} = "entries"."id")`;

/** The end a reopened session had (ISO text), its own again when no set is added (`finishSession`). */
const FINISHED_AT = "finishedAt";
const valueOf = (sessionId: string, field: string) =>
  and(eq(entryValues.entryId, sessionId), eq(entryValues.field, field))!;

/** What an earlier «Finisci» left on a held session: its own end kept aside, whether it has minutes. */
async function leftByEnd(w: Writer, sessionId: string) {
  const kept = await w.db
    .select({ field: entryValues.field, text: entryValues.text })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, w.owner),
        eq(entryValues.entryId, sessionId),
        inArray(entryValues.field, [FINISHED_AT, "durationMin"]),
      ),
    );
  return {
    finishedAt: kept.find((v) => v.field === FINISHED_AT)?.text ?? null,
    minutes: kept.some((v) => v.field === "durationMin"),
  };
}

/** The end the session already had, if no set was done after it; null: none, or it went on. */
async function endItHad(
  w: Writer,
  s: { id: string; status: string; endAt: Date | null },
  left: Awaited<ReturnType<typeof leftByEnd>>,
): Promise<Date | null> {
  // its minutes say it was finished, also when the day's tick made it planned again
  const finished = s.status === "done" || left.minutes;
  const had = left.finishedAt ? new Date(left.finishedAt) : finished ? s.endAt : null;
  if (!had) return null;
  return (await anySet(w, s.id, had)) ? null : had;
}

/**
 * Ends a live session at `endAt`: it and its exercises are done, with its minutes. One finished
 * before keeps the end it had, unless a set was done after it: a second «Finisci» is no training.
 * `endAt` null: said done on a day gone, when it ended is not known, and no end nor length is written.
 */
export const finishSessionVerb = defineVerb({
  name: "finishSession",
  input: z.object({ sessionId: z.string(), endAt: time.nullable() }),
  write: async (w, { sessionId, endAt }) => {
    const [s] = await holdSession(w, sessionId);
    if (!s) return false;
    const left = await leftByEnd(w, sessionId);
    const had = await endItHad(w, s, left);
    const end = had && (!endAt || had < endAt) ? had : endAt;
    const start = end && s.startAt && s.startAt < end ? s.startAt : null;
    // One write a table, sent together (W-183 (2)): the session is held, so the sets are all there,
    // and no other command can put a number on it (its foreign key waits for the session's row).
    const own = eq(entries.id, sessionId);
    await w.changeLater(entries, or(own, childrenOf(sessionId))!, {
      // An exercise with no set was not done: skipped, so «last time» never points at it.
      status: sql`case when ${own} or ${hasSets} then 'done' else 'skipped' end` as never,
      ...(start && {
        endAt:
          sql`case when ${own} then ${sql.param(end, entries.endAt)}::timestamptz else ${entries.endAt} end` as never,
      }),
    });
    if (left.finishedAt !== null)
      await w.dropLater(entryValues, valueOf(sessionId, FINISHED_AT));
    if (start && end) {
      const [field, num] = ["durationMin", minutes(start, end)];
      if (left.minutes)
        await w.changeLater(entryValues, valueOf(sessionId, field), { num });
      else await w.addLater(entryValues, [{ entryId: sessionId, field, num }]);
    }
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

/** «Riprendi»: a finished session is in progress again — no end, no minutes, its exercises open;
 *  the end it had is kept aside, for a «Finisci» with no new set. */
export const reopenSessionVerb = defineVerb({
  name: "reopenSession",
  input: z.object({ sessionId: z.string() }),
  write: async (w, { sessionId }) => {
    const s = await liveEntry(w.db, w.owner, sessionId, "session");
    if (!s || s.status !== "done") return false;
    const [{ endAt } = { endAt: null }] = await w.db
      .select({ endAt: entries.endAt })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), eq(entries.id, sessionId)));
    if (endAt) {
      const text = endAt.toISOString();
      await w.put(
        entryValues,
        { entryId: sessionId, field: FINISHED_AT, text },
        { text },
      );
    }
    await w.change(entries, eq(entries.id, sessionId), {
      status: "planned",
      endAt: null,
    });
    await w.change(entries, childrenOf(sessionId), { status: "planned" });
    await w.drop(entryValues, valueOf(sessionId, "durationMin"));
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
    if (entryIds.length !== live.size || new Set(entryIds).size !== live.size)
      return false; // one missing, or one named twice
    if (!entryIds.every((id) => live.has(id))) return false;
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
    // a set being saved is counted, or finds the other exercise and is refused
    await holdSession(w, entryId, "exercise");
    const [x] = await w.db
      .select({ itemId: entries.itemId, parentId: entries.parentId })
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
    await keepOne(w, x.parentId);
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
    if (drop) {
      const [x] = await w.db
        .select({ parentId: entries.parentId })
        .from(entries)
        .where(
          and(
            ownedBy(entries, w.owner),
            eq(entries.id, entryId),
            isNull(entries.deletedAt),
          ),
        );
      await keepOne(w, x?.parentId ?? null);
    }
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
