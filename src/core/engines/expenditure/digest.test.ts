import { describe, expect, it } from "vitest";
import { TEF_PEAK_H, tefDone, tefOf } from "./digest";

describe("digerire by pasto (MOD-65, Q-190)", () => {
  it("by its macros (Westerterp 2004): protein 20–30 %, carbs 5–10 %, fat 0–3 % of their energy", () => {
    // 30 g protein (120 kcal), 50 g carbs (200), 10 g fat (90) = 410 kcal
    const t = tefOf({ kcal: 410, protein: 30, carbs: 50, fat: 10 });
    expect(t.low).toBeCloseTo(24 + 10 + 0, 6);
    expect(t.high).toBeCloseTo(36 + 20 + 2.7, 6);
  });

  it("what the macros do not hold, and a pasto with kcal only, at the mixed share (8–12 %)", () => {
    expect(tefOf({ kcal: 500 })).toEqual({ low: 40, high: 60 });
    // 7 g of alcohol ≈ 50 kcal outside the macros
    const t = tefOf({ kcal: 170, protein: 0, carbs: 30, fat: 0 });
    expect(t.low).toBeCloseTo(6 + 50 * 0.08, 6);
  });

  it("its curve keeps the chamber's bounds: not over at 4 h nor 5 h, ≈ basal by 8 h, ended by 10 h", () => {
    for (const peak of ["early", "mid", "late"] as const) {
      expect(tefDone(0, peak)).toBe(0);
      expect(tefDone(4, peak)).toBeLessThan(0.8);
      expect(tefDone(5, peak)).toBeLessThan(0.85);
      expect(tefDone(8, peak)).toBeGreaterThan(0.88);
      expect(tefDone(10, peak)).toBeGreaterThan(0.94);
    }
    // the rate is highest at its peak: 30 min, 60 min, 120 min after eating
    const rate = (p: keyof typeof TEF_PEAK_H, h: number) =>
      (tefDone(h + 0.01, p) - tefDone(h, p)) / 0.01;
    for (const p of ["early", "mid", "late"] as const) {
      const h = TEF_PEAK_H[p];
      expect(rate(p, h)).toBeGreaterThan(rate(p, h - 0.25));
      expect(rate(p, h)).toBeGreaterThan(rate(p, h + 0.25));
    }
  });
});
