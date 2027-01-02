// A cooked dish's numbers per 100 g (W-286 (2b), Q-693 (a)): the whole pot over its cooked weight; what
// one food does not say stays unsaid.
import { describe, expect, it } from "vitest";
import type { FoodChoice } from "./choices";
import { changedSince, cookedRows, per100Of, potOf, weighs } from "./cooked";

const choice = (key: string, per100: Record<string, number>, more = {}): FoodChoice => ({
  ...{ key, foodId: key, productId: null, name: key, brand: null, unit: "g" },
  per100: Object.fromEntries(Object.entries(per100).map(([f, v]) => [f, String(v)])),
  ...{ uses: 0, lastQty: null },
  ...more,
});
const texts = (x: Record<string, number | string>) =>
  Object.fromEntries(Object.entries(x).map(([f, v]) => [f, String(v)]));
const LABEL = {
  kcal: 200,
  protein: 20,
  carbs: 10,
  fat: 8,
  fibre: 2,
  salt: 1,
  cents: 100,
};
const MEAT = { protein_high: 20, carbs_free: 0, fe: 2, water: 60, group: "meat" };
const beef = choice("beef", { ...LABEL, nova: 1 });
const veg = choice("veg", { ...LABEL, kcal: 30, protein: 1, fat: 0, cents: 20, nova: 3 });
const pot = (
  foods: FoodChoice[],
  estimates: Record<string, Record<string, number | string>> = {},
  parts = foods.map((f) => ({ key: f.key, quantity: "500" })) as Parameters<
    typeof potOf
  >[0]["parts"],
) =>
  potOf(
    { parts },
    new Map(foods.map((f) => [f.key, f])),
    new Map(Object.entries(estimates).map(([k, v]) => [k, texts(v)])),
  );
const rows = (p: ReturnType<typeof pot>, grams: number) =>
  Object.fromEntries(cookedRows(p!, grams).map((r) => [r.field, Number(r.num)]));

