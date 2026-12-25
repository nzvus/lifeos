import { describe, expect, it } from "vitest";
import { foodParams, type Goal } from "../goals";
import { dynamicTargets, targetsOn, type TargetDecision } from "./targets";

// «Rec»'s numbers as goals (drizzle/0008 copies them unchanged) and the automatic week of 19 Oct.
const goal = (source: string, value: number): Goal => ({
  id: source,
  source,
  metric: { source },
  target: "at_least",
  value,
  low: null,
  high: null,
  by: null,
  since: "2026-10-01",
});
const rec = foodParams([
  goal("foodDeficit", 200),
  goal("proteinPerKg", 2.2),
  goal("fatPerKg", 0.8),
]);
const auto: TargetDecision = {
  kind: "week_targets",
  day: "2026-10-19",
  payload: {
    source: "auto",
    expenditureKcal: 2533,
    sigmaKcal: 224,
    trendKg: 75.83,
    bmr: 1792,
    deficitKcal: 322,
    ratePctWeek: -0.5,
  },
};

describe("a day's targets from the food goals (FD-20, FD-21, FD-22, PL-61)", () => {
  it("PL-61: with «Rec»'s goals the day's numbers are «Rec»'s (E − the pace's deficit, per kg, carbs the rest)", () => {
    const t = dynamicTargets(rec, auto)!;
    // The numbers the «Rec» model gave on the same week before phase 4.
    expect([t.kcal, t.protein, t.fat, t.carbs, t.fibre]).toEqual([
      2211, 167, 61, 249, 31,
    ]);
    expect(t.basis).toMatchObject({ deficitFrom: "pace", floored: false });
  });

  it("FD-21: without a weight goal the deficit goal; never under the BMR", () => {
    const noGoal = { ...auto, payload: { ...auto.payload, deficitKcal: null } };
    expect(dynamicTargets(rec, noGoal)).toMatchObject({
      kcal: 2333,
      basis: { deficitFrom: "goal" },
    });
    const low = { ...auto, payload: { ...auto.payload, expenditureKcal: 1900 } };
    expect(dynamicTargets(rec, low)).toMatchObject({
      kcal: 1792,
      basis: { floored: true },
    });
  });

  it("FD-22: no food goals → maintenance, 1.8 g/kg protein, 0.8 g/kg fat", () => {
    const noGoal = { ...auto, payload: { ...auto.payload, deficitKcal: null } };
    expect(dynamicTargets(foodParams([]), noGoal)).toMatchObject({
      kcal: 2533,
      protein: 136,
      basis: { deficitFrom: "none" },
    });
  });

  it("FD-22: the least fat of a day is 20 % of its kcal and 0.6 g per kg, whatever the goal", () => {
    const fat = (perKg: number, expenditureKcal: number) =>
      dynamicTargets(foodParams([goal("fatPerKg", perKg)]), {
        ...auto,
        payload: { ...auto.payload, deficitKcal: 0, expenditureKcal },
      })!;
    // the goal, when it is over both: 0.8 × 75.83 (25 % of the kcal would have been 70)
    expect(fat(0.8, 2533).fat).toBe(61);
    // 20 % of 3600 kcal, over the goal's 61
    expect(fat(0.8, 3600).fat).toBe(80);
    // 0.6 × 75.83, over 20 % of 1900 kcal (42) and a goal of 0.3 (23)
    expect(fat(0.3, 1900).fat).toBe(45);
    // the carbs take what the fat leaves
    const t = fat(0.8, 2533);
    expect(t.carbs).toBe(Math.round((t.kcal - t.protein! * 4 - 61 * 9) / 4));
  });

  it("precedence: the day's own numbers, then the week with the goals", () => {
    const own: TargetDecision = {
      kind: "day_targets",
      day: "2026-10-24",
      payload: { kcal: "1800" },
    };
    expect(targetsOn([own, auto], "2026-10-24", rec)!.kcal).toBe(1800);
    // An old «Cambia la giornata» row names a model and holds no numbers: the week's.
    const changed: TargetDecision = {
      kind: "day_targets",
      day: "2026-10-24",
      payload: { profileId: "x" },
    };
    expect(targetsOn([changed, auto], "2026-10-24", rec)!.kcal).toBe(2211);
    // After its 7 days an automatic week is not in force.
    expect(targetsOn([auto], "2026-10-26", rec)).toBeNull();
  });
});
