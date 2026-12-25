import { describe, expect, it } from "vitest";
import { addDays } from "../time";
import { bodyState, intakeOf, type BodyDay } from "./filter";
import { roughEaten, roughIntake } from "./rough";

describe("a day not closed, said roughly (BD-46)", () => {
  it("food logged after it moves the low end up, never lowers the high; passed, both are the log", () => {
    const r = { low: 2300, high: 3000 };
    expect(roughEaten(r, 1800)).toEqual({ ...r, kcal: 2650 });
    expect(roughEaten(r, 2700.4)).toEqual({ low: 2700, high: 3000, kcal: 2850 });
    expect(roughEaten(r, 3400)).toEqual({ low: 3400, high: 3400, kcal: 3400 });
  });

  it("a low end never pulled is what is logged, read each time: a wrong log mended is gone", () => {
    const r = { low: null, high: 11_000 };
    expect(roughEaten(r, 9016)).toMatchObject({ low: 9016, high: 11_000 });
    expect(roughEaten(r, 1640)).toEqual({ low: 1640, high: 11_000, kcal: 6320 });
    expect(roughEaten(r, 0).low).toBe(0);
  });

  it("its error is half the range, 30 % at least: never surer than a day logged as estimates", () => {
    const of = (low: number, high: number, eaten = 500) =>
      roughIntake({ low, high }, eaten, 0.3);
    expect(of(4000, 8000)).toEqual({ kcal: 6000, sd: 2000 });
    expect(of(5000, 5000)).toEqual({ kcal: 5000, sd: 1500 });
    for (const eaten of [0, 1700, 2950, 5200])
      for (const [low, high] of [
        [2900, 3000],
        [2000, 2000],
        [1700, 8000],
      ] as const) {
        const r = of(low, high, eaten);
        const logged = intakeOf([
          day(0, { eatenKcal: r.kcal, estimatedKcal: r.kcal }),
        ]).get("2026-10-01")!;
        expect(r.sd).toBeGreaterThanOrEqual(logged.sd);
      }
  });

  const cost = { baseline: 2500, training: 0, steps: 0, estimatedKcal: 0 };
  const day = (i: number, p: Partial<BodyDay>): BodyDay => ({
    day: addDays("2026-10-01", i),
    eatenKcal: 2500,
    closed: "complete",
    ...cost,
    ...p,
  });

  it("the filter takes it only on a day not closed whole, and never as a day like the others", () => {
    const rough = { low: 4000, high: 6000 };
    const i = intakeOf([
      day(0, {}),
      day(1, { eatenKcal: 400, closed: null, rough }),
      day(2, { rough }),
      day(3, { eatenKcal: null, closed: null, rough }),
      day(4, { eatenKcal: null, closed: null }),
      day(5, { eatenKcal: 400, closed: "partial", rough }),
      day(6, { eatenKcal: 400, closed: "partial" }),
    ]);
    const at = (n: number) => i.get(addDays("2026-10-01", n))!;
    expect(at(1)).toEqual({ weighed: 5000, estimated: 0, sd: 1500, kind: "rough" });
    expect(at(2)).toMatchObject({ weighed: 2500, kind: "complete" });
    expect(at(3)).toMatchObject({ weighed: 5000, kind: "rough" });
    // the feast is not the usual food of the days around it, and nothing is taken off the day after
    expect(at(4)).toMatchObject({ weighed: 2500, kind: "none" });
    // closed «in part» by an older version: its range when one was said, else as it always was
    expect(at(5)).toEqual(at(1));
    expect(at(6)).toMatchObject({ weighed: 2500, sd: 750, kind: "partial" });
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
