/**
 * Warm-up sets (E6; dossiers/session.md §5.1). An exercise gets a ramp when
 * its primary muscle group was not the primary group of an exercise already
 * done today — the person warms up the first exercise of a muscle group, not
 * every exercise (13/17 first exercises, 0/30 second and third, in the
 * export of 29 Oct). The loads are fixed shares of the first work load, to the nearest step, so
 * they follow it (W-210, Q-634 (a)); how many sets and their reps are the person's own when
 * enough past ramps exist, else a light set and one near the work load (Ribeiro 2020, 2021).
 * A later exercise for warmed muscles gets one approach set only when it is
 * much heavier than anything those muscles moved today. Once he did an
 * exercise four times, his own habit decides instead (TR-03, Q-103 (a),
 * 29 Nov: by replay on his 29 sessions the rule above asked a ramp on 124
 * exercises and he did 42). Pure.
 */
import { median } from "../stats";

export type RampStep = { pct: number; reps: number };
export type WarmupSet = { reps: number; loadKg: number };

/** Past ramps needed before the person's own length and reps are used. */
export const MIN_RAMPS = 5;
/** Heavier than this × the heaviest load already used on the same muscles: one approach set. */
export const APPROACH_OVER = 1.3;
const APPROACH: RampStep = { pct: 5 / 6, reps: 3 };
/** The most warm-up sets he grows a ramp to, one at a time (Q-112 (a); 3 sets on 32 of his 47). */
export const MAX_RAMP = 3;

/**
 * The ramp of `n` sets (TR-03, Q-112 (a), Q-634 (a)): one alone is the approach set (five
 * sixths × 3); more go evenly from a half × 8 up to it — 2: 1/2, 5/6 · 3: 1/2, 2/3, 5/6 — the
 * reps falling as the load rises (8 · 5 · 3). The shares are fixed: no study sets them, they are
 * his ramp before it drifted (30 · 40 · 50 before 60 kg). Kept exact, never rounded (R-291 (b)).
 */
export function defaultRamp(n: number): RampStep[] {
  if (n <= 0) return [];
  if (n === 1) return [APPROACH];
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    return {
      pct: 1 / 2 + t / 3,
      reps: Math.max(3, Math.floor(8 - 5 * t)),
    };
  });
}

/** With too few past ramps: a light set, then one near the work load. */
export const DEFAULT_RAMP: readonly RampStep[] = defaultRamp(2);

type PastSet = { warmup: boolean; loadKg: string | number | null; reps: number | null };

/**
 * The person's ramp from past exercise-sessions: the most common number of
 * warm-up sets and the median reps of each, on the fixed shares of that length. The loads are
 * never learnt: most past ones are the app's own proposal, so a rounded load would teach itself
 * and the ramp stay still (Q-634 (a)). Null with fewer than MIN_RAMPS ramps of that length.
 */
export function learnRamp(
  sessions: readonly (readonly PastSet[])[],
  /** Only his ramps of this many sets (a ramp grown by hand, Q-112 (a)); none: his usual length. */
  length?: number,
): RampStep[] | null {
  const ramps: number[][] = [];
  for (const sets of sessions) {
    const worked = sets.some((s) => !s.warmup && Number(s.loadKg) > 0);
    const warm = sets.filter((s) => s.warmup && Number(s.loadKg) > 0);
    if (!worked || warm.length === 0) continue;
    ramps.push(warm.map((s) => s.reps ?? 0));
  }
  const byLength = new Map<number, typeof ramps>();
  for (const r of ramps) byLength.set(r.length, [...(byLength.get(r.length) ?? []), r]);
  const best =
    length === undefined
      ? [...byLength.values()].sort((a, b) => b.length - a.length)[0]
      : byLength.get(length);
  if (!best || best.length < MIN_RAMPS) return null;
  return defaultRamp(best[0]!.length).map((s, k) => ({
    pct: s.pct,
    reps: Math.max(1, Math.round(median(best.map((r) => r[k]!)))),
  }));
}

