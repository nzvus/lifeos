/** A set done and an exercise, for the gym's tests; its screen on a phone is `test-gym.ts`. */
import type { DoneSet, GymExercise } from "./gym-types";

export const set = (
  position: number,
  reps: number,
  kg: string,
  warmup = false,
): DoneSet => ({
  position,
  reps,
  loadKg: kg,
  rir: null,
  durationS: null,
  warmup,
  loadEntry: "total",
  restBeforeS: null,
  endedAt: null,
});
export const ex = (over: Partial<GymExercise> = {}): GymExercise => ({
  entryId: "e",
  exerciseId: "x",
  name: "Shoulder press",
  pattern: null,
  of: {},
  unilateral: false,
  dumbbells: false,
  stepKg: 2.5,
  proposed: [
    { reps: 10, loadKg: "30", durationS: null },
    { reps: 9, loadKg: "30", durationS: null },
    { reps: 8, loadKg: "30", durationS: null },
  ] as GymExercise["proposed"],
  skipped: false,
  warmups: [],
  ramps: [],
  lastSets: [],
  records: {},
  dropReps: 0,
  restS: 100,
  restWords: "tua media",
  sideS: null,
  betweenS: null,
  setupS: 5,
  done: [],
  ...over,
});
