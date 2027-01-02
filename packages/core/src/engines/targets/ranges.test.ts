import { describe, expect, it } from "vitest";
import { microTargets } from "./micros";
import {
  floorKnown,
  omega3Range,
  omega6Range,
  transRange,
  caffeineBedRange,
  caffeineDayRange,
  carbsRange,
  plannedCarbs,
  fibreRange,
  fosRange,
  inulinRange,
  levelAt,
  microRange,
  proteinRange,
  rangeScore,
  saltRange,
  sugarsRange,
  type Range,
} from "./ranges";

// dossiers/ranges.md §8, the developer's days (reference weight 75.6 kg).
const day = { weightKg: 75.6, kcal: 2778 };
const micro = (m: string) =>
  microRange(microTargets({ sex: "male", age: 24 }).find((t) => t.micro === m)!);
const at = (v: number, r: Range) => [levelAt(v, r), rangeScore(v, r)];

describe("ranges (dossiers/ranges.md §8)", () => {
  it("1. 140.7 g of protein at 75.6 kg is good (121–166 g), score 1", () => {
    const r = proteinRange(day);
    expect(r.zones.map((z) => [z.level, Math.round(z.from)])).toEqual([
      ["bad", 0],
      ["fair", 63],
      ["good", 121],
      ["fair", 166],
    ]);
    expect(at(140.7, r)).toEqual(["good", 1]);
    // Under it, fair falls from 1 to 0.5 toward the PRI.
    expect(rangeScore(92, r)).toBeCloseTo(0.75, 1);
  });

  it("2. 11.6 g of salt is bad, close to danger", () => {
    const [level, score] = at(11.6, saltRange());
    expect(level).toBe("bad");
    expect(score).toBeCloseTo(0.09, 2);
    expect(at(13, saltRange())).toEqual(["danger", 0]);
    expect(at(4, saltRange())).toEqual(["good", 1]);
  });

  it("3. vitamin D 3.5 µg against its AI of 15: fair, never bad", () => {
    expect(levelAt(3.5, micro("vitD"))).toBe("fair");
    expect(levelAt(0, micro("vitD"))).toBe("fair");
    expect(levelAt(120, micro("vitD"))).toBe("danger");
  });

  it("4. magnesium 551 mg: good, its UL is for supplements only", () => {
    expect(at(551, micro("mg"))).toEqual(["good", 1]);
  });

  it("iron: bad under the AR, fair to the PRI", () => {
    expect(levelAt(4.4, micro("fe"))).toBe("bad");
    expect(levelAt(8, micro("fe"))).toBe("fair");
    expect(levelAt(12.4, micro("fe"))).toBe("good");
  });

  it("5. caffeine at bedtime: 13 mg good, 60 mg fair", () => {
    expect(levelAt(13, caffeineBedRange())).toBe("good");
    expect(levelAt(60, caffeineBedRange())).toBe("fair");
  });

  it("7. fibre 68 g on an inulin day: fair past 60 g; inulin 12 g fair", () => {
    expect(levelAt(68, fibreRange(day))).toBe("fair");
    expect(levelAt(45, fibreRange(day))).toBe("good");
    expect(levelAt(12, inulinRange())).toBe("fair");
  });

  it("free sugars scale with the day's energy", () => {
    const r = sugarsRange(day);
    expect(levelAt(30, r)).toBe("good"); // 4.3 % of 2 778 kcal
    expect(levelAt(50, r)).toBe("fair");
    expect(levelAt(150, r)).toBe("danger");
  });

  it("without a reference weight, protein is judged as a share of energy", () => {
    const r = proteinRange({ weightKg: null, kcal: 2000 });
    expect(r.zones.map((z) => [z.level, z.from])).toEqual([
      ["bad", 0],
      ["good", 50],
      ["fair", 175],
    ]);
  });

  it("a day still going is judged only for what went over", () => {
    expect(rangeScore(40, proteinRange(day), true)).toBe(1);
    expect(rangeScore(40, proteinRange(day))).toBeLessThan(0.5);
    expect(rangeScore(11.6, saltRange(), true)).toBeCloseTo(0.09, 2);
  });

  it("the kinds a guideline speaks of: trans, omega-3, omega-6", () => {
    expect(levelAt(2, transRange(day))).toBe("good"); // under 3.1 g (1 % of 2 778 kcal)
    expect(levelAt(4, transRange(day))).toBe("bad");
    expect(levelAt(0.8, omega3Range(day))).toBe("fair"); // under 1.5 g
    expect(levelAt(2, omega3Range(day))).toBe("good");
    expect(levelAt(10, omega6Range(day))).toBe("fair"); // under 12.3 g
    expect(levelAt(20, omega6Range(day))).toBe("good");
  });
});

