import { describe, expect, it } from "vitest";
import { stepFor } from "../engines/training";
import { DEFAULT_TIMING, type Timing } from "../engines/training";
import { adviseExercise } from "./advice";
import { hardSetsBefore, type HistorySession, type HistorySet } from "./history";

const timing: Timing = {
  ...DEFAULT_TIMING,
  secPerRep: 4.2,
  restS: 78,
  warmupRestS: 57,
  transitionS: 86,
  learnt: { secPerRep: true, restS: true, warmupRestS: true, transitionS: true },
};
const t0 = Date.parse("2026-10-01T07:00:00Z");
/** Working sets of `reps` at `kg`, 4 s a rep, `rest` s apart. */
const sets = (kg: string, reps: number[], rest = 80): HistorySet[] => {
  let at = t0;
  return reps.map((r) => {
    const start = at;
    at = start + r * 4000 + rest * 1000;
    return {
      reps: r,
      loadKg: kg,
      rir: null,
      warmup: false,
      side: null,
      durationS: null,
      startedAt: start,
      endedAt: start + r * 4000,
    };
  });
};
const session = (day: string, s: HistorySet[], before = 0): HistorySession => ({
  day,
  sessionId: day,
  before,
  place: 0,
  sets: s,
});

describe("the hard sets before an exercise", () => {
  it("counts the working sets of earlier exercises that share a muscle", () => {
    const rows = [
      { id: "a", parentId: "s", itemId: "bench", day: "2026-10-01", position: 0 },
      { id: "b", parentId: "s", itemId: "fly", day: "2026-10-01", position: 1 },
      { id: "c", parentId: "s", itemId: "curl", day: "2026-10-01", position: 2 },
      { id: "d", parentId: "s", itemId: "dips", day: "2026-10-01", position: 3 },
    ];
    const work = new Map([
      ["a", 4],
      ["b", 3],
      ["c", 3],
      ["d", 3],
    ]);
    const muscles = new Map([
      ["bench", ["chest", "triceps"]],
      ["fly", ["chest"]],
      ["curl", ["biceps"]],
      ["dips", ["triceps", "chest"]],
    ]);
    expect([...hardSetsBefore(rows, work, muscles)]).toEqual([
      ["a", 0],
      ["b", 4],
      ["c", 0],
      ["d", 7],
    ]);
  });
});

