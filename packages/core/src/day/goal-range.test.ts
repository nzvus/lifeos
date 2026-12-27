/**
 * W-271 (1) and (2): the same day under each kind of main goal. One gap, one judge: the range of
 * the kind he said (FD-21), and eating exactly to plan is inside it, for every kind.
 */
import { describe, expect, it } from "vitest";
import { foodParams, type Goal } from "../goals";
import { bodyDensity } from "../engines/body";
import { deficitKcal, planPace, type GoalKind } from "../engines/targets";
import { dynamicTargets, type TargetDecision } from "./targets";

const W = 75;
const density = bodyDensity(W, 18);
const main = (
  kind: GoalKind | null,
  value: number,
  since = "2026-10-01",
  by: string | null = null,
): Goal => ({
  id: "w",
  source: "weight",
  metric: { source: "weight", ...(kind ? { goalKind: kind } : {}) },
  target: "reach",
  value,
  low: null,
  high: null,
  by,
  since,
});
/** The week as E5 plans it for this goal, on Monday. */
const week = (g: Goal, kind: GoalKind | null, stored = true): TargetDecision => {
  const rate = planPace(
    { kind, targetKg: g.value, targetDay: g.by },
    W,
    "2026-10-19",
  ).ratePctWeek;
  return {
    kind: "week_targets",
    day: "2026-10-19",
    payload: {
      source: "auto",
      expenditureKcal: 2500,
      sigmaKcal: 200,
      trendKg: W,
      bmr: 1700,
      deficitKcal: deficitKcal(rate, W, density),
      ratePctWeek: rate,
      ...(stored ? { density } : {}),
    },
  };
};
const basisOf = (g: Goal, w: TargetDecision) =>
  dynamicTargets(foodParams([g]), w)!.basis!;
const floored = (kcal: number) => {
  const w = week(main("lose", 65, "2026-10-01", "2026-11-10"), "lose");
  return { ...w, payload: { ...w.payload, expenditureKcal: kcal } };
};
const inside = (gap: number, r: readonly [number, number]) => gap >= r[0] && gap <= r[1];

const CASES: [string, GoalKind | null, number, [low: number, high: number]][] = [
  ["lose", "lose", 70, [-1, -0.5]],
  ["gain", "gain", 80, [0.1, 0.25]],
  ["keep", "maintain", 75, [-0.25, 0.25]],
  ["recomposition, losing", "recomp", 72, [-0.5, -0.25]],
  ["recomposition, gaining", "recomp", 77, [0.05, 0.15]],
  ["recomposition, at its weight", "recomp", 75.2, [-0.25, 0.25]],
  ["no kind, under today's weight", null, 70, [-1, -0.5]],
  ["no kind, over today's weight", null, 80, [0.1, 0.25]],
];

describe("the gap's range by the main goal (W-271, FD-21)", () => {
  it.each(CASES)(
    "%s: its own range, in kcal of his body's density",
    (_, kind, kg, pct) => {
      const g = main(kind, kg);
      const kcal = (p: number) => -deficitKcal(p, W, density);
      const r = basisOf(g, week(g, kind)).range!;
      // read to the ten, outward, as the gap itself is
      expect(r).toEqual([
        Math.floor(kcal(pct[0]) / 10) * 10,
        Math.ceil(kcal(pct[1]) / 10) * 10,
      ]);
    },
  );

  it.each(CASES)(
    "%s: eating exactly to plan is inside it, by any date",
    (_, kind, kg) => {
      for (const by of [null, "2026-11-10", "2027-01-20", "2027-06-01", "2029-01-01"])
        for (const stored of [true, false]) {
          const g = main(kind, kg, "2026-10-01", by);
          const b = basisOf(g, week(g, kind, stored));
          expect([by, stored, inside(-b.deficitKcal!, b.range!)]).toEqual([
            by,
            stored,
            true,
          ]);
        }
    },
  );

  it("one day, one gap, each kind its judgement", () => {
    const day = week(main("recomp", 72), "recomp");
    const say = (kind: GoalKind, kg: number) =>
      [-600, -300, 0, 150].map((gap) =>
        inside(gap, basisOf(main(kind, kg, "2026-10-21"), day).range!),
      );
    expect(say("lose", 70)).toEqual([true, false, false, false]);
    expect(say("recomp", 72)).toEqual([false, true, false, false]);
    expect(say("maintain", 75)).toEqual([false, false, true, true]);
    expect(say("gain", 80)).toEqual([false, false, false, true]);
    // the numbers of the day stay the week's own, whatever the kind
    const kcal = (kind: GoalKind) =>
      dynamicTargets(foodParams([main(kind, 72)]), day)!.kcal;
    expect(
      new Set((["lose", "gain", "maintain", "recomp"] as const).map(kcal)).size,
    ).toBe(1);
  });

  it("a recomposition is never told to go under 500 kcal, however heavy (BD-30)", () => {
    const w = week(main("recomp", 72), "recomp");
    const heavy = { ...w, payload: { ...w.payload, trendKg: 130, deficitKcal: 500 } };
    expect(basisOf(main("recomp", 100), heavy).range![0]).toBe(-500);
  });

  it("the green stops at the BMR, and the plan held there is inside it (FD-20)", () => {
    for (const E of [2500, 2150, 1900, 1700]) {
      const t = dynamicTargets(foodParams([main("lose", 65)]), floored(E))!;
      const [low, high] = t.basis!.range!;
      expect(low).toBeGreaterThanOrEqual(1700 - E);
      expect(inside(t.kcal - E, [low, high])).toBe(true);
    }
  });

  it("no weight goal: the deficit he typed says the way, and is inside; nothing typed, no range", () => {
    const w = week(main("lose", 70), "lose");
    const none = {
      ...w,
      payload: { ...w.payload, deficitKcal: null, ratePctWeek: null },
    };
    const typed = (value: number) =>
      dynamicTargets(
        foodParams([{ ...main(null, value), source: "foodDeficit", target: "at_least" }]),
        none,
      )!.basis!.range!;
    expect(typed(200)[1]).toBe(-200);
    expect(typed(-300)).toEqual([expect.any(Number), 300]);
    expect(dynamicTargets(foodParams([]), none)!.basis!.range).toBeUndefined();
  });
});
