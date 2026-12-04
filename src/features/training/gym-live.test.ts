import { describe, expect, it } from "vitest";
import { readyFact } from "./gym-tiles";
import type { DoneSet, GymExercise } from "./Gym";
import { asInput, nextSet, partIndex } from "./gym-live";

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

  it("ACT-13: a saved set goes back as typed, with the one value changed", () => {
    const d = { ...set(2, 9, "40"), loadEntry: "per_dumbbell", rir: 1 };
    expect(asInput(d, { reps: "10" })).toEqual({
      reps: "10",
      loadKg: "20",
      rir: "1",
      durationS: "",
      warmup: false,
      perDumbbell: true,
    });
    expect(partIndex("abc-def:3")).toBe(3);
  });

  it("ATT-20: «come ti senti» is one tile, a choice he may leave unset", async () => {
    const saved: (number | null)[] = [];
    const f = readyFact(null, async (v) => (saved.push(v), null));
    expect([f.label, f.shown, f.choose!.options.length]).toEqual([
      "come ti senti",
      "—",
      5,
    ]);
    await f.choose!.save("2");
    await f.choose!.save("");
    expect(saved).toEqual([2, null]);
    expect(readyFact(4, async () => null).shown).toBe("4");
  });
});
