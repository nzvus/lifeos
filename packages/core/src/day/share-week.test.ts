import { describe, expect, it } from "vitest";
import { foodParams } from "../goals";
import { dynamicTargets, shareWeek, targetsOn, type TargetDecision } from "./targets";

// BD-31 (Q-525 (a)): the food follows the day — the week keeps its kcal, its days share them.

/** A small seeded generator: the same random inputs on every run. */
function rng(seed: number) {
  let x = seed >>> 0;
  return () => (x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

describe("shareWeek (BD-31)", () => {
  it("the days sum to the week, each day within 1 kcal of the week less the mean cost plus its own", () => {
    const r = rng(31);
    for (let n = 0; n < 2000; n++) {
      const week = 1500 + Math.floor(r() * 2500);
      const costs = Array.from({ length: 7 }, () => (r() < 0.5 ? 0 : r() * 700));
      const { kcal, floored } = shareWeek(week, costs, 0);
      expect(floored).toBe(false);
      expect(kcal.reduce((a, b) => a + b, 0)).toBe(7 * week);
      const mean = costs.reduce((a, b) => a + b, 0) / 7;
      for (let i = 0; i < 7; i++)
        expect(Math.abs(kcal[i]! - (week - mean + costs[i]!))).toBeLessThan(1);
    }
  });

  it("a week with no sessione keeps every day at the week's kcal", () => {
    expect(shareWeek(2300, [0, 0, 0, 0, 0, 0, 0]).kcal).toEqual(Array(7).fill(2300));
  });

  it("moving the sessione moves the food", () => {
    const tue = shareWeek(2300, [0, 350, 0, 0, 0, 0, 0]).kcal;
    const thu = shareWeek(2300, [0, 0, 0, 350, 0, 0, 0]).kcal;
    expect(tue[1]).toBe(2600);
    expect(tue[3]).toBe(2250);
    expect(thu[3]).toBe(2600);
    expect(thu[1]).toBe(2250);
  });

  it("no day under the floor: the base stops at it and the week ends higher", () => {
    const { kcal, floored } = shareWeek(1850, [700, 700, 700, 700, 0, 0, 0], 1800);
    expect(floored).toBe(true);
    expect(Math.min(...kcal)).toBe(1800);
    expect(kcal[0]).toBe(2500);
  });

  it("a cost under 0 or not a number counts 0", () => {
    expect(shareWeek(2000, [-50, NaN, 0, 0, 0, 0, 0]).kcal).toEqual(Array(7).fill(2000));
  });
});

describe("dynamicTargets shared by the day (BD-31)", () => {
  const auto: TargetDecision = {
    kind: "week_targets",
    day: "2026-12-07",
    payload: {
      source: "auto",
      expenditureKcal: 2700,
      sigmaKcal: 200,
      trendKg: 76,
      bmr: 1780,
      deficitKcal: 400,
    },
  };
  const params = foodParams([]);
  const costs = [0, 280, 0, 280, 0, 280, 0];

  it("protein the same every day, carbs and fibre follow the day's kcal", () => {
    const gym = dynamicTargets(params, auto, { costs, index: 1 })!;
    const rest = dynamicTargets(params, auto, { costs, index: 0 })!;
    expect(gym.kcal - rest.kcal).toBe(280);
    expect(gym.protein).toBe(rest.protein);
    expect(gym.carbs!).toBeGreaterThan(rest.carbs!);
    expect(gym.basis?.weekKcal).toBe(2300);
    expect(gym.basis?.costKcal).toBe(280);
  });

  it("targetsOn picks the day's place in its week; without costs the old flat target", () => {
    const week = [{ monday: "2026-12-07", costs }];
    const days = [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ];
    const shared = days.map((d) => targetsOn([auto], d, params, week)!.kcal);
    expect(shared.reduce((a, b) => a + b, 0)).toBe(7 * 2300);
    expect(shared[1]).toBe(shared[3]);
    expect(targetsOn([auto], "2026-12-08", params)!.kcal).toBe(2300);
  });
});

describe("the words add up to the day's number (BD-31)", async () => {
  const { targetWords } =
    await import("../../../../shells/web/src/features/day/nutrients");
  const auto: TargetDecision = {
    kind: "week_targets",
    day: "2026-12-07",
    payload: {
      source: "auto",
      expenditureKcal: 2700,
      sigmaKcal: 0,
      trendKg: 76,
      bmr: 1780,
      deficitKcal: 400,
    },
  };
  const costs = [0, 280, 0, 0, 0, 0, 0];
  it("a day with a sessione says what it adds, the others what they give", () => {
    const gym = dynamicTargets(foodParams([]), auto, { costs, index: 1 })!;
    const rest = dynamicTargets(foodParams([]), auto, { costs, index: 0 })!;
    expect(gym.kcal).toBe(2540);
    expect(targetWords(gym).replace(/\u00a0/g, " ")).toContain(
      "+ 240 kcal: sessione in questo giorno",
    );
    expect(rest.kcal).toBe(2260);
    expect(targetWords(rest).replace(/\u00a0/g, " ")).toContain(
      "− 40 kcal: vanno ai giorni con sessione",
    );
  });
});
