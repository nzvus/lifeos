import { describe, expect, it } from "vitest";
import type { DoneSet, GymExercise } from "./Gym";
import { afterSet, restAfterLast, resumed } from "./gym-parts";

const set = (position: number, endedAt: number, warmup = false): DoneSet => ({
  position,
  reps: 10,
  loadKg: "50",
  rir: null,
  durationS: null,
  warmup,
  loadEntry: "total",
  restBeforeS: null,
  endedAt,
});
const ex = (done: DoneSet[], sets = 3) =>
  ({
    entryId: "e",
    proposed: Array.from({ length: sets }, () => ({
      reps: 10,
      loadKg: "50",
      durationS: null,
    })),
    restS: 78,
    restWords: "tua media 78 s",
    done,
  }) as unknown as GymExercise;
const s = { warmupRestS: 59, transitionS: 90 };

describe("a reload resumes the rest (session.md §8.5)", () => {
  const t0 = 1_000_000;
  it("40 s into a 78 s rest → the same rest, from the set's end", () => {
    expect(restAfterLast([ex([set(0, t0)])], s, t0 + 40_000)).toEqual({
      from: t0,
      seconds: 78,
      words: "tua media 78 s",
    });
  });
  it("after a warm-up its own rest; after the last set the change of exercise", () => {
    expect(restAfterLast([ex([set(0, t0, true)])], s, t0 + 1000)?.seconds).toBe(59);
    expect(
      restAfterLast([ex([set(0, t0 - 9e4), set(1, t0 - 5e4), set(2, t0)])], s, t0 + 1000)
        ?.seconds,
    ).toBe(90);
  });
  it("long after the rest ended → nothing to resume", () => {
    expect(restAfterLast([ex([set(0, t0)])], s, t0 + 10 * 60_000)).toBeNull();
    expect(restAfterLast([ex([])], s, t0)).toBeNull();
  });
});

describe("after a set: where to go and how long to rest (TR-12)", () => {
  const t0 = 1_000_000;
  const named = (id: string, n: number) => ({
    ...ex(Array.from({ length: n }, (_, k) => set(k, t0 + k))),
    entryId: id,
  });
  it("a warm-up stays on the exercise with its own rest", () => {
    expect(afterSet([named("a", 0), named("b", 0)], 0, true, s)).toEqual({
      next: 0,
      seconds: 59,
      words: "dopo il riscaldamento",
    });
  });
  it("a work set with sets left stays, with the exercise's rest", () => {
    expect(afterSet([named("a", 1), named("b", 0)], 0, false, s)).toEqual({
      next: 0,
      seconds: 78,
      words: "tua media 78 s",
    });
  });
  it("the last set goes to the next exercise with work left; none left is -1", () => {
    expect(afterSet([named("a", 2), named("b", 3), named("c", 0)], 0, false, s)).toEqual({
      next: 2,
      seconds: 90,
      words: "cambio esercizio · tua media",
    });
    expect(afterSet([named("a", 2), named("b", 3)], 0, false, s).next).toBe(-1);
  });
});

describe("a set begun before a reload (TR-07; gym-5)", () => {
  const two = [{ entryId: "a" }, { entryId: "b" }, { entryId: "c" }];
  const NOW = 1_800_000_000_000;
  it("goes on on its own exercise, not on the first one open", () => {
    expect(resumed({ entryId: "c", from: NOW - 30_000 }, two, NOW)).toEqual({
      at: 2,
      from: NOW - 30_000,
      setup: false,
    });
    expect(resumed({ entryId: "b", from: NOW + 3_000 }, two, NOW)).toMatchObject({
      at: 1,
      setup: true,
    });
  });
  it("none kept, its exercise gone, or left there long ago: nothing", () => {
    expect(resumed(null, two, NOW)).toBeNull();
    expect(resumed({ entryId: "x", from: NOW }, two, NOW)).toBeNull();
    expect(resumed({ entryId: "a", from: NOW - 20 * 60_000 }, two, NOW)).toBeNull();
  });
});
