import { describe, expect, it } from "vitest";
import type { FoodTargets } from "@lifeos/core/day";
import { linesScore, linesUnscored } from "./lines-score";

const targets = {
  from: "day",
  since: "2026-12-10",
  kcal: 2400,
  protein: 150,
  carbs: 280,
  fat: 70,
  fibre: 34,
  sugars: 60,
  saturatedFat: 26,
  salt: 5,
} as FoodTargets;
const micros = [
  { micro: "k", value: 3500 },
  { micro: "ca", value: 1000 },
  { micro: "fe", value: 11 },
  { micro: "mg", value: 350 },
] as unknown as Parameters<typeof linesScore>[3];
const known = { k: "100", ca: "20", fe: "1", mg: "20" };
// sponge fingers: refined, almost no fibre
type Line = Parameters<typeof linesScore>[0][number];
const fast: Line = {
  key: "a",
  quantity: "80",
  values: { kcal: "378", protein: "8.5", carbs: "77", fat: "3.8", fibre: "1" },
  estimates: { ...known, carbs_refined: "45", carbs_free: "32" },
};
// oats: whole, with fibre
const slow: Line = {
  key: "b",
  quantity: "80",
  values: { kcal: "372", protein: "13", carbs: "59", fat: "7", fibre: "10" },
  estimates: { ...known, carbs_whole: "58", carbs_free: "1" },
};
const score = (line: Line, moment: "preSession" | null) =>
  linesScore([line], null, targets, micros, null, undefined, undefined, moment)!;
const part = (s: ReturnType<typeof score>, key: string) =>
  s.parts.find((q) => q.key === key)!;

describe("a pasto's voto in its moment (MOD-43, FD-51)", () => {
  it("fast carbs before a sessione: a higher voto, its criteria name the moment", () => {
    const alone = score(fast, null);
    const fuel = score(fast, "preSession");
    expect(fuel.value!).toBeGreaterThan(alone.value!);
    expect(part(alone, "carbsQuality").score).toBeLessThan(0.1);
    expect(part(fuel, "carbsQuality").score).toBeGreaterThan(0.9);
    expect(part(fuel, "carbsQuality").refs).toEqual(["context"]);
    expect(part(fuel, "carbsQuality").why).toContain("Prima di una sessione");
    expect(part(fuel, "density").why).toContain("la metà");
    expect(part(fuel, "density").weight).toBeLessThan(part(alone, "density").weight);
  });

  it("a moment never lowers: slow carbs before a sessione keep their voto and words", () => {
    expect(score(slow, "preSession")).toEqual(score(slow, null));
  });
});

describe("a pasto whose voto is not known (FD-50, FD-52, Q-636 (a))", () => {
  const bare: Line = { ...fast, estimates: { group: "grains" } };
  const of = (lines: Line[]) => linesUnscored(lines, null, targets, micros);
  it("too few nutrients known: no voto, its criteria with the unknown marked", () => {
    const meal = [bare, { ...bare, key: "b" }];
    expect(linesScore(meal, null, targets, micros)).toBeUndefined();
    const parts = of(meal)!;
    const unknown = parts.filter((p) => p.unknown).map((p) => p.key);
    expect(unknown).toContain("density");
    expect(unknown).toContain("value");
    expect(unknown).not.toContain("satiety");
    expect(parts.map((p) => p.key)).not.toContain("portion");
    expect(parts.reduce((a, p) => a + p.weight, 0)).toBeCloseTo(1, 9);
  });
  it("one with a voto, and one under 5 kcal, draw none", () => {
    expect(of([slow])).toBeUndefined();
    expect(of([{ ...bare, values: { kcal: "1" } }])).toBeUndefined();
  });
});
