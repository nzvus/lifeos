import { describe, expect, it } from "vitest";
import { barSlots, macroRings, morphPath, onRing } from "./macro-rings";
import type { NutrientsData } from "./nutrient-rows";

const zones = (lo: number, hi: number) => [
  { from: 0, level: "fair" as const },
  { from: lo, level: "good" as const },
  { from: hi, level: "fair" as const },
];

const DAY: NutrientsData = {
  macros: [
    {
      key: "protein",
      v: 110,
      planned: 20,
      zones: zones(123, 169),
      parts: { high: 80, medium: 30 },
    },
    { key: "carbs", v: 235, zones: zones(248, 331) },
    { key: "fat", v: 52, zones: zones(49, 86) },
    { key: "fiber", v: 0 },
  ],
  foods: [
    {
      key: "a",
      name: "Colazione",
      amount: "",
      kcal: 0,
      macros: { protein: { high: 40 } },
    },
    { key: "b", name: "Pranzo", amount: "", kcal: 0, macros: { protein: { high: 70 } } },
  ],
};

describe("MacroRings (VIS-50, VIS-52; W-46 Q-209 (a))", () => {
  it("VIS-52: the range is the good zone, the state judges eaten + planned", () => {
    const [p, c, f, fi] = macroRings(DAY);
    expect([p!.lo, p!.hi]).toEqual([123, 169]);
    expect(p!.v).toBe(130);
    expect(p!.level).toBe("good");
    expect(p!.reached).toBe(true);
    expect(p!.tone).toBe("var(--heat-good)");
    expect(c!.level).toBe("fair");
    expect(c!.reached).toBe(false);
    expect(f!.reached).toBe(true);
    // nothing judges it: no range, ink
    expect([fi!.lo, fi!.tone, fi!.parts]).toEqual([null, "var(--ink)", []]);
  });

  it("VIS-50: the parts by kinds fill the eaten grams in order, the planned after them", () => {
    const p = macroRings(DAY, "kinds")[0]!;
    expect(p.parts.map((q) => [q.key, q.g0, q.g1, q.planned])).toEqual([
      ["high", 0, 80, false],
      ["medium", 80, 110, false],
      ["planned", 110, 130, true],
    ]);
    // the ring's whole turn holds the range's top with room
    expect(p.scale).toBeGreaterThan(169);
  });

  it("VIS-50: by foods (the day's pasti) one part each; a picked one lit, the rest dimmed", () => {
    const p = macroRings(DAY, "foods", "b")[0]!;
    expect(p.parts.map((q) => [q.key, q.dim])).toEqual([
      ["a", true],
      ["b", false],
      ["planned", true],
    ]);
    // the foods' 110 g fill the macro's 110 g
    expect(p.parts[1]!.g1).toBe(110);
    // a macro no food holds falls back to its kinds, or one part
    expect(macroRings(DAY, "foods")[2]!.parts.map((q) => q.key)).toEqual(["all"]);
  });
});

describe("MacroBar (VIS-50; W-46 Q-208 (4)–(5))", () => {
  it("each slot as wide as its kcal: one px is the same kcal in every slot", () => {
    const rings = macroRings(DAY);
    const s = barSlots(rings, 304, 4);
    // room in kcal: protein max(130,169)×4, carbs 331×4, fat 86×9, fibre 0
    const kcalPerPx = (i: number, g: number, kpg: number) => (g * kpg) / s[i]!.w;
    expect(kcalPerPx(0, 169, 4)).toBeCloseTo(kcalPerPx(1, 331, 4), 1);
    expect(kcalPerPx(0, 169, 4)).toBeCloseTo(kcalPerPx(2, 86, 9), 1);
    expect(s[3]!.w).toBe(0);
    // the slots and their gaps fill the width
    expect(s[2]!.x + s[2]!.w).toBeCloseTo(304 - 4, 0);
  });

  it("the morph starts on the ring and ends on the bar", () => {
    const ring = { cx: 20, cy: 20, R: 10, scale: 200 };
    const bar = { x: 100, y: 5, k: 0.5 };
    const at0 = morphPath(0, 50, ring, bar, 0, 0, 2);
    const at1 = morphPath(0, 50, ring, bar, 1, 0, 2);
    const [x0, y0] = onRing(20, 20, 10, 0);
    const [x1, y1] = onRing(20, 20, 10, 0.25);
    expect(at0).toBe(`M${x0} ${y0} L${x1} ${y1}`);
    expect(at1).toBe("M100 5 L125 5");
  });
});
