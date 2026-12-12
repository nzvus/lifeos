import { describe, expect, it } from "vitest";
import type { DayItem } from "../day";
import { FOOD, score } from "../engines/judgements";
import { MOMENT_WEIGHT, inMoment, momentOf, preSession } from "./moment";
import { foodParts, partsOf } from "./score";

const item = (key: string, minute: number | null, status = "done") =>
  ({ kind: { key }, minute, status }) as unknown as DayItem;

describe("a pasto's moment (MOD-43, FD-51)", () => {
  it("«prima di una sessione» is 0–90 minutes before its start, fatta or prevista", () => {
    const meal = item("meal", 420);
    expect(momentOf(meal, [meal, item("session", 440)])).toBe("preSession");
    expect(momentOf(meal, [meal, item("session", 510, "planned")])).toBe("preSession");
    expect(momentOf(meal, [meal, item("session", 511)])).toBeNull();
    expect(momentOf(meal, [meal, item("session", 400)])).toBeNull();
    expect(momentOf(meal, [meal, item("session", 440, "skipped")])).toBeNull();
    expect(momentOf(item("meal", null), [item("session", 440)])).toBeNull();
    expect(momentOf(meal, [meal])).toBeNull();
    expect(preSession(null)).toBe(false);
  });

  // his «Preworkout Savoiardi» (11 Dec export): 50 g savoiardi + 225 ml protein milk
  const lines = [
    {
      quantity: "50",
      values: { kcal: "378", protein: "8.5", carbs: "77", fat: "3.8", fibre: "1" },
      estimates: { carbs_refined: "45", carbs_free: "32", group: "sweets" },
    },
    {
      quantity: "225",
      values: { kcal: "53", protein: "8", carbs: "5", fat: "0.1", fibre: "0" },
      estimates: { carbs_intrinsic: "5", group: "dairy" },
    },
  ];
  const refs = { kcal: 2400, protein: 150, fibre: 34, micros: {} };

  it("reads carbs quality and sazietà for fuel: fast and light are good", () => {
    const p = foodParts(lines, null, refs)!;
    expect(p.carbsQuality).toBeLessThan(0.1);
    expect(p.satiety).toBeCloseTo(0.5, 1);
    const m = inMoment(p, "preSession");
    expect(m.carbsQuality).toBeCloseTo(1 - p.carbsQuality!, 6);
    expect(m.satiety).toBe(1);
    expect(inMoment(p, null)).toBe(p);
  });

  it("weighs densità half, so the same parts make a higher voto", () => {
    const parts = { density: 0.1, limits: 1, carbsQuality: 1, satiety: 1 };
    const alone = score(FOOD, parts);
    const fuel = score(FOOD, parts, undefined, MOMENT_WEIGHT.preSession);
    const w = (s: typeof alone) => s.parts.find((q) => q.key === "density")!.weight;
    // 30 of 65 alone, 15 of 50 in the moment
    expect(w(alone)).toBeCloseTo(30 / 65, 6);
    expect(w(fuel)).toBeCloseTo(15 / 50, 6);
    expect(fuel.value!).toBeGreaterThan(alone.value!);
    expect(partsOf(foodParts(lines, null, refs)!)).not.toHaveProperty("fuel");
  });
});
