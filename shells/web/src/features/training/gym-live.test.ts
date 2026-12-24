import { describe, expect, it } from "vitest";
import { readyStep } from "./gym-tiles";
import type { DoneSet, GymExercise } from "./Gym";
import { changed, forecastReps, nextSet, partIndex } from "./gym-live";

const set = (position: number, reps: number, kg: string, warmup = false): DoneSet => ({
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
const ex = (over: Partial<GymExercise> = {}): GymExercise => ({
  entryId: "e",
  exerciseId: "x",
  name: "Shoulder press",
  pattern: null,
  of: {},
  unilateral: false,
  dumbbells: false,
  stepKg: 2.5,
  ramps: [],
  proposed: [
    { reps: 10, loadKg: "30", durationS: null },
    { reps: 9, loadKg: "30", durationS: null },
  ] as GymExercise["proposed"],
  skipped: false,
  warmups: [{ reps: 8, loadKg: "15" }],
  lastSets: [
    { reps: 9, loadKg: "30" },
    { reps: 8, loadKg: "27.5" },
  ],
  records: { "30": 10 },
  dropReps: 1.5,
  restS: 100,
  restWords: "tua media",
  sideS: null,
  betweenS: null,
  setupS: 5,
  done: [],
  ...over,
});

describe("Palestra's row of tiles (PAT-63, TR-07)", () => {
  it("the set of now: the proposed warm-up first, then each proposed work set, then his last again", () => {
    expect(nextSet(ex())).toMatchObject({ warmup: true, n: 1, of: 1, reps: 8 });
    expect(nextSet(ex(), true)).toMatchObject({ warmup: false, n: 1, of: 2, reps: 10 });
    const one = ex({ done: [set(0, 8, "15", true), set(1, 10, "30")] });
    expect(nextSet(one)).toMatchObject({ warmup: false, n: 2, of: 2, reps: 9 });
    const over = ex({ done: [set(0, 10, "30"), set(1, 9, "30")] });
    expect(nextSet(over)).toMatchObject({ n: 3, of: 3, reps: 9, loadKg: "30" });
  });

  it("the next serie forecast from the one just done, less his usual drop (Q-429 (a), W-129 (15))", () => {
    // nothing done, or only a warm-up: the plan is all there is
    expect(forecastReps(ex())).toBeNull();
    expect(forecastReps(ex({ done: [set(0, 8, "15", true)] }))).toBeNull();
    // 8 done at 30 kg, he loses 1,5 a set: 6,5 → 7 (the plan says 9)
    expect(forecastReps(ex({ done: [set(0, 8, "30")] }))).toBe(7);
    // never under one; past the plan, from his last set still
    expect(forecastReps(ex({ done: [set(0, 2, "30")] }))).toBe(1);
    expect(forecastReps(ex({ done: [set(0, 10, "30"), set(1, 9, "30")] }))).toBe(8);
    // the plan moves to another load: no forecast
    const down = ex({
      proposed: [
        { reps: 10, loadKg: "30", durationS: null },
        { reps: 10, loadKg: "27.5", durationS: null },
      ] as GymExercise["proposed"],
      done: [set(0, 8, "30")],
    });
    expect(forecastReps(down)).toBeNull();
  });

  it("ACT-13: a saved set goes back as typed, with the one value changed", () => {
    const d = { ...set(2, 9, "40"), loadEntry: "per_dumbbell", rir: 1 };
    // only what changed goes: the page may not have read back the tap before (gym-2)
    expect(changed(d, { reps: 10 })).toEqual({ reps: "10" });
    expect(changed(d, { kg: 22.5 })).toEqual({ loadKg: "22.5", perDumbbell: true });
    expect(changed(d, { rir: null })).toEqual({ rir: "" });
    expect(partIndex("abc-def:3")).toBe(3);
  });

  it("ATT-20, W-116: «come ti senti» is a step tile, «—» until said; − from 1 unsays it", () => {
    const saved: (number | null)[] = [];
    const none = readyStep(null, (v) => saved.push(v));
    expect([none.label, none.shown, none.icon, none.about, none.less]).toEqual([
      "come ti senti",
      "—",
      "mood-smile",
      "session:readiness",
      undefined,
    ]);
    none.more!.onClick();
    const one = readyStep(1, (v) => saved.push(v));
    one.less!.onClick();
    const top = readyStep(5, (v) => saved.push(v));
    expect(top.more).toBeUndefined();
    top.typed!.onSet(9);
    expect(saved).toEqual([1, null, 5]);
  });
});
