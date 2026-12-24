/**
 * Gym, the session live (PAT-63, TR-07; Q-101 (a)): the set that comes now, a saved
 * set as the form sends it, the cube's part keys. Pure: the clock and the taps are `Gym.tsx`'s.
 */
import type { SetInput } from "@lifeos/core/training/write";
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
 * The next working set as the set just done says it (Q-429 (a), W-129 (15), (30)): its reps
 * less the reps he usually loses from one set to the next, at the load of the set before.
 * Null: no working set done yet, a set a tempo, or the plan moves to another load — then
 * the plan is all there is. Replayed on his 10 Dec export (115 set): it misses by 0,66 reps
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

/** The plan of the working set the keys are on, for its colour (Q-432 (a)); none on a
 * warm-up or a set a tempo. */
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

/** A saved set's numbers as stepped on the keys; `key`: which set they are of. */
export type Typed = { key: string; reps?: number; kg?: number; dur?: number };

/** The set with every number stepped on it, so a tap never overwrites the one before (ACT-13). */
export function typedInput(d: DoneSet, { reps, kg, dur }: Typed): SetInput {
  return asInput(d, {
    ...(reps !== undefined ? { reps: String(reps) } : {}),
    ...(kg !== undefined ? { loadKg: String(kg) } : {}),
    ...(dur !== undefined ? { durationS: String(dur) } : {}),
  });
}

/** `o` without `k`, while it still holds `v`: a later tap on it is not undone. */
export function without<T extends object>(o: T, k: keyof T, v: unknown): T {
  if (o[k] !== v) return o;
  const { [k]: _gone, ...rest } = o;
  return rest as T;
}

/** A number of the set `key` not stored: it goes, and the page's own shows. */
export const untyped =
  <T extends Typed>(key: string, k: keyof T, v: unknown) =>
  (now: T): T =>
    now.key === key ? without(now, k, v) : now;

/** The exercise's index a cube part's key names (`id:index`, `session-cube.ts`). */
export const partIndex = (key: string) => Number(key.slice(key.lastIndexOf(":") + 1));
export const partKey = (x: GymExercise, i: number) => (x.exerciseId ?? "") + ":" + i;
