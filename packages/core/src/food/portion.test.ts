import { describe, expect, it } from "vitest";
import { levelAt } from "../engines/targets";
import { portionOf, portionScore, usualShares, type PortionContext } from "./portion";

/** FD-55, MOD-64: a meal's ranges are the day's ranges × its share of the day. */
const day: PortionContext = {
  kcal: 2000,
  weightKg: 80,
  hardDay: false,
  usual: 0.3,
  roles: 4,
  others: 1400,
  open: 0,
  main: true,
  afterSession: false,
  beforeSession: false,
  nearBed: false,
};
const of = (c: Partial<PortionContext>) => portionOf({ ...day, ...c })!;
const edges = (zones: { from: number }[]) => zones.map((z) => Math.round(z.from));

describe("usualShares (FD-55, MOD-51): the median share of the day by ruolo", () => {
  const rows = [
    ...["2026-11-01", "2026-11-02", "2026-11-03"].flatMap((d, i) => [
      { day: d, role: "lunch", kcal: 500 + 100 * i },
      { day: d, role: "dinner", kcal: 1500 - 100 * i },
    ]),
    // a half-logged day never counts
    { day: "2026-11-04", role: "lunch", kcal: 900 },
    // nor the day itself, nor a day after it
    { day: "2026-11-05", role: "lunch", kcal: 2000 },
  ];
  it("from three days up, of the days before it with ≥ 1 200 kcal", () => {
    expect(usualShares(rows, "2026-11-05")).toEqual({ lunch: 0.3, dinner: 0.7 });
  });
  it("fewer than three days: no share for that ruolo", () => {
    expect(usualShares(rows, "2026-11-03")).toEqual({});
  });
  it("a pasto with no ruolo counts in the day's total, not as a ruolo", () => {
    const r = [...rows, { day: "2026-11-01", role: null, kcal: 500 }];
    // 1 Nov: lunch 500 of 2 500
    expect(usualShares(r, "2026-11-05")["lunch"]).toBe(0.3);
    expect(usualShares(r, "2026-11-05")["dinner"]).toBe(0.65);
  });
});

describe("portionOf (FD-55): the centre", () => {
  it("what the day's other pasti left, when it is near his usual share", () => {
    const p = of({});
    expect(p.centre).toBe(600);
    expect(p.moved).toEqual([]);
    expect(edges(p.ranges.kcal.zones)).toEqual([0, 360, 510, 690, 840]);
  });
  it("after an excess the range moves down, never under 0,75 × his usual share (Q-74)", () => {
    expect(of({ others: 1500 }).centre).toBe(500);
    expect(of({ others: 1650 }).centre).toBe(450);
    expect(of({ others: 2600 }).centre).toBe(450);
    expect(of({ others: 2600 }).moved).toContain("others");
  });
  it("after too little it moves up, never over 1,5 × his usual share", () => {
    expect(of({ others: 500 }).centre).toBe(900);
  });
  it("a day still going: what is left is shared with the ruoli still to come", () => {
    // 2 000 − 500 = 1 500 left, his 30 % against 45 % still open → 600
    expect(of({ others: 500, open: 0.45 }).centre).toBeCloseTo(600, 9);
  });
  it("without history: an equal part of the day's ruoli", () => {
    const p = of({ usual: null, others: 1500 });
    expect(p.learnt).toBe(false);
    expect(p.centre).toBe(500);
  });
  it("near bed: at most a fifth of the day", () => {
    const p = of({ others: 1000, nearBed: true });
    expect(p.centre).toBe(400);
    expect(p.moved).toContain("bed");
  });
  it("no target, no porzione", () => {
    expect(portionOf({ ...day, kcal: 0 })).toBeNull();
  });
});

describe("portionOf (FD-55): the macros' ranges and their context", () => {
  it("each macro: the day's zones × the pasto's share of the day", () => {
    const p = of({ main: false });
    // fat 20–35 % of 2 000 kcal = 44–78 g a day, × 0,3
    expect(levelAt(13, p.ranges.fat)).toBe("fair");
    expect(levelAt(14, p.ranges.fat)).toBe("good");
    expect(levelAt(24, p.ranges.fat)).toBe("fair");
    // protein 1,6 g/kg × 80 × 0,3 = 38,4 g; more is never a fault of one meal
    expect(levelAt(38, p.ranges.protein)).toBe("fair");
    expect(levelAt(39, p.ranges.protein)).toBe("good");
    expect(levelAt(120, p.ranges.protein)).toBe("good");
    expect(levelAt(300, p.ranges.fibre)).toBe("good");
  });
  it("a main pasto never asks less than 0,25 g/kg of protein (FD-35)", () => {
    const small = of({ usual: 0.1, others: 1800 });
    // 1,6 × 80 × 0,1 = 12,8 g → 20 g
    expect(levelAt(19, small.ranges.protein)).toBe("fair");
    expect(levelAt(20, small.ranges.protein)).toBe("good");
    expect(of({ usual: 0.1, others: 1800, main: false }).moved).toEqual([]);
  });
  it("within 2 h after a sessione: 0,3 g/kg (FD-12)", () => {
    const p = of({ usual: 0.1, others: 1800, afterSession: true });
    expect(levelAt(23, p.ranges.protein)).toBe("fair");
    expect(levelAt(24, p.ranges.protein)).toBe("good");
    expect(p.moved).toEqual(["afterSession"]);
  });
  it("a sessione 1–3 h after it: at least 0,5 g/kg of carbs, good to 1 g/kg (FD-12)", () => {
    const p = of({ usual: 0.1, others: 1800, main: false, beforeSession: true });
    expect(levelAt(39, p.ranges.carbs)).toBe("fair");
    expect(levelAt(40, p.ranges.carbs)).toBe("good");
    expect(levelAt(79, p.ranges.carbs)).toBe("good");
    expect(p.moved).toEqual(["beforeSession"]);
  });
  it("a day with a sessione: the carbs floor of FD-31, never past 45 % of the energy", () => {
    // 3 × 80 = 240 g > 45 % of 2 000 kcal = 225 g: the cap decides on both
    expect(of({ hardDay: true }).ranges.carbs).toEqual(of({}).ranges.carbs);
    const big = { kcal: 4000, others: 2800 };
    // 3 × 80 = 240 g on a plain day, 5 × 80 = 400 g on a hard one, × 0,3
    expect(levelAt(100, of(big).ranges.carbs)).toBe("good");
    expect(levelAt(100, of({ ...big, hardDay: true }).ranges.carbs)).toBe("fair");
  });
});

describe("portionScore (FD-55): the mean of the five zone scores", () => {
  const p = of({ main: false });
  it("inside every range: 1", () => {
    expect(
      portionScore({ kcal: 600, protein: 45, carbs: 80, fat: 18, fibre: 9 }, p),
    ).toBe(1);
  });
  it("his example: after an excess, the small pasto that corrects is not judged badly", () => {
    const got = { kcal: 350, protein: 30, carbs: 40, fat: 9, fibre: 6 };
    const after = portionOf({ ...day, main: false, others: 1650 })!;
    expect(portionScore(got, after)).toBeGreaterThan(portionScore(got, p));
    // in the score's top band (≥ 70); with the floor at 0,75 its kcal read «a bit under» (Q-74)
    expect(portionScore(got, after)).toBeGreaterThan(0.7);
  });
});