/** Past times of an exercise before his own habit decides its ramp. */
export const HABIT_TIMES = 4;

/**
 * Does he warm this exercise up? From the warm-up sets of each past time, oldest first: true
 * when he did one in at least half of the last four, false when in fewer; null with fewer
 * than four past times (the generated rule decides).
 */
export function rampHabit(pastWarmups: readonly number[]): boolean | null {
  if (pastWarmups.length < HABIT_TIMES) return null;
  const warmed = pastWarmups.slice(-HABIT_TIMES).filter((n) => n > 0).length;
  return warmed * 2 >= HABIT_TIMES;
}

/** Does this exercise open a muscle group today? Its primary group against those done before it. */
export function opensGroup(
  primary: string | null,
  earlierPrimaries: ReadonlySet<string>,
): boolean {
  return primary !== null && !earlierPrimaries.has(primary);
}

/**
 * The ramps he can grow to by hand, one set at a time (Q-112 (a), his 29 Nov: «l'aggiunta del
 * riscaldamento deve essere graduale»): index n = the ramp of n sets, 0…`MAX_RAMP` — with his own
 * reps when he has `MIN_RAMPS` of that length, else the default's. A length whose loads would
 * collide (a light work load) holds fewer sets than its index.
 */
export function rampsByLength(
  workKg: number | null,
  step: number,
  sessions: readonly (readonly PastSet[])[],
  loads?: Loads,
): WarmupSet[][] {
  return Array.from({ length: MAX_RAMP + 1 }, (_, n) =>
    workKg === null || !(workKg >= 2 * step)
      ? []
      : rampSets(workKg, step, learnRamp(sessions, n) ?? defaultRamp(n), loads),
  );
}

/**
 * The warm-up sets before the first work set, lightest first. `heaviestToday`
 * is the heaviest load already used today on any of the exercise's muscle
 * groups (null when none): it decides the approach set of a later exercise.
 * `habit` (`rampHabit`): true gives the ramp wherever the exercise comes, false gives nothing.
 */
export function warmupSets(p: {
  workKg: number | null;
  step: number;
  ramp: readonly RampStep[];
  opens: boolean;
  heaviestToday: number | null;
  habit?: boolean | null;
  /** The loads he has, in the work load's unit (a dumbbell's rack, as pairs: W-222). */
  loads?: Loads;
}): WarmupSet[] {
  const { workKg, step } = p;
  if (workKg === null || !(workKg >= 2 * step) || p.habit === false) return [];
  const steps =
    p.habit || p.opens
      ? p.ramp
      : p.heaviestToday !== null && workKg > APPROACH_OVER * p.heaviestToday
        ? [APPROACH]
        : [];
  return rampSets(workKg, step, steps, p.loads);
}

/** The loads he has, lightest first (his rack as pairs, `rackFor`); null: any multiple of the step. */
export type Loads = readonly number[] | null | undefined;

/**
 * A ramp's steps as sets on a work load, lightest first: the nearest load he has (`loads`, his
 * rack: never a dumbbell he does not own, W-222), else the nearest step; a tie goes down (Q-634 (a)).
 */
export function rampSets(
  workKg: number,
  step: number,
  steps: readonly RampStep[],
  loads?: Loads,
): WarmupSet[] {
  const out: WarmupSet[] = [];
  for (const s of steps) {
    const want = workKg * s.pct;
    const under = Math.floor(want / step) * step;
    // The heavier only when nearer by more than float noise, so a tie goes down.
    const loadKg = (loads?.length ? loads : [under, under + step]).reduce((a, b) =>
      b - want < want - a - 1e-6 ? b : a,
    );
    // Never empty, never the work load itself, never twice the same load.
    if (loadKg <= 0 || loadKg >= workKg || out.some((o) => o.loadKg === loadKg)) continue;
    out.push({ reps: s.reps, loadKg: Math.round(loadKg * 100) / 100 });
  }
  return out;
}
