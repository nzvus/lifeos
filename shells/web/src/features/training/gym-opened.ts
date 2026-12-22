/**
 * features/training/gym-opened.ts — the exercise on screen, proposed as the next one begun
 * (TR-20, W-221): opened before one planned earlier for the same muscle, it starts fresher, so
 * its proposal comes from another past session. The page sends only what differs. Pure.
 */
import type { CubeData } from "@lifeos/kit";
import type { GymExercise } from "./gym-types";

type Part = CubeData["parts"][number];

/** The fields of `b` that are not `a`'s. */
export function changedOf(a: GymExercise, b: GymExercise): Partial<GymExercise> {
  const keys = Object.keys(b) as (keyof GymExercise)[];
  return Object.fromEntries(
    keys
      .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
      .map((k) => [k, b[k]]),
  );
}

/** The exercises and the cube's parts with the open one's own numbers. */
export function asOpened(
  exercises: readonly GymExercise[],
  parts: readonly Part[],
  open: string | null,
): { exercises: GymExercise[]; parts: Part[] } {
  const at = exercises.findIndex((e) => e.entryId === open);
  const o = exercises[at]?.opened;
  return {
    exercises: exercises.map((e, i) => (o && i === at ? { ...e, ...o.exercise } : e)),
    parts: parts.map((p, i) => (o && i === at ? o.part : p)),
  };
}
