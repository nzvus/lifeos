import { describe, expect, it } from "vitest";
import { addDays } from "../time";
import { bodyState, intakeOf, type BodyDay } from "./filter";
import { notUnder, roughIntake, roughLevels, usualDay } from "./rough";

const usual = { kcal: 2600, sd: 350, meal: 750, days: 40 };

describe("a day not closed, said roughly (BD-46)", () => {
  it("the usual day is the mean ± SD of their own trusted days, none under five", () => {
    const of = (xs: number[]) => usualDay(xs.map((kcal) => ({ kcal, meal: kcal / 4 })));
    expect(of([2000, 2200, 2400, 2600])).toBeNull();
    expect(of([2000, 2200, 2400, 2600, 2800])).toEqual({
      kcal: 2400,
      sd: 316,
      meal: 600,
      days: 5,
    });
  });

  it("the levels touch and rise, the first their usual day, the feast round one meal to the limit", () => {
    const l = roughLevels(usual);
    expect(l.map((x) => x.level)).toEqual(["usual", "more", "feast", "huge"]);
    expect(l[0]).toMatchObject({ low: 2300, high: 3000 });
    l.slice(1).forEach((x, i) => expect(x.low).toBe(l[i]!.high));
    const feast = 2600 - 750 + 3113;
    expect(l[2]!.low).toBeLessThan(feast);
    expect(l[2]!.high).toBeGreaterThan(feast);
  });

  it("they rise for any usual day, and none is under what is logged", () => {
    for (const kcal of [1200, 2600, 4500])
      for (const sd of [0, 300, 1800])
        for (const meal of [100, 900, 2500])
          for (const eaten of [0, 1900, 3500, 9000]) {
            const l = roughLevels({ kcal, sd, meal, days: 9 }, eaten);
            for (const x of l) expect(x.high).toBeGreaterThan(x.low);
            for (const x of l) expect(x.low).toBeGreaterThanOrEqual(eaten);
            l.slice(1).forEach((x, i) => expect(x.low).toBe(l[i]!.high));
          }
  });

  it("logged later, the day is never under it; its error is half the range, 30 % at least", () => {
    expect(notUnder({ low: 2300, high: 3000 }, 3400)).toEqual({ low: 3400, high: 3400 });
    expect(roughIntake({ low: 4000, high: 8000 }, 500, 0.3)).toEqual({
      kcal: 6000,
      sd: 2000,
    });
    expect(roughIntake({ low: 5000, high: 5000 }, 500, 0.3).sd).toBe(1500);
  });

  const cost = { baseline: 2500, training: 0, steps: 0, estimatedKcal: 0 };
  const day = (i: number, p: Partial<BodyDay>): BodyDay => ({
    day: addDays("2026-10-01", i),
    eatenKcal: 2500,
    closed: "complete",
    ...cost,
    ...p,
  });

  it("the filter takes it only on a day not closed, and never as a day like the others", () => {
    const rough = { low: 4000, high: 6000 };
    const i = intakeOf([
      day(0, {}),
      day(1, { eatenKcal: 400, closed: null, rough }),
      day(2, { rough }),
      day(3, { eatenKcal: null, closed: null, rough }),
      day(4, { eatenKcal: null, closed: null }),
    ]);
    const at = (n: number) => i.get(addDays("2026-10-01", n))!;
    expect(at(1)).toEqual({ weighed: 5000, estimated: 0, sd: 1500, kind: "rough" });
    expect(at(2)).toMatchObject({ weighed: 2500, kind: "complete" });
    expect(at(3)).toMatchObject({ weighed: 5000, kind: "rough" });
    // the feast is not the usual food of the days around it
    expect(at(4)).toMatchObject({ weighed: 2500, kind: "none" });
  });

  it("a week of feasts said roughly is not read as a slower body", () => {
    const feast = (i: number) => i >= 42 && i < 50;
    let kg = 75;
    const weighIns = Array.from({ length: 56 }, (_, i) => {
      const w = { day: addDays("2026-10-01", i), kg, reliability: 1 };
      kg += feast(i) ? 2500 / 8500 : 0;
      return w;
    });
    const learnt = (rough?: { low: number; high: number }) =>
      bodyState(
        Array.from({ length: 56 }, (_, i) =>
          day(i, feast(i) ? { eatenKcal: 500, closed: null, rough } : {}),
        ),
        weighIns,
        { bodyFatPct: 15 },
      ).days.at(-1)!.expenditure.value;
    const without = learnt();
    const said = learnt({ low: 4000, high: 6000 });
    expect(without).toBeLessThan(2400);
    expect(Math.abs(said - 2500)).toBeLessThan(Math.abs(without - 2500) / 2);
  });
});
