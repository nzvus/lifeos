/**
 * Palestra, the sessione live (PAT-63, TR-07; Q-101 (a)): the set that comes now, a saved
 * set as the form sends it, the cube's part keys. Pure: the clock and the taps are `Gym.tsx`'s.
 */
import type { SetInput } from "@/core/training/write";
import type { DoneSet, GymExercise } from "./Gym";

export type NextSet = {
  warmup: boolean;
  /** Its place among its kind (1 = first) and how many are planned. */
  n: number;
  of: number;
  reps: number | null;
  loadKg: string | null;
  durationS: number | null;
};

/**
 * The set that comes now on an exercise: a proposed warm-up while no work set is done (unless
 * the ramp was skipped), else the next proposed work set — past the proposal, his last one again.
 */
export function nextSet(x: GymExercise, skipWarm = false): NextSet {
  const work = x.done.filter((d) => !d.warmup);
  const warm = x.done.filter((d) => d.warmup);
  const w = x.warmups[warm.length];
  if (work.length === 0 && !skipWarm && w)
    return {
      warmup: true,
      n: warm.length + 1,
      of: x.warmups.length,
      reps: w.reps,
      loadKg: w.loadKg,
      durationS: null,
    };
  const p = x.proposed[work.length] ?? work.at(-1) ?? x.proposed[0] ?? null;
  return {
    warmup: false,
    n: work.length + 1,
    of: Math.max(x.proposed.length, work.length + 1),
    reps: p?.reps ?? null,
    loadKg: p?.loadKg ?? null,
    durationS: p?.durationS ?? null,
  };
}

/**
 * The next working serie as the serie just done says it (Q-429 (a), W-129 (15), (30)): its reps
 * less the reps he usually loses from one serie to the next, at the load of the serie before.
 * Null: no working serie done yet, a serie a tempo, or the plan moves to another load — then
 * the plan is all there is. Replayed on his 10 Dec export (115 serie): it misses by 0,66 reps
 * against the plan's 1,03.
 */
export function forecastReps(x: GymExercise): number | null {
  const work = x.done.filter((d) => !d.warmup);
  const before = work.at(-1);
  const plan = x.proposed[work.length];
  if (!before || before.reps === null) return null;
  if (plan && loadKey(plan.loadKg) !== loadKey(before.loadKg)) return null;
  return Math.max(1, Math.round(before.reps - x.dropReps));
}

/** The plan of the working serie the keys are on, for its colour (Q-432 (a)); none on a
 * warm-up or a serie a tempo. */
export const planAim = (next: NextSet | null) =>
  next && !next.warmup && next.reps !== null
    ? { reps: next.reps, load: next.loadKg }
    : null;

/** The load as a record's key: «30», «62.5». */
export const loadKey = (kg: string | null) => String(Number(kg ?? 0));

/** A saved set as the form sends it, with what changed (ACT-13): the load as he types it. */
export function asInput(
  d: DoneSet,
  change: Partial<Pick<SetInput, "reps" | "loadKg" | "rir" | "durationS">> = {},
): SetInput {
  const perDumbbell = d.loadEntry === "per_dumbbell";
  return {
    reps: d.reps === null ? "" : String(d.reps),
    loadKg: d.loadKg === null ? "" : String(Number(d.loadKg) / (perDumbbell ? 2 : 1)),
    rir: d.rir == null ? "" : String(d.rir),
    durationS: d.durationS === null ? "" : String(d.durationS),
    warmup: d.warmup,
    perDumbbell,
    ...change,
  };
}

/** The exercise's index a cube part's key names (`id:index`, `session-cube.ts`). */
export const partIndex = (key: string) => Number(key.slice(key.lastIndexOf(":") + 1));
export const partKey = (x: GymExercise, i: number) => (x.exerciseId ?? "") + ":" + i;
