import { describe, expect, it } from "vitest";
import { foodParams, type Goal } from "../goals";
import {
  dynamicTargets,
  LEAST_KCAL,
  targetsOn,
  whoseKcal,
  type TargetDecision,
} from "./targets";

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

  it("FD-20: never under 1 200 either, when the BMR is lower; each day of a shared week too", () => {
    const small = (expenditureKcal: number) => ({
      ...auto,
      payload: { ...auto.payload, bmr: 1050, trendKg: 45, expenditureKcal },
    });
    const held = dynamicTargets(rec, small(1400))!; // 1400 − 322 = 1078, over the BMR
    expect(held).toMatchObject({
      kcal: 1200,
      basis: { floored: true, least: LEAST_KCAL },
    });
    const over = dynamicTargets(rec, small(1600))!;
    expect(over.kcal).toBe(1278);
    expect([over.basis!.floored, over.basis!.least]).toEqual([false, undefined]);
    // the gap's green stops there as the plan does (FD-21)
    expect(held.basis!.range![0]).toBeGreaterThanOrEqual(LEAST_KCAL - 1400);
    const costs = [300, 0, 300, 0, 300, 0, 0];
    const days = costs.map((_, index) =>
      dynamicTargets(rec, small(1600), { costs, index })!,
    );
    expect(Math.min(...days.map((d) => d.kcal))).toBe(1200);
    expect(days[0]).toMatchObject({ kcal: 1500, basis: { least: LEAST_KCAL } });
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

  it("W-271: whose the kcal are, for each origin, and the numbers as they were", () => {
    const row = (kind: TargetDecision["kind"], payload: TargetDecision["payload"]) => ({
      kind,
      day: "2026-10-19",
      payload,
    });
    const whose = (r: TargetDecision, params = rec) => {
      const t = targetsOn([r], "2026-10-19", params)!;
      return [whoseKcal(t), t.kcal];
    };
    const noPace = row("week_targets", { ...auto.payload, deficitKcal: null });
    // the day's own
    expect(whose(row("day_targets", { kcal: "1800" }))).toEqual(["own", 1800]);
    // worked out: from the weight goal's pace, though a deficit was chosen too; from that deficit
    expect(whose(auto)).toEqual(["weight", 2211]);
    expect(whose(noPace)).toEqual(["deficit", 2333]);
    // a goal to keep the weight is a goal all the same
    const keep = row("week_targets", { ...auto.payload, deficitKcal: 0 });
    expect(whose(keep)).toEqual(["weight", 2533]);
    // no goal at all: the use alone
    expect(whose(noPace, foodParams([]))).toEqual(["use", 2533]);
    // a week stored with its numbers and no more: not known
    expect(whose(row("week_targets", { kcal: "2100" }))).toEqual([null, 2100]);
  });
});