describe("what the app plans is never called bad by it (FD-22, FD-31; R-61)", () => {
  /** A day's plan as FD-22 makes it: protein 2.2 g/kg, fat 0.8 and a fifth of the kcal, carbs the rest. */
  const plans = [60, 70, 80, 90, 100].flatMap((W) =>
    [28, 32, 36].flatMap((use) =>
      [0, 250, 500, 750].map((cut) => {
        const kcal = Math.max(1200, use * W - cut);
        const protein = Math.round(2.2 * W);
        const fat = Math.round(Math.max(0.8 * W, (0.2 * kcal) / 9));
        return {
          W,
          kcal,
          protein,
          carbs: Math.round((kcal - 4 * protein - 9 * fat) / 4),
        };
      }),
    ),
  );

  it("carbs: the plan's own amount is never «pessimo», rest day or session", () => {
    const bad = plans.filter((p) =>
      [false, true].some(
        (hardDay) =>
          levelAt(
            p.carbs,
            carbsRange({
              weightKg: p.W,
              kcal: p.kcal,
              hardDay,
              plannedCarbs: plannedCarbs({ from: "week", carbs: p.carbs }),
            }),
          ) === "bad",
      ),
    );
    expect(plans).toHaveLength(60);
    expect(bad).toEqual([]);
  });

  it("carbs: «ok» from 130 g to 3 g/kg (5 with a session), «pessimo» under 130", () => {
    const at80 = { weightKg: 80, kcal: 2400 };
    const level = (g: number, b = {}) => levelAt(g, carbsRange({ ...at80, ...b }));
    expect([129, 130, 239, 240].map((g) => level(g))).toEqual([
      "bad",
      "fair",
      "fair",
      "good",
    ]);
    // 5 g/kg, never past 45 % of the kcal (Q-71 (a)): 270 g here
    expect([200, 269, 270].map((g) => level(g, { hardDay: true }))).toEqual([
      "fair",
      "fair",
      "good",
    ]);
    // a plan over 130 moves nothing; one under it lowers the line to itself, no further
    expect(level(129, { plannedCarbs: 200 })).toBe("bad");
    expect([99, 100].map((g) => level(g, { plannedCarbs: 100 }))).toEqual([
      "bad",
      "fair",
    ]);
  });

  it("carbs: a number the person gave the day is no plan of the app", () => {
    expect(plannedCarbs({ from: "day", carbs: 60 })).toBeNull();
    expect(plannedCarbs(null)).toBeNull();
  });

  it("protein: 2.2 g/kg, in the whole grams it is planned in, is «ottimo» at every weight", () => {
    const off = Array.from({ length: 801 }, (_, i) => 50 + i / 10).filter(
      (W) =>
        levelAt(Math.round(2.2 * W), proteinRange({ weightKg: W, kcal: 2400 })) !==
        "good",
    );
    expect(off).toEqual([]);
    expect(levelAt(155, proteinRange({ weightKg: 70, kcal: 2400 }))).toBe("fair");
  });

  it("protein: over 3 g/kg is «ok», its score as far as it goes, never «pessimo»", () => {
    const r = proteinRange({ weightKg: 80, kcal: 2400 });
    expect([240, 241, 400].map((g) => levelAt(g, r))).toEqual(["fair", "fair", "fair"]);
    // from 2.2 to 3.0 as before, then still
    expect(rangeScore(208, r)).toBeCloseTo(0.75, 2);
    expect([240, 320].map((g) => rangeScore(g, r))).toEqual([0.5, 0.5]);
  });

  it("a limit's own line is still inside it: 400 mg, 5 g, 10 g (EFSA, WHO, Bonnema: «up to»)", () => {
    expect([400, 401].map((v) => levelAt(v, caffeineDayRange()))).toEqual([
      "good",
      "bad",
    ]);
    expect([5, 5.1].map((v) => levelAt(v, saltRange()))).toEqual(["good", "fair"]);
    expect([10, 10.1].map((v) => levelAt(v, inulinRange()))).toEqual(["good", "fair"]);
    // FOS swells at half of it (FD-36)
    const fos = [5, 5.1, 9.9, 10].map((v) => levelAt(v, fosRange()));
    expect(fos).toEqual(["good", "fair", "fair", "bad"]);
  });
});

describe("floorKnown (FD-06, Q-282 (a)): a sum that lacks a part is judged only past its mark", () => {
  const goal = [
    { from: 0, level: "bad" },
    { from: 100, level: "good" },
    { from: 200, level: "bad" },
  ] as const;
  const limit = [
    { from: 0, level: "good" },
    { from: 20, level: "bad" },
  ] as const;
  it("a goal: once reached; a limit: once over it; no good zone: never", () => {
    expect([99, 100, 250].map((v) => floorKnown(v, goal))).toEqual([false, true, true]);
    expect([0, 19, 20].map((v) => floorKnown(v, limit))).toEqual([false, false, true]);
    expect(floorKnown(5, [{ from: 0, level: "bad" }])).toBe(false);
  });
});
