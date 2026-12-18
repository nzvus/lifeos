import { describe, expect, it } from "vitest";
import {
  DEFAULT_RAMP,
  defaultRamp,
  learnRamp,
  opensGroup,
  rampHabit,
  rampSets,
  rampsByLength,
  warmupSets,
} from "./warmups";

// Ramps as logged in the export of 29 Oct (warm-up loads before a first work set).
const ramp = (work: number, warm: [number, number][]) => [
  ...warm.map(([reps, kg]) => ({ warmup: true, reps, loadKg: String(kg) })),
  { warmup: false, reps: 10, loadKg: String(work) },
];

describe("warm-ups (session.md §5.1)", () => {
  const his = [
    ramp(60, [
      [8, 30],
      [5, 40],
      [3, 50],
    ]),
    ramp(30, [
      [8, 15],
      [5, 20],
      [3, 25],
    ]),
    ramp(40, [
      [8, 20],
      [5, 30],
      [3, 35],
    ]),
    ramp(60, [
      [8, 30],
      [5, 45],
      [3, 55],
    ]),
    ramp(30, [
      [8, 15],
      [5, 20],
      [3, 24],
    ]),
    ramp(40, [
      [8, 20],
      [5, 24],
      [3, 32],
    ]),
  ];

  it("learns the person's ramp: the usual number of sets, median % and reps", () => {
    const r = learnRamp(his)!;
    expect(r.map((x) => x.reps)).toEqual([8, 5, 3]);
    expect(r.map((x) => x.pct)).toEqual([0.5, 2 / 3, 5 / 6]);
    expect(learnRamp(his.slice(0, 4))).toBeNull();
  });

  // R-291 (b), TR-03, replay of 4 Dec: the median % was rounded to 0,83, so 0,83 × 60 = 49,8
  // rounded down to 45 — his chest press ramp 30 · 40 · 50 came out 30 · 40 · 45 on every Push
  // since 3 Nov, and the shoulder press's 15 · 20 · 25 before 30 kg lost its third set (24,9 → 20,
  // a repeat). Kept exact: 6 of his ramps more as he does them, 1 less (10 of 28, was 4).
  it("his own ramp gives back his own loads: 30 · 40 · 50 before 60, 15 · 20 · 25 before 30", () => {
    const five = (work: number, kg: [number, number, number]) =>
      Array.from({ length: 5 }, () =>
        ramp(work, [
          [8, kg[0]],
          [5, kg[1]],
          [3, kg[2]],
        ]),
      );
    const chest = learnRamp(five(60, [30, 40, 50]))!;
    const at = (workKg: number, r: typeof chest) =>
      warmupSets({ workKg, step: 5, ramp: r, opens: true, heaviestToday: null }).map(
        (w) => w.loadKg,
      );
    expect(at(60, chest)).toEqual([30, 40, 50]);
    expect(at(30, learnRamp(five(30, [15, 20, 25]))!)).toEqual([15, 20, 25]);
    // float noise stays on its step: 2/3 × 60 is 40, not 35
    expect(at(60, [{ pct: 2 / 3, reps: 5 }])).toEqual([40]);
  });

  it("27 Oct chest press, first, 10 × 60 kg with his ramp → 30, 40, 47,5 kg", () => {
    const r = [
      { pct: 0.5, reps: 8 },
      { pct: 0.67, reps: 5 },
      { pct: 0.8, reps: 3 },
    ];
    expect(
      warmupSets({ workKg: 60, step: 2.5, ramp: r, opens: true, heaviestToday: null }),
    ).toEqual([
      { reps: 8, loadKg: 30 },
      { reps: 5, loadKg: 40 },
      { reps: 3, loadKg: 47.5 },
    ]);
  });

  it("with no past ramps: a light set and one near the work load", () => {
    expect(
      warmupSets({
        workKg: 60,
        step: 2.5,
        ramp: DEFAULT_RAMP,
        opens: true,
        heaviestToday: null,
      }),
    ).toEqual([
      { reps: 8, loadKg: 30 },
      { reps: 3, loadKg: 47.5 },
    ]);
  });

  it("opens a group only when its primary muscle was not primary before today", () => {
    // Peck back after chest press: chest already opened. Shoulder press: front delts new.
    expect(opensGroup("chest", new Set(["chest"]))).toBe(false);
    expect(opensGroup("front_delts", new Set(["chest"]))).toBe(true);
    expect(opensGroup(null, new Set())).toBe(false);
  });

  it("a later exercise: nothing, or one approach set when much heavier than today's", () => {
    const later = { step: 2.5, ramp: DEFAULT_RAMP, opens: false };
    expect(warmupSets({ ...later, workKg: 45, heaviestToday: 60 })).toEqual([]);
    expect(warmupSets({ ...later, workKg: 100, heaviestToday: 60 })).toEqual([
      { reps: 3, loadKg: 80 },
    ]);
  });

  it("after four times his habit decides: a ramp in half of the last four, or none (TR-03)", () => {
    expect(rampHabit([2, 0, 3])).toBeNull();
    expect(rampHabit([0, 0, 3, 0, 2])).toBe(true);
    expect(rampHabit([3, 3, 0, 0, 0, 2])).toBe(false);
    const w = { workKg: 60, step: 2.5, ramp: DEFAULT_RAMP, heaviestToday: null };
    // He never warms it up: nothing, even when it opens its muscle group.
    expect(warmupSets({ ...w, opens: true, habit: false })).toEqual([]);
    // He always does: the ramp, even after another exercise for the same muscles.
    expect(warmupSets({ ...w, opens: false, habit: true })).toEqual(
      warmupSets({ ...w, opens: true }),
    );
  });
  it("no ramp for light or bodyweight work", () => {
    const p = { step: 1, ramp: DEFAULT_RAMP, opens: true, heaviestToday: null };
    expect(warmupSets({ ...p, workKg: 1.5 })).toEqual([]);
    expect(warmupSets({ ...p, workKg: null })).toEqual([]);
  });
});

