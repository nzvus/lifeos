import { describe, expect, it } from "vitest";
import type { RecipeChoice } from "@lifeos/core/food/choices";
import { heldAndOwn, holdersOf, lineIds } from "./held";
import { mealFoods, mealPrice } from "./MealIngredients";

const meal = (
  id: string,
  parts: [string, string][],
  extra: Partial<RecipeChoice> = {},
): RecipeChoice => ({
  key: "recipe:" + id,
  recipeId: id,
  name: id,
  parts: parts.map(([key, quantity]) => ({ key, quantity })),
  uses: 0,
  ...extra,
});
const gelato = meal("Gelato", [
  ["milk", "400"],
  ["whey", "15"],
]);

describe("heldAndOwn (MOD-23, Q-630 (a)): a pasto inside a pasto is a line, × k", () => {
  it("the held pasto with its foods × k, then what is the pasto's own", () => {
    const double = meal(
      "Doppio",
      [
        ["milk", "850"],
        ["whey", "30"],
        ["nut", "20"],
      ],
      { parents: [{ id: "Gelato", k: 2 }] },
    );
    expect(heldAndOwn(double, [gelato, double])).toEqual({
      held: [
        {
          id: "Gelato",
          name: "Gelato",
          k: 2,
          foods: [
            { key: "milk", quantity: 800 },
            { key: "whey", quantity: 30 },
          ],
        },
      ],
      own: [
        { key: "milk", quantity: 50 },
        { key: "nut", quantity: 20 },
      ],
    });
  });
  it("the same foods with no line stored is no kin: all its own (W-159)", () => {
    const pistachio = meal("Pistacchio", [
      ["milk", "400"],
      ["whey", "15"],
      ["pistachio", "40"],
    ]);
    const g = heldAndOwn(pistachio, [gelato, pistachio]);
    expect(g.held).toEqual([]);
    expect(g.own.map((f) => f.key)).toEqual(["milk", "whey", "pistachio"]);
  });
  it("a held pasto that is gone: its foods stay in sight, the pasto's own", () => {
    const orphan = meal("Orfano", [["milk", "400"]], { parents: [{ id: "x", k: 1 }] });
    expect(heldAndOwn(orphan, [orphan])).toEqual({
      held: [],
      own: [{ key: "milk", quantity: 400 }],
    });
  });
});

describe("holdersOf (MOD-23): never a loop offered in the search", () => {
  it("every pasto that holds it, at any depth", () => {
    const mid = meal("mid", [], { parents: [{ id: "Gelato", k: 1 }] });
    const top = meal("top", [], { parents: [{ id: "mid", k: 1 }] });
    const all = [gelato, mid, top];
    expect([...holdersOf("Gelato", all)]).toEqual(["mid", "top"]);
    expect([...holdersOf("top", all)]).toEqual([]);
  });
});

describe("mealFoods (his §172): each food once, whatever line it comes from", () => {
  const f = (key: string, quantity: number, centsPer100?: number) => ({
    key,
    name: key,
    brand: null,
    quantity,
    unit: "g",
    ...(centsPer100 ? { centsPer100 } : {}),
  });
  const groups = {
    held: [
      { id: "a", name: "A", k: 1, foods: [f("milk", 200, 100), f("whey", 15)] },
      { id: "b", name: "B", k: 2, foods: [f("milk", 100, 100)] },
    ],
    own: [f("milk", 50, 100), f("nut", 20, 200)],
  };
  it("sums a food that comes from two held pasti and from the pasto itself", () => {
    expect(mealFoods(groups).map((x) => [x.key, x.quantity])).toEqual([
      ["milk", 350],
      ["whey", 15],
      ["nut", 20],
    ]);
  });
  it("the price counts what the held pasti bring too (Q-237 (a))", () => {
    expect(mealPrice(groups)).toMatchObject({ v: "≈ 3,90\u00a0€", w: "1 senza prezzo" });
  });
});

describe("a line keeps its place when its brand changes (Q-411)", () => {
  it("named by its food and its turn, never by the brand on it; two lines never the same", () => {
    const at = (...keys: string[]) => lineIds(keys.map((key) => ({ key })));
    expect(at("latte:a", "pere")).toEqual(at("latte:b", "pere"));
    expect(at("latte:a", "pere")).toEqual(at("latte", "pere"));
    // the same food on two lines, one of them picked again
    const two = at("latte:a", "latte:b", "pere");
    expect(new Set(two).size).toBe(3);
    expect(at("latte:c", "latte:b", "pere")).toEqual(two);
  });
});

describe("a stima held (W-56)", () => {
  it("is one line of its totals × k: its price counts, nothing is left as the pasto's own", () => {
    const mealEstimate = meal("Dolce", [], { estimate: { kcal: "400", cents: "300" } });
    const whole = meal(
      "Pranzo",
      [
        ["recipe:Dolce", "200"],
        ["rice", "80"],
      ],
      { parents: [{ id: "Dolce", k: 2 }] },
    );
    expect(heldAndOwn(whole, [mealEstimate, whole])).toEqual({
      held: [
        {
          id: "Dolce",
          name: "Dolce",
          k: 2,
          foods: [{ key: "recipe:Dolce", quantity: 200 }],
        },
      ],
      own: [{ key: "rice", quantity: 80 }],
    });
  });
});