describe("potOf and cookedRows: what 100 g of a cooked dish hold (W-286 (2b))", () => {
  it("is the whole pot × 100 ÷ its weight, price too, to four decimals", () => {
    const p = pot([beef, veg])!;
    expect(p.raw).toBe(1000);
    const per = rows(p, 700);
    expect(per).toMatchObject({ kcal: 164.2857, protein: 15, cents: 85.7143, nova: 3 });
    for (const f of ["kcal", "protein", "carbs", "fat", "fibre", "salt"])
      expect((per[f]! * 700) / 100).toBeCloseTo(p.sums[f]!, 2);
  });

  it("a number one food does not say is not said of the dish: never 0, never in part", () => {
    const bare = choice("bare", {});
    const p = pot([beef, bare], { beef: MEAT, bare: {} })!;
    expect(cookedRows(p, 700)).toEqual([]);
    const some = pot([beef, veg], { beef: MEAT, veg: { zn: 3 } })!;
    expect(rows(some, 700)).not.toHaveProperty("fe");
    expect(rows(some, 700)).not.toHaveProperty("zn");
    expect(rows(some, 700)).not.toHaveProperty("water");
    // sodium is the salt's
    expect(rows(pot([beef], { beef: { na: 5 } }), 400)).not.toHaveProperty("na");
  });

  it("a macro's kinds: shares when every food splits it, grams where one does not", () => {
    const whole = cookedRows(pot([beef], { beef: MEAT })!, 400);
    expect(whole.find((r) => r.field === "protein_high")).toEqual({
      ...{ field: "protein_high", num: "25", source: "cooked" },
    });
    const part = cookedRows(pot([beef, veg], { beef: MEAT, veg: {} })!, 700);
    expect(part.find((r) => r.field === "protein_high")).toEqual({
      ...{ field: "protein_high", num: "14.2857", source: "typed:cooked" },
    });
    // a kind said 0 by one, unsaid by the other, is not 0 of the dish
    expect(part.some((r) => r.field === "carbs_free")).toBe(false);
  });

  it("what it lost while it cooked is water; a pot lighter than its solids says none", () => {
    const p = pot([beef], { beef: MEAT })!;
    expect(rows(p, 400)["water"]).toBe(50);
    expect(rows(p, 600)["water"]).toBeCloseTo(66.6667, 4);
    expect(rows(p, 199)).not.toHaveProperty("water");
  });

  it("a line after its preset preps, and its own pack's price", () => {
    const spuds = choice("spuds", LABEL, { drawing: { group: "tubers" } });
    const at = (preps?: string[]) =>
      pot([spuds], { spuds: { vitC: 18.9, group: "tubers" } }, [
        { key: "spuds", quantity: "500", ...(preps ? { stati: preps } : {}) },
      ])!;
    const boiled = at(["lessato"]);
    expect(boiled.raw).toBe(500);
    // boiled, a tuber keeps 75 % of its vitamin C (`states.test.ts`)
    expect(boiled.sums["vitC"]! / at().sums["vitC"]!).toBeCloseTo(0.75, 9);
    const priced = potOf(
      { parts: [{ key: "beef", quantity: "500", format: "pack" }] },
      new Map([["beef", beef]]),
      new Map(),
      new Map([["pack", 300]]),
    )!;
    expect(rows(priced, 500)["cents"]).toBe(300);
  });

  it("the alcohol of a cooked dish is not said, its EPA+DHA is (FD-65)", () => {
    const wine = { alcohol: 10, caffeine: 1 };
    const p = pot([beef, veg], { beef: { epa_dha: 700 }, veg: wine })!;
    expect(rows(p, 500)).toMatchObject({ epa_dha: 700, caffeine: 1 });
    expect(rows(p, 500)).not.toHaveProperty("alcohol");
  });

  it("its group is that of most of its energy; no foods, or a rough one, is no pot", () => {
    const g = pot([veg, beef], { veg: { group: "veg" }, beef: { group: "meat" } })!;
    expect(g.group).toBe("meat");
    expect(pot([])).toBeNull();
    expect(potOf({ parts: [], estimate: {} }, new Map(), new Map())).toBeNull();
  });
});

describe("weighs: a weight that can hold the dish", () => {
  const p = pot([beef])!;
  it("refuses none, 0, less than none, and 100 g of over 100 g of macros", () => {
    for (const n of [null, 0, -5, NaN, 199, 60_000]) expect(weighs(p, n)).toBe(false);
    for (const n of [200, 200.5, 400, 900]) expect(weighs(p, n)).toBe(true);
  });
  it("with no macro known, its energy alone: never over pure fat's", () => {
    const only = pot([choice("x", { kcal: 900 })])!;
    expect(weighs(only, 400)).toBe(false);
    expect(weighs(only, 500)).toBe(true);
  });
});

describe("changedSince: a number still worked out from it that today's would not give", () => {
  const p = pot([beef], { beef: MEAT })!;
  const stored = cookedRows(p, 400);
  it("the same ricetta: no; the last decimal may fall either way", () => {
    expect(changedSince(stored, p, 400)).toBe(false);
  });
  it("one vitamin moved: yes; one typed since is not compared", () => {
    const now = pot([beef], { beef: { ...MEAT, fe: 3 } });
    expect(changedSince(stored, now, 400)).toBe(true);
    const typed = stored.filter((r) => r.field !== "fe");
    expect(changedSince(typed, now, 400)).toBe(false);
  });
  it("a number it gave and gives no more, or no foods left: yes", () => {
    expect(changedSince(stored, pot([beef]), 400)).toBe(true);
    expect(changedSince(stored, null, 400)).toBe(true);
  });
  it("the preview's 100 g are the rows'", () => {
    expect(per100Of(p, 400).sums["kcal"]).toBe(Number(rows(p, 400)["kcal"]));
  });
});
