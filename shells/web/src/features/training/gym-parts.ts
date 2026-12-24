/**
 * Gym's small parts (PAT-63), pure: the set kept on the phone across a reload, the rest
 * rebuilt from the last saved set, where to go after a set (TR-12).
 */
import type { DoneSet, GymExercise } from "./Gym";

/** The working sets done: warm-ups do not count towards the proposed ones. */
export const workDone = (x: { done: readonly { warmup: boolean }[] }) =>
  x.done.filter((d) => !d.warmup).length;

type Begun = { entryId: string; from: number };
const KEY = (sessionId: string) => "lifeos:gym:" + sessionId;

/** The set in progress, kept on the phone (null clears it); never needed to train. */
export function rememberSet(sessionId: string, begun: Begun | null): void {
  try {
    if (begun) localStorage.setItem(KEY(sessionId), JSON.stringify(begun));
    else localStorage.removeItem(KEY(sessionId));
  } catch {
    // Private mode or blocked storage: a reload just starts idle.
  }
}

export function recallSet(sessionId: string): Begun | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(sessionId)) ?? "null") as Begun | null;
    return v && typeof v.entryId === "string" && typeof v.from === "number" ? v : null;
  } catch {
    return null;
  }
}

/** A set begun longer ago than this was left there, not still running. */
const RESUME_SET_MS = 20 * 60_000;

/** The set begun before a reload, on its own exercise (TR-07): in its setup, or running. */
export function resumed(
  begun: Begun | null,
  exercises: readonly { entryId: string }[],
  now = Date.now(),
): { at: number; from: number; setup: boolean } | null {
  const at = begun ? exercises.findIndex((e) => e.entryId === begun.entryId) : -1;
  if (!begun || at === -1 || now - begun.from >= RESUME_SET_MS) return null;
  return { at, from: begun.from, setup: begun.from > now };
}

/** Overtime a resumed rest may still show: past this, the page opens idle. */
const RESUME_OVER_S = 120;

/**
 * The rest after the last saved set, rebuilt from its end (session.md §5.6):
 * a warm-up's rest, the change of exercise after the last planned set, else
 * the exercise's own rest. Null when it ended too long ago.
 */
export function restAfterLast(
  exercises: GymExercise[],
  s: { warmupRestS: number; transitionS: number },
  now = Date.now(),
): { from: number; seconds: number; words: string } | null {
  let last: { e: GymExercise; d: DoneSet } | null = null;
  for (const e of exercises)
    for (const d of e.done)
      if (d.endedAt !== null && (!last || d.endedAt > last.d.endedAt!)) last = { e, d };
  if (!last) return null;
  const { e, d } = last;
  const finished = !d.warmup && workDone(e) >= e.proposed.length;
  const rest = d.warmup
    ? { seconds: s.warmupRestS, words: "dopo il riscaldamento" }
    : finished
      ? { seconds: s.transitionS, words: "cambio esercizio · tua media" }
      : { seconds: e.restS, words: e.restWords };
  return now - d.endedAt! < (rest.seconds + RESUME_OVER_S) * 1000
    ? { from: d.endedAt!, ...rest }
    : null;
}

/**
 * After a set of `exercises[at]`: where to go and how long to rest. A warm-up
 * stays on the exercise; a work set too while sets are left; else the next
 * exercise with work left (none: -1) after the change of exercise.
 */
export function afterSet(
  exercises: readonly GymExercise[],
  at: number,
  warmup: boolean,
  times: { warmupRestS: number; transitionS: number },
): { next: number; seconds: number; words: string } {
  const x = exercises[at]!;
  if (warmup)
    return { next: at, seconds: times.warmupRestS, words: "dopo il riscaldamento" };
  if (workDone(x) + 1 < x.proposed.length)
    return { next: at, seconds: x.restS, words: x.restWords };
  const next = exercises.findIndex(
    (e, i) => i > at && !e.skipped && workDone(e) < Math.max(1, e.proposed.length),
  );
  return { next, seconds: times.transitionS, words: "cambio esercizio · tua media" };
}