describe("what gym mode proposes for an exercise", () => {
  const history = [
    session("2026-09-24", sets("60", [10, 9, 8])),
    session("2026-09-28", sets("60", [10, 9, 8])),
    session("2026-10-01", sets("60", [10, 10, 9])),
  ];

  it("the load stays: his last time set by set, one more rep on the weakest set (TR-31)", () => {
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history,
      timing,
    });
    // 10 · 10 · 9 at 60 kg in a 6–10 range: not every set at the top, so the load holds
    // (TR-30) and the third set, the weakest, is asked one more.
    expect(a.proposed.map((s) => [s.reps, s.loadKg])).toEqual([
      [10, "60"],
      [10, "60"],
      [10, "60"],
    ]);
  });

  it("every set at the top: one step up, the last set at the bottom of the range (TR-30)", () => {
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: [...history, session("2026-10-05", sets("60", [10, 10, 10]))],
      timing,
    });
    // His drop is 1 a set (the median of his sessions): 8 · 7 · 6 at 62,5 kg.
    expect(a.proposed.map((s) => [s.reps, s.loadKg])).toEqual([
      [8, "62.5"],
      [7, "62.5"],
      [6, "62.5"],
    ]);
  });

  it("his own loads, set by set: a set he did lighter stays lighter (TR-31, Q-103)", () => {
    const mixed = [...sets("60", [10, 8]), ...sets("55", [8])];
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: [session("2026-10-01", mixed)],
      timing,
    });
    expect(a.proposed.map((s) => [s.reps, s.loadKg])).toEqual([
      [10, "60"],
      [9, "60"],
      [8, "55"],
    ]);
  });

  it("his Q-344 (a): heavier sets at the top before a lighter last set → they step up (TR-30)", () => {
    // His chest press, 28 Nov and 2 Dec: 60 × 12 · 60 × 10 · 55 × 9, range 6–10. The lighter
    // last set held the load at 60 kg since 23 Sep; now the heavier two go up one machine step
    // (5 kg), the last at the bottom of the range, and his 55 × 9 stays as he did it.
    const his = [...sets("60", [12, 10]), ...sets("55", [9])];
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      step: () => 5,
      history: [session("2026-11-28", his), session("2026-12-02", his)],
      timing,
    });
    expect(a.proposed.map((s) => [s.reps, s.loadKg])).toEqual([
      [8, "65"],
      [6, "65"],
      [9, "55"],
    ]);
  });

  it("Q-344 (a) holds only with two heavier sets first, all at the top", () => {
    const hold = (s: HistorySet[]) =>
      adviseExercise({
        pattern: "horizontal_press",
        unilateral: false,
        step: () => 5,
        history: [session("2026-12-02", s)],
        timing,
      }).proposed.reduce((m, x) => Math.max(m, Number(x.loadKg)), 0);
    expect(hold([...sets("60", [12, 9]), ...sets("55", [9])])).toBe(60); // 9 under the top
    expect(hold([...sets("60", [12]), ...sets("55", [10, 10])])).toBe(60); // one heavier set
    expect(hold([...sets("55", [10]), ...sets("60", [10, 10])])).toBe(60); // lighter first
  });

  it("rests from its own measured rests (80 s), within the floor, with their source", () => {
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history,
      timing,
    });
    expect(a.restSource).toBe("learnt");
    // Drops 1, 2, 2 (newest first): his usual is 2, so no +30 s (Q-48 (a1), TR-11).
    expect(a.restS).toBe(80);
    expect(a.restChange).toBe(0);
    // 40 s for 10 reps: 4 s a rep, its own; the first proposed set is 10 reps.
    expect(a.secPerRep).toBe(4);
    expect(a.setS).toBe(40);
  });

  it("his note of 16 Nov (target.md §7.5, TR-30, TR-31): never a plan under what he did", () => {
    const curl = (h: HistorySession[]) =>
      adviseExercise({
        pattern: "curl",
        unilateral: false,
        history: h,
        timing,
      }).proposed.map((s) => s.reps);
    // Row 1: 10 · 9 · 8 → 10 · 9 · 9 (as done, one more on the weakest), no longer 9 · 8 · 7.
    expect(curl([session("2026-11-01", sets("14", [10, 9, 8]))])).toEqual([10, 9, 9]);
    // Row 2: a worse day after a better one: the better first set (12) is the reference.
    expect(
      curl([
        session("2026-11-01", sets("14", [12, 11, 10])),
        session("2026-11-05", sets("14", [10, 9, 8])),
      ])[0],
    ).toBe(12);
    // Row 3: six sessions of 10 · 9 · 8: still 10 · 9 · 9, never the same plan going down.
    const six = ["01", "03", "05", "07", "09", "11"].map((d) =>
      session("2026-11-" + d, sets("14", [10, 9, 8])),
    );
    expect(curl(six)).toEqual([10, 9, 9]);
  });

  it("his R-291 (b): after a step down, no proposed set under the range (TR-30, TR-32)", () => {
    // At failure under the range twice with a drop of 2 a set: 8 · 6 · 4 came out at the lighter
    // load; the last set is lifted to the bottom (8) and the first never over the top.
    const fail = (reps: number[]) =>
      sets("50", reps).map((x, i, a) => (i === a.length - 1 ? { ...x, rir: 0 } : x));
    const a = adviseExercise({
      pattern: "vertical_pull",
      unilateral: false,
      history: [
        session("2026-11-01", fail([8, 6, 4])),
        session("2026-11-05", fail([8, 6, 4])),
      ],
      timing,
    });
    expect(a.proposed[0]?.loadKg).toBe("47.5");
    expect(a.proposed.map((s) => s.reps)).toEqual([12, 10, 8]);
  });

  it("his R-291 (b): a bodyweight exercise keeps his own reps a set (TR-31)", () => {
    // Leg raises 12 · 10 · 9 again and again were proposed 13 · 13 · 13: now 12 · 10 · 10.
    const bw = (reps: number[]) => sets("0", reps).map((x) => ({ ...x, loadKg: null }));
    const a = adviseExercise({
      pattern: "leg_raise",
      unilateral: false,
      history: ["01", "03", "05"].map((d) => session("2026-11-" + d, bw([12, 10, 9]))),
      timing,
    });
    expect(a.proposed.map((s) => s.reps)).toEqual([12, 10, 10]);
  });

  it("a session cut short does not lower the next: as many sets as the more of the last two", () => {
    const cut = [...history.slice(0, 2), session("2026-10-01", sets("60", [10]))];
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: cut,
      timing,
    });
    expect(a.proposed).toHaveLength(3);
  });

  it("a rest set on the exercise wins; unilateral: after the pair, less the other side", () => {
    const a = adviseExercise({
      pattern: "curl",
      unilateral: true,
      history,
      timing,
      settings: { restS: 75, setupS: 3 },
    });
    expect(a.restS).toBe(75);
    expect(a.restSource).toBe("set");
    // One side's set counts as the other's rest; the set's clock covers both sides and the change.
    expect(a.betweenS).toBe(3);
    expect(a.afterPairS).toBe(Math.max(30, 75 - a.sideS!));
    expect(a.setS).toBe(a.sideS! * 2 + 3);
  });

  it("no history: the guide's start, the role's default rest, the person's seconds per rep", () => {
    const a = adviseExercise({
      pattern: "lateral_raise",
      unilateral: false,
      history: [],
      timing,
    });
    expect(a.restSource).toBe("default");
    expect(a.restS).toBe(60);
    expect(a.secPerRep).toBe(4.2);
    expect(a.trend.state).toBe("few");
  });

  it("a loaded day whose best serie has over 10 reps is a gap in the trend, never reps among kg (TR-21, Q-443 (a))", () => {
    const days = ["2026-10-05", "2026-10-08", "2026-10-12", "2026-10-15"];
    const of = (reps: number[]) =>
      adviseExercise({
        pattern: "curl",
        unilateral: false,
        history: days.map((d) => session(d, sets("20", reps))),
        timing,
      }).trend.state;
    expect(of([10, 9, 8])).not.toBe("few");
    expect(of([12, 10, 9])).toBe("few");
  });
});

describe("dumbbells go by the rack's pairs", () => {
  it("10 · 10 · 10 at 2 × 15 kg in a 6–10 range → 2 × 17 kg, not 2 × 16.25", () => {
    const top = [
      session("2026-10-12", sets("30", [10, 10, 10])),
      session("2026-10-15", sets("30", [10, 10, 10])),
    ];
    const a = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      step: (kg) => stepFor({ equipment: "dumbbell" }, kg),
      history: top,
      timing,
    });
    expect(a.proposed[0]).toMatchObject({ reps: 6, loadKg: "34" });
    const plate = adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: top,
      timing,
    });
    expect(plate.proposed[0]).toMatchObject({ loadKg: "32.5" });
  });
});
