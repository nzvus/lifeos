import { describe, expect, it } from "vitest";
import { againstBest, dishBox, mealBox, withWhy } from "./meal-box";
import type { FoodChoice, RecipeChoice, RecipeWay } from "@lifeos/core/food/choices";
import { saidByAll, waysMean } from "@lifeos/core/food/ways";

describe("a food voto's criteria say what «Come valutiamo» says (his §195, §241 (h))", () => {
  it("each known criterion gets its words; an unknown one stays as it is", () => {
    const s = withWhy({
      value: 57,
      parts: [
        { key: "satiety", score: 5, weight: 11 },
        { key: "nope", score: 1, weight: 1 },
      ],
    });
    expect((s.parts[0] as { why?: string }).why).toMatch(/fame/);
    expect(s.parts[1]).toEqual({ key: "nope", score: 1, weight: 1 });
    expect(s.value).toBe(57);
  });
});

describe("a pasto's cost uses the pack named on its line (his Q-53 (a))", () => {
  const rice: FoodChoice = {
    key: "r:l",
    foodId: "r",
    productId: "l",
    name: "Riso",
    brand: "Lidl",
    unit: "g",
    // the brand's price: 20 cents per 100 g
    per100: { kcal: "350", protein: "7", carbs: "78", fat: "1", cents: "20" },
    uses: 0,
    lastQty: null,
  };
  const by = new Map([[rice.key, rice]]);
  const refs = {
    targets: null,
    micros: [],
    estimates: new Map(),
    packCents: new Map([["kg", "40.00"]]),
  };
  const cost = (format?: string) => {
    const recipe: RecipeChoice = {
      key: "recipe:b",
      recipeId: "b",
      name: "Ciotola",
      parts: [{ key: "r:l", quantity: "200", ...(format ? { format } : {}) }],
      uses: 0,
    };
    return mealBox(recipe, by, refs as never).details.stats.find(
      (x) => x.label === "Costo",
    )?.value;
  };
  it("200 g at the marca's 20 c/100 g = 0,40 €; on its 1 kg pack at 40 c/100 g = 0,80 €", () => {
    expect(cost()).toBe("≈ 0,40 €");
    expect(cost("kg")).toBe("≈ 0,80 €");
  });
});

describe("each marca read against the best of the others (VIS-113)", () => {
  const m = (key: string, value: number | null, d: number) => ({
    key,
    name: key.toUpperCase(),
    data: 1,
    score: { value, parts: [{ key: "density", name: "densità", score: d }] },
  });
  it("the best other marca, its name and its criteria; one alone has none", () => {
    const r = againstBest([m("a", 70, 0.7), m("b", 80, 0.9), m("c", 60, 0.5)]);
    expect(r["a"]!.score!).toMatchObject({
      compare: { label: "B", value: 80, scores: { density: 0.9 } },
    });
    expect(r["b"]!.score!).toMatchObject({ compare: { label: "A", value: 70 } });
    expect(r["a"]!.data).toBe(1);
    expect("key" in r["a"]!).toBe(false);
    expect(againstBest([m("a", 70, 0.7)])["a"]!.score).not.toHaveProperty("compare");
  });
  it("a marca with no voto is never the one read against", () => {
    const r = againstBest([m("a", 70, 0.7), m("b", null, 0.9)]);
    expect(r["a"]!.score).not.toHaveProperty("compare");
  });
});

// Q-410 (a), FD-96: the Library reads a saved meal after each line's preset preps (totals = parts)
describe("a pasto read after its righe's preset stati (Q-410 (a), FD-96)", () => {
  const potatoes: FoodChoice = {
    key: "p",
    foodId: "p",
    productId: null,
    name: "Patate",
    brand: null,
    unit: "g",
    per100: { kcal: "80", protein: "2", carbs: "18", sugars: "1", fat: "0", fibre: "2" },
    edible: "80",
    drawing: { group: "tubers" },
    uses: 0,
    lastQty: null,
  };
  const by = new Map([[potatoes.key, potatoes]]);
  const refs = { targets: null, micros: [], estimates: new Map() };
  const box = (preps?: string[]) =>
    mealBox(
      {
        key: "recipe:b",
        recipeId: "b",
        name: "Purè",
        parts: [{ key: "p", quantity: "200", ...(preps ? { stati: preps } : {}) }],
        uses: 0,
      } satisfies RecipeChoice,
      by,
      refs as never,
    ).data;
  const grams = (d: ReturnType<typeof box>, key: string) =>
    d.macros.find((m) => m.key === key)!.v;
  it("cooked then kept cold: starch to fibre, fewer kcal; the share still applied once", () => {
    const raw = box();
    const kept = box(["parteEdibile", "lessato", "inFrigo"]);
    // as weighed: 200 g × 80 % eaten × 18 g / 100
    expect(grams(raw, "carbs")).toBeCloseTo(28.8, 3);
    const moved = grams(raw, "carbs") - grams(kept, "carbs");
    expect(moved).toBeGreaterThan(0);
    expect(grams(kept, "fiber")).toBeCloseTo(grams(raw, "fiber") + moved, 3);
    expect(raw.foods![0]!.kcal - kept.foods![0]!.kcal).toBeCloseTo(2 * moved, 3);
    // the pick a line has by itself changes nothing; one the chain refuses is left out
    expect(box(["parteEdibile"])).toEqual(raw);
    expect(box(["inFrigo"])).toEqual(raw);
  });
});

