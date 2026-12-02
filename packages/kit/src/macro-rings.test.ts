import { describe, expect, it } from "vitest";
import { bandSlots, macroRings, morphPath, onRing, zoneStrip } from "./macro-rings";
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

describe("MacroRings: the previsto and the limits (VIS-22, FD-34, FD-33; Q-242 (a), Q-243 (a))", () => {
  it("planned grams: a hatched part after the eaten, the number eaten + planned, `ahead` said", () => {
    const p = macroRings(DAY)[0]!;
    expect(p.ahead).toBe(20);
    expect(p.v).toBe(130);
    expect(p.parts.at(-1)).toMatchObject({
      key: "planned",
      planned: true,
      g0: 110,
      g1: 130,
    });
  });
  it("zuccheri ride on carbs, saturi on fat, with the planned; none on the others", () => {
    const r = macroRings({
      ...DAY,
      limits: [
        { key: "sugars", v: 40, planned: 15, t: 50 },
        { key: "sat", v: 12, t: 22 },
        { key: "salt", v: 3, t: 5 },
      ],
    });
    expect(r.map((x) => x.limit)).toEqual([
      null,
      { key: "sugars", v: 55, t: 50 },
      { key: "sat", v: 12, t: 22 },
      null,
    ]);
  });
  it("a limit's week mean rides with it, for the arc's tick (FD-36, Q-254 (a))", () => {
    const r = macroRings({
      ...DAY,
      limits: [{ key: "sugars", v: 40, t: 50, mean: 62, meanDays: 5 }],
    });
    expect(r[1]!.limit).toEqual({ key: "sugars", v: 40, t: 50, mean: 62 });
  });
});

describe("MacroBar (VIS-50, VIS-52; W-46 round 9, Q-212, Q-214)", () => {
  it("round 9: each piece as wide as the kcal of its eaten or its range's top; none under 11 %", () => {
    const rings = macroRings(DAY);
    const s = bandSlots(rings, 309, 3);
    // spans in grams, 4 % to spare: protein max(130,169), carbs 331, fat 86; fibre empty → 1 g
    expect(s.map((x) => x.g)).toEqual([175.76, 344.24, 89.44, 1]);
    // fibre is held at 11 % of the 300 px free; the others share the rest by kcal
    expect(s[3]!.w).toBe(33);
    const kcalPerPx = (i: number, kpg: number) => (s[i]!.g * kpg) / s[i]!.w;
    expect(kcalPerPx(0, 4)).toBeCloseTo(kcalPerPx(1, 4), 2);
    expect(kcalPerPx(0, 4)).toBeCloseTo(kcalPerPx(2, 9), 2);
    // the pieces and their gaps fill the width (rounded to 0,01 px); px per gram inside each
    expect(s[3]!.x + s[3]!.w).toBeCloseTo(309, 2);
    expect(s[1]!.k * s[1]!.g).toBeCloseTo(s[1]!.w, 2);
  });

  it("VIS-52: the zones ruler is the piece's bottom strip, the stretch the value is in on", () => {
    // carbs: 235 g in a piece of 344 g, zones 0 fair · 248 good · 331 fair
    const z = zoneStrip(DAY.macros[1]!.zones, 235, 344);
    expect(z.map((x) => [x.level, x.on])).toEqual([
      ["fair", true],
      ["good", false],
      ["fair", false],
    ]);
    expect(z.reduce((a, x) => a + x.w, 0)).toBeCloseTo(1, 2);
    // a zone past the piece's end is cut; the last stretch holds a value past every edge
    expect(zoneStrip(DAY.macros[1]!.zones, 400, 300).map((x) => x.on)).toEqual([
      false,
      true,
    ]);
    expect(zoneStrip(undefined, 10, 20)).toEqual([]);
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
