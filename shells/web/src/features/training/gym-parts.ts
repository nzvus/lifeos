/**
 * Gym's small parts (PAT-63), pure: the set kept on the phone across a reload, the rest
 * rebuilt from the last saved set, where to go after a set (TR-12).
 */
import type { DoneSet, GymExercise } from "./Gym";
import { toDo, type Place, type Typed } from "./gym-live";

/** The working sets done: warm-ups do not count towards the proposed ones. */
export const workDone = (x: { done: readonly { warmup: boolean }[] }) =>
  x.done.filter((d) => !d.warmup).length;

/** One side at a time (TR-13), sx done: when it began and ended, and what it reached. */
export type FirstSide = { from: number; end: number; count: number | null };
/** The set in progress: `key`, which one (`setKey`); `from`: when its clock began, dx's once a
 * pair's `first` side is done. */
type Begun = { entryId: string; from: number; key?: string; first?: FirstSide };
/** A set tapped done whose save has not landed: its clock, when it ended, its numbers, and the id
 * it is saved by, however often it is sent (ADR-0070). */
export type Sent = Begun & {
  id: string;
  end: number;
  warmup: boolean;
  rir: number | null;
  typed: Typed;
};
/** What he typed for a set not done yet, and the ramps' lengths he chose (Q-112 (a)). */
type Draft = { typed?: Typed | undefined; warm?: Record<string, number> };
type Kept = Partial<Begun> & Draft & { sent?: Sent[] };
const KEY = (sessionId: string) => "lifeos:gym:" + sessionId;

/** What the phone keeps of a session until it is done, one record; never needed to train. */
function kept(sessionId: string): Kept {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY(sessionId)) ?? "null");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function keep(sessionId: string, v: Kept): void {
  try {
    const text = JSON.stringify(v);
    if (text === "{}") localStorage.removeItem(KEY(sessionId));
    else localStorage.setItem(KEY(sessionId), text);
  } catch {
    // Private mode or blocked storage: a reload just starts idle.
  }
}

/** The set in progress, kept on the phone (null clears it). */
export function rememberSet(sessionId: string, begun: Begun | null): void {
  const { typed, warm, sent } = kept(sessionId);
  const rest = { ...(typed && { typed }), ...(warm && { warm }), ...(sent && { sent }) };
  keep(sessionId, { ...begun, ...rest });
}

export function recallSet(sessionId: string): Begun | null {
  const { typed: _typed, warm: _warm, sent: _sent, ...v } = kept(sessionId);
  return typeof v.entryId === "string" && typeof v.from === "number"
    ? (v as Begun)
    : null;
}

/** The clock that runs starts at `from` now: its setup was stepped. */
export function moveSet(sessionId: string, from: number): void {
  const b = recallSet(sessionId);
  if (b) rememberSet(sessionId, { ...b, from });
}

/** Numbers typed for a set not done yet, or a ramp's length; undefined: that one goes. */
export const rememberDraft = (sessionId: string, d: Draft) =>
  keep(sessionId, { ...kept(sessionId), ...d });

export function recallDraft(sessionId: string): Draft {
  const { typed, warm } = kept(sessionId);
  return {
    ...(typeof typed?.key === "string" && { typed }),
    ...(warm && typeof warm === "object" && { warm }),
  };
}

/** The sets sent and not known saved, in the order they were done. */
export function recallSent(sessionId: string): Sent[] {
  const { sent } = kept(sessionId);
  return Array.isArray(sent) ? sent : [];
}
/** A set sent, or its numbers changed before it is sent again. */
export function rememberSent(sessionId: string, s: Sent): void {
  const sent = [...recallSent(sessionId).filter((o) => o.id !== s.id), s];
  sent.sort((a, b) => a.end - b.end);
  keep(sessionId, { ...kept(sessionId), sent });
}
/** The set of `id` is saved, or thrown away. */
export function forgetSent(sessionId: string, id: string): void {
  const { sent: _sent, ...rest } = kept(sessionId);
  const sent = recallSent(sessionId).filter((o) => o.id !== id);
  keep(sessionId, { ...rest, ...(sent.length > 0 && { sent }) });
}
/** Has the page read `s` back? By its own start or end: another device's set has others. */
export const isRead = (
  s: Sent,
  exercises: readonly Pick<GymExercise, "entryId" | "done">[],
): boolean =>
  exercises.some(
    (e) =>
      e.entryId === s.entryId &&
      e.done.some(
        (d) => d.startedAt === (s.first?.from ?? s.from) || d.endedAt === s.end,
      ),
  );

/** The session is over, or deleted: nothing of it stays on the phone. */
export const forgetGym = (sessionId: string) => keep(sessionId, {});

/** A set begun longer ago than this was left there, not still running. */
const RESUME_SET_MS = 20 * 60_000;

/** The set begun before a reload, on its own exercise (TR-07): in its setup, or running, a
 * pair's first side kept (TR-13). Done meanwhile on another device: nothing. */
export function resumed(
  begun: Begun | null,
  exercises: readonly Place[],
  now = Date.now(),
): { at: number; from: number; setup: boolean; first?: FirstSide } | null {
  const at = begun ? exercises.findIndex((e) => e.entryId === begun.entryId) : -1;
  if (!begun || at === -1 || (begun.key && !toDo(begun.key, exercises))) return null;
  const { first, from } = begun;
  if (now - from >= RESUME_SET_MS) return null;
  return { at, from, setup: from > now, ...(first && { first }) };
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
