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

  it("learns the usual number of sets and their median reps; the shares are fixed", () => {
    const r = learnRamp(his)!;
    expect(r.map((x) => x.reps)).toEqual([8, 5, 3]);
    expect(r).toEqual(defaultRamp(3));
    // other loads and reps: the reps are his, the loads teach nothing (Q-634 (a))
    const own = Array.from({ length: 5 }, () =>
      ramp(60, [
        [10, 10],
        [6, 15],
        [2, 20],
      ]),
    );
    expect(learnRamp(own)!.map((x) => x.reps)).toEqual([10, 6, 2]);
    expect(learnRamp(own)!.map((x) => x.pct)).toEqual(defaultRamp(3).map((x) => x.pct));
    expect(learnRamp(his.slice(0, 4))).toBeNull();
  });

  // R-291 (b), TR-03, replay of 4 Dec: the median % was rounded to 0,83, so 0,83 × 60 = 49,8
  // rounded down to 45 — his chest press ramp 30 · 40 · 50 came out 30 · 40 · 45 on every Push
  // since 3 Nov, and the shoulder press's 15 · 20 · 25 before 30 kg lost its third set (24,9 → 20,
  // a repeat). The shares are fixed since Q-634 (a), and still kept exact.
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
      { reps: 3, loadKg: 50 },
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
      { reps: 3, loadKg: 82.5 },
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
    // every one of them: the end of the session shows two and «+N» (PAT-40)
    const five = ["a", "b", "c", "d", "e"].map((m) => ({ id: m, name: m, muscles: [m] }));
    expect(missingVolume(new Map(), five)).toHaveLength(5);
  });
});

describe("a ramp grown one set at a time (TR-03, Q-112 (a))", () => {
  it("by length: one is the approach set, more go from a half × 8 to five sixths × 3", () => {
    expect(defaultRamp(0)).toEqual([]);
    expect(defaultRamp(1)).toEqual([{ pct: 5 / 6, reps: 3 }]);
    expect(defaultRamp(2)).toEqual([...DEFAULT_RAMP]);
    const three = defaultRamp(3);
    expect(three.map((x) => x.reps)).toEqual([8, 5, 3]);
    [1 / 2, 2 / 3, 5 / 6].forEach((x, i) => expect(three[i]!.pct).toBeCloseTo(x, 12));
  });

  it("index n holds the ramp of n sets: his own reps of that length from five, else the default", () => {
    // five past ramps of one set at 60 % × 6: the reps his, the load the share; none of two or three
    const past = Array.from({ length: 5 }, () => ramp(60, [[6, 36]]));
    const r = rampsByLength(60, 2.5, past);
    expect(r.map((x) => x.length)).toEqual([0, 1, 2, 3]);
    expect(r[1]).toEqual([{ reps: 6, loadKg: 50 }]);
    expect(r[2]).toEqual([
      { reps: 8, loadKg: 30 },
      { reps: 3, loadKg: 50 },
    ]);
    expect(r[3]!.map((x) => x.loadKg)).toEqual([30, 40, 50]);
    // a load too light for a ramp: none at any length
    expect(rampsByLength(4, 2.5, []).every((x) => x.length === 0)).toBe(true);
    expect(rampsByLength(null, 1, []).every((x) => x.length === 0)).toBe(true);
  });
});

// Q-634 (a), TR-03, the study of 22 Dec: rounded down, and learnt from the warm-ups it had itself
// proposed, his ramp stayed still while the work load rose.
describe("the warm-ups follow the work load (W-210, Q-634 (a), TR-03)", () => {
  const past = (n: number) =>
    Array.from({ length: n }, () =>
      ramp(60, [
        [8, 30],
        [5, 40],
        [3, 50],
      ]),
    );
  const at = (workKg: number, pool: Parameters<typeof learnRamp>[0]) =>
    rampSets(workKg, 5, learnRamp(pool)!);

  it("one step up: each load within half a step of its share, not the lower load's ramp", () => {
    expect(at(60, past(5)).map((w) => w.loadKg)).toEqual([30, 40, 50]);
    const up = at(65, past(5)).map((w) => w.loadKg);
    expect(up).toEqual([30, 45, 55]);
    [1 / 2, 2 / 3, 5 / 6].forEach((share, i) =>
      expect(Math.abs(up[i]! - 65 * share)).toBeLessThanOrEqual(2.5 + 1e-6),
    );
    // a tie goes down: half of 35 is 17,5
    expect(at(35, past(5)).map((w) => w.loadKg)).toEqual([15, 25, 30]);
  });

  it("any work load and share: within half a step, but for a set a «never» rule drops", () => {
    let seed = 210;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 5000; i++) {
      const step = [0.5, 1, 2, 2.5, 5, 10][Math.floor(rnd() * 6)]!;
      const work = Math.round(step * (2 + rnd() * 40) * 4) / 4;
      if (work < 2 * step) continue;
      const pct = 0.01 + rnd() * 0.98;
      const want = work * pct;
      const [w] = rampSets(work, step, [{ pct, reps: 5 }]);
      const say = `${work} kg, step ${step}, share ${pct}`;
      if (w) expect(Math.abs(w.loadKg - want), say).toBeLessThanOrEqual(step / 2 + 1e-6);
      // dropped only as 0 kg, or as the work load itself or more
      else expect(Math.min(want, work - want), say).toBeLessThanOrEqual(step / 2 + 1e-6);
    }
  });

  it("40 sessions done as proposed, the load rising: the last ramp is the first pool's", () => {
    const first = past(5);
    const pool = past(5);
    let work = 60;
    for (let i = 0; i < 40; i++) {
      if (i % 10 === 0) work += 5;
      pool.push(
        ramp(
          work,
          at(work, pool).map((w) => [w.reps, w.loadKg]),
        ),
      );
    }
    expect(work).toBe(80);
    expect(at(work, pool)).toEqual(at(work, first));
  });
});

describe("warm-ups on his rack (W-222, TR-03, Q-361 (a))", () => {
  // his rack of 16 Dec, a manubrio: 2…10, then 12,5 up; the stored load is the pair's total
  const RACK = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5];
  const pairs = RACK.map((x) => x * 2);
  it("10 a manubrio (20 the pair): every warm-up a pair he has, never 7,5", () => {
    const sets = rampSets(20, 5, defaultRamp(3), pairs);
    expect(sets.map((s) => s.loadKg)).toEqual([10, 14, 16]);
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
  it("the nearest pair, a tie down, never the work load", () => {
    const on = (work: number, pct: number) =>
      rampSets(work, 5, [{ pct, reps: 5 }], pairs).map((s) => s.loadKg);
    expect(on(50, 0.63)).toEqual([30]); // 31,5: 30 and 35 around it
    expect(on(50, 0.66)).toEqual([35]); // 33
    expect(on(50, 0.65)).toEqual([30]); // 32,5, a tie
    expect(on(50, 0.97)).toEqual([]); // 48,5: the nearest is the work load
    expect(on(20, 0.05)).toEqual([4]); // under the rack: its lightest
  });
  it("with no rack, the nearest step", () => {
    expect(rampSets(20, 5, defaultRamp(3)).map((s) => s.loadKg)).toEqual([10, 15]);
    // an empty rack is no rack
    expect(rampSets(20, 5, defaultRamp(3), []).map((s) => s.loadKg)).toEqual([10, 15]);
  });
});