describe("a stima's box is a cibo's, the numbers the whole stima's (W-56)", () => {
  const micro = (m: string, value: number) => ({
    micro: m,
    value,
    unit: "mg",
    kind: "PRI",
  });
  const refs = {
    targets: { kcal: 2000, salt: 5 },
    micros: [micro("vitC", 80), micro("fe", 11)],
    estimates: new Map(),
    sources: new Map([["s", { vitC: "typed" }]]),
  } as never;
  const totals = { kcal: "600", protein: "20", vitC: "40", salt: "1" };
  const mealEstimate: RecipeChoice = {
    key: "recipe:s",
    recipeId: "s",
    name: "Panino",
    parts: [],
    uses: 0,
    estimate: totals,
  };
  const item = (d: ReturnType<typeof mealBox>["data"], k: string) =>
    d.micros!.groups.flatMap((g) => g.items).find((i) => i.key === k);
  it("what is typed is said with where it is from; the rest is unknown, never 0 (FD-06)", () => {
    const { data } = mealBox(mealEstimate, new Map(), refs);
    expect(data.kcal).toEqual({ v: 600 });
    expect(data.macros.map((m) => [m.key, m.v, !!m.unknown])).toEqual([
      ["protein", 20, false],
      ["carbs", 0, true],
      ["fat", 0, true],
      ["fiber", 0, true],
    ]);
    expect(data.limits!.find((l) => l.key === "salt")).toMatchObject({ v: 1 });
    expect(data.limits!.find((l) => l.key === "sat")).toMatchObject({ unknown: true });
    expect(item(data, "vitC")).toMatchObject({ v: 40, origin: "tuo" });
    expect(item(data, "fe")).toMatchObject({ unknown: true });
  });
  it("held × 2 by a pasto of cibi: summed, and what it does not say makes a floor", () => {
    const rice: FoodChoice = {
      key: "r",
      foodId: "r",
      productId: null,
      name: "Riso",
      brand: null,
      unit: "g",
      per100: { kcal: "350", protein: "7", carbs: "78", fat: "1" },
      uses: 0,
      lastQty: null,
    };
    const held = {
      ...rice,
      key: "recipe:s",
      foodId: null,
      name: "Panino",
      per100: totals,
      estimates: { vitC: "40" },
    };
    const dish: RecipeChoice = {
      ...mealEstimate,
      key: "recipe:p",
      recipeId: "p",
      parts: [
        { key: "r", quantity: "100" },
        { key: "recipe:s", quantity: "200", mealEstimate: held },
      ],
    };
    delete dish.estimate;
    const { data } = mealBox(dish, new Map([["r", rice]]), {
      ...(refs as object),
      estimates: new Map([["r", { fe: "2" }]]),
    } as never);
    expect(data.kcal).toEqual({ v: 1550 });
    const macro = (k: string) => data.macros.find((m) => m.key === k)!;
    expect(macro("protein")).toMatchObject({ v: 47 });
    expect(macro("protein").atLeast).toBeUndefined();
    expect(macro("carbs")).toMatchObject({ v: 78, atLeast: true });
    expect(item(data, "vitC")).toMatchObject({ v: 80 });
    expect(item(data, "vitC")!.atLeast).toBeUndefined();
    expect(item(data, "fe")).toMatchObject({ v: 2, atLeast: true });
  });
});

// F4 of the study 2026-12-25-one-food: what a typed ricetta does not say is never 0 in the dish
describe("a dish with a typed ricetta that lacks a number (FD-06, W-56)", () => {
  const typed = (id: string, estimate: Record<string, string>): RecipeWay => ({
    key: "recipe:" + id,
    recipeId: id,
    name: id,
    parts: [],
    uses: 1,
    weigh: 1,
    estimate,
  });
  const dish = (...ways: RecipeWay[]): RecipeChoice => ({
    ...ways[0]!,
    name: "Panino",
    ways,
  });
  const refs = { targets: null, micros: [], estimates: new Map() } as never;
  const macro = (d: RecipeChoice, k: string) =>
    dishBox(d, new Map(), refs).data.macros.find((m) => m.key === k)!;

  it("20 and not known: «≥ 10»; what both say is their mean, with no «≥»", () => {
    const d = dish(
      typed("a", { kcal: "600", protein: "20" }),
      typed("b", { kcal: "400" }),
    );
    expect(macro(d, "protein")).toMatchObject({ v: 10, atLeast: true });
    expect(dishBox(d, new Map(), refs).data.kcal ?? { v: 500 }).toMatchObject({ v: 500 });
    const both = dish(
      typed("a", { kcal: "600", protein: "20" }),
      typed("b", { kcal: "400", protein: "0" }),
    );
    expect(macro(both, "protein").v).toBe(10);
    expect(macro(both, "protein").atLeast).toBeUndefined();
  });
  it("its row says only what every ricetta says; one with no number has no part in it", () => {
    const of = (...ways: Record<string, number>[]) =>
      Object.keys(
        saidByAll(ways, waysMean(ways.map((values) => ({ weigh: 1, values })))),
      );
    expect(of({ kcal: 600, protein: 20 }, { kcal: 400 })).toEqual(["kcal"]);
    expect(of({ kcal: 600, protein: 20 }, {})).toEqual(["kcal", "protein"]);
  });
});
