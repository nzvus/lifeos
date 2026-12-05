/**
 * core/training/plan.ts — the sets gym mode proposes for an exercise (V-05):
 * E6's double progression (`nextTarget`) on the guide of its movement
 * pattern, from its last two sessions. With no known pattern ("other"), the
 * last session's working sets as they were; with no history either, 3 × 10.
 * Dumbbells step by the rack's next pair (E6 `dumbbellStep`).
 * Pure: the proposal only fills the steppers; what is lifted is typed.
 */
import { GUIDES, nextTarget, type Guide, type LastSet } from "../engines/training";

export type ProposedSet = {
  reps: number | null;
  loadKg: string | null;
  durationS: number | null;
};

/** The serie he set for today (Q-379 (a)): the proposed ones cut from the end, or the last one
 * repeated; never fewer than those done, never none. null: the proposed ones. Pure. */
export function sizeSets<T>(proposed: readonly T[], n: number | null, done = 0): T[] {
  if (n === null || !Number.isInteger(n)) return [...proposed];
  const to = Math.max(n, done, 1);
  const last = proposed.at(-1);
  if (to <= proposed.length) return proposed.slice(0, to);
  if (last === undefined) return [...proposed];
  return [
    ...proposed,
    ...Array.from({ length: to - proposed.length }, () => ({ ...last })),
  ];
}

export function guideOf(pattern: string | null | undefined): Guide | null {
  return pattern && pattern in GUIDES ? GUIDES[pattern as keyof typeof GUIDES] : null;
}

/**
 * TR-31 (Q-103 (a), 29 Nov): when the load stays, the sets are his last time's, each with
 * its own load and reps — the better of his last two times where that set had the same load
 * (one bad day never lowers the plan) — and, with `plus`, one more rep on the weakest set
 * (the first of the lowest) while it is under the top of the range. Null when a set of the
 * last time has no reps (a timed one): the caller keeps the old spread.
 */
export function asLastTime(
  last: readonly LastSet[],
  before: readonly LastSet[] | undefined,
  top: number,
  plus: boolean,
): ProposedSet[] | null {
  const work = last.filter((s) => !s.warmup);
  if (work.length === 0 || work.some((s) => s.reps === null)) return null;
  const prior = (before ?? []).filter((s) => !s.warmup);
  const kg = (s: LastSet) => (s.loadKg === null ? null : Number(s.loadKg));
  const sets = work.map((s, i) => {
    const b = prior[i];
    const reps =
      b && b.reps !== null && kg(b) === kg(s) ? Math.max(s.reps!, b.reps) : s.reps!;
    return { reps, loadKg: s.loadKg, durationS: null };
  });
  if (plus) {
    const least = Math.min(...sets.map((s) => s.reps));
    const weakest = sets.find((s) => s.reps === least)!;
    if (weakest.reps < top) weakest.reps += 1;
  }
  return sets;
}

export function proposeSets(
  pattern: string | null | undefined,
  last: readonly LastSet[] | undefined,
  before?: readonly LastSet[],
  /** One tap of load on the total (TR-02; `stepFor` from the exercise). */
  step?: (kg: number) => number,
): { sets: ProposedSet[]; reason: string } {
  const guide = guideOf(pattern);
  const work = (last ?? []).filter((s) => !s.warmup);
  if (!guide) {
    if (work.length === 0)
      return {
        sets: Array.from({ length: 3 }, () => ({
          reps: 10,
          loadKg: null,
          durationS: null,
        })),
        reason: "start",
      };
    return {
      sets: work.map((s) => ({ reps: s.reps, loadKg: s.loadKg, durationS: s.durationS })),
      reason: "hold",
    };
  }
  const t = step
    ? nextTarget(guide, last, before, step)
    : nextTarget(guide, last, before);
  if ("reps" in t) {
    const reps = t.reps[0];
    const loadKg =
      "loadKg" in t ? t.loadKg : (work.find((s) => s.loadKg !== null)?.loadKg ?? null);
    return {
      sets: Array.from({ length: t.sets }, () => ({ reps, loadKg, durationS: null })),
      reason: t.reason,
    };
  }
  const seconds = t.minutes ? t.minutes * 60 : (t.seconds ?? null);
  return {
    sets: Array.from({ length: t.sets }, () => ({
      reps: null,
      loadKg: null,
      durationS: seconds,
    })),
    reason: t.reason,
  };
}