describe("what to add this week (session.md §5.4)", () => {
  it("muscles under 10 weekly sets, most missing first, with the person's own exercise", async () => {
    const { missingVolume, weeklySets } = await import("./session");
    const used = [
      { id: "lat", name: "Alzate laterali", muscles: ["side_delts"] },
      { id: "bench", name: "Chest press", muscles: ["chest", "triceps"] },
      { id: "calf", name: "Calf", muscles: ["calves"] },
    ];
    const muscles = new Map(
      used.map((u) => [
        u.id,
        { direct: u.muscles.slice(0, 1), indirect: u.muscles.slice(1) },
      ]),
    );
    const sets = [
      ...Array.from({ length: 12 }, () => ({ exercise: "bench" })),
      ...Array.from({ length: 4 }, () => ({ exercise: "lat" })),
    ];
    const week = weeklySets(sets, muscles);
    expect(missingVolume(week, used)).toEqual([
      { muscle: "calves", sets: 0, exercise: { id: "calf", name: "Calf" } },
      { muscle: "side_delts", sets: 4, exercise: { id: "lat", name: "Alzate laterali" } },
    ]);
  });
});

describe("a ramp grown one set at a time (TR-03, Q-112 (a))", () => {
  it("the default by length: one is the approach set, more go from 50 % × 8 to 80 % × 3", async () => {
    const { defaultRamp } = await import("./warmups");
    expect(defaultRamp(0)).toEqual([]);
    expect(defaultRamp(1)).toEqual([{ pct: 0.8, reps: 3 }]);
    expect(defaultRamp(2)).toEqual([...DEFAULT_RAMP]);
    expect(defaultRamp(3)).toEqual([
      { pct: 0.5, reps: 8 },
      { pct: 0.65, reps: 5 },
      { pct: 0.8, reps: 3 },
    ]);
  });

  it("index n holds the ramp of n sets: his own of that length from five, else the default", async () => {
    const { rampsByLength } = await import("./warmups");
    // five past ramps of one set at 60 % × 6; none of two or three
    const past = Array.from({ length: 5 }, () => ramp(60, [[6, 36]]));
    const r = rampsByLength(60, 2.5, past);
    expect(r.map((x) => x.length)).toEqual([0, 1, 2, 3]);
    expect(r[1]).toEqual([{ reps: 6, loadKg: 35 }]);
    expect(r[2]).toEqual([
      { reps: 8, loadKg: 30 },
      { reps: 3, loadKg: 47.5 },
    ]);
    expect(r[3]!.map((x) => x.loadKg)).toEqual([30, 37.5, 47.5]);
    // a load too light for a ramp: none at any length
    expect(rampsByLength(4, 2.5, []).every((x) => x.length === 0)).toBe(true);
    expect(rampsByLength(null, 1, []).every((x) => x.length === 0)).toBe(true);
  });
});

describe("warm-ups on his rack (W-222, TR-03, Q-361 (a))", () => {
  // his rack of 16 Dec, a manubrio: 2…10, then 12,5 up; the stored load is the pair's total
  const RACK = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5];
  const pairs = RACK.map((x) => x * 2);
  it("10 a manubrio (20 the pair): every warm-up a pair he has, never 7,5", () => {
    const sets = rampSets(20, 5, defaultRamp(3), pairs);
    expect(sets.map((s) => s.loadKg)).toEqual([10, 12, 16]);
    for (const s of [...sets, ...rampsByLength(20, 5, [], pairs).flat()])
      expect(pairs).toContain(s.loadKg);
    expect(
      warmupSets({
        workKg: 20,
        step: 5,
        ramp: defaultRamp(2),
        opens: true,
        heaviestToday: null,
        loads: pairs,
      }).map((s) => s.loadKg),
    ).toEqual([10, 16]);
  });
  it("with no rack, the step as before", () => {
    expect(rampSets(20, 5, defaultRamp(3)).map((s) => s.loadKg)).toEqual([10, 15]);
  });
});
