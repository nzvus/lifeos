/**
 * E6 Training — the person's own timing, which a session's length is built
 * from (dossiers/training.md §5.3):
 *   seconds per rep    median of timed sets (the developer: 4.2 s)
 *   rest               median gap between working sets (78 s)
 *   after a warm-up    median gap after a warm-up set (57 s)
 *   transition         median gap from an exercise's last set to the next
 *                      exercise's first (86 s)
 * Each needs ≥ 5 measurements, else E6's defaults. A naive sum with these
 * was already within −8…+16 % (IQR) of the developer's logged minutes.
 */
import { median } from "../stats";

export type TimedSet = {
  reps: number | null;
  durationS: number | null;
  warmup: boolean;
  /** Epoch milliseconds, when timed. */
  startedAt: number | null;
  endedAt: number | null;
};

export type Timing = {
  secPerRep: number;
  restS: number;
  warmupRestS: number;
  transitionS: number;
};

export const DEFAULT_TIMING = {
  secPerRep: 3.5,
  restS: 90,
  warmupRestS: 60,
  transitionS: 90,
} as const;
const MIN = 5;
const MAX_GAP_S = 1200;

/** The person's timing from their sessions (each a list of exercises, each its sets in order). */
export function learnTiming(
  sessions: readonly (readonly (readonly TimedSet[])[])[],
): Timing {
  const spr: number[] = [];
  const rest: number[] = [];
  const warm: number[] = [];
  const trans: number[] = [];
  const gap = (a: TimedSet, b: TimedSet) =>
    a.endedAt !== null && b.startedAt !== null ? (b.startedAt - a.endedAt) / 1000 : null;
  for (const exercises of sessions) {
    exercises.forEach((sets, i) => {
      for (const s of sets)
        if (s.reps && s.startedAt !== null && s.endedAt !== null) {
          const sec = (s.endedAt - s.startedAt) / 1000;
          if (sec > 0 && sec < 600) spr.push(sec / s.reps);
        }
      for (let j = 1; j < sets.length; j++) {
        const g = gap(sets[j - 1]!, sets[j]!);
        if (g !== null && g >= 0 && g < MAX_GAP_S)
          (sets[j - 1]!.warmup ? warm : rest).push(g);
      }
      const next = exercises[i + 1];
      if (next?.length && sets.length) {
        const g = gap(sets.at(-1)!, next[0]!);
        if (g !== null && g >= 0 && g < MAX_GAP_S) trans.push(g);
      }
    });
  }
  const pick = (xs: number[], d: number) => (xs.length >= MIN ? median(xs) : d);
  return {
    secPerRep: pick(spr, DEFAULT_TIMING.secPerRep),
    restS: pick(rest, DEFAULT_TIMING.restS),
    warmupRestS: pick(warm, DEFAULT_TIMING.warmupRestS),
    transitionS: pick(trans, DEFAULT_TIMING.transitionS),
  };
}
