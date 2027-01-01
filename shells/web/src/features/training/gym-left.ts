/**
 * The time left in a session, and what it is made of (PAT-63; PAT-115, the strip's tap), pure.
 * Apart from `gym-control.ts`, which Oggi loads too for its step tiles.
 */
import { F, type LiveLeft } from "@lifeos/kit";
import { training } from "@/i18n/training";
import { workDone } from "./gym-live";

const W = training.gym;

/** What the time left reads of an exercise. */
type ToDo = {
  skipped: boolean;
  proposed: readonly { reps: number | null; durationS: number | null }[];
  done: readonly { warmup: boolean }[];
  restS: number;
};
type LeftOf<E> = [
  exercises: readonly E[],
  t: { secPerRep: number; transitionS: number },
  restOf?: (e: E) => number,
];

/**
 * The seconds left in the session (his §20, the strip «con il tempo»): each working set
 * still to do — its reps at his own seconds a rep (or its seconds) and the pausa after it —
 * and the change of exercise between the ones with work left. Warm-ups are not counted.
 */
export function secondsLeft<E extends ToDo>(...of: LeftOf<E>): number {
  const { workS, restS, changeS } = timeLeft(...of);
  return Math.round(workS + restS + changeS);
}

/** What the strip says of it: the minutes, and for its tap what they are made of (PAT-115). */
export function leftNote<E extends ToDo>(...of: LeftOf<E>) {
  const min = Math.round(secondsLeft(...of) / 60);
  return { left: W.left(F.num(min, "min")), of: timeLeft(...of) };
}

/** The same in its parts, for the strip's tap (PAT-115): the sets to do, what each thing takes. */
export function timeLeft<E extends ToDo>(
  ...[exercises, t, restOf = (e) => e.restS]: LeftOf<E>
): LiveLeft {
  const left: LiveLeft = { sets: 0, workS: 0, restS: 0, changeS: 0 };
  let open = 0;
  for (const e of exercises) {
    if (e.skipped) continue;
    const todo = e.proposed.slice(workDone(e));
    if (todo.length === 0) continue;
    open++;
    left.sets += todo.length;
    todo.forEach((s, i) => {
      if (s.durationS === null && s.reps) left.pace = t.secPerRep;
      left.workS += s.durationS ?? (s.reps ?? 0) * t.secPerRep;
      if (i < todo.length - 1) left.restS += restOf(e);
    });
  }
  return { ...left, changeS: Math.max(0, open - 1) * t.transitionS };
}
