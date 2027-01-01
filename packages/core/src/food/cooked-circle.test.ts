// What a pasto's «+» never offers through a cooked dish (W-286 (2b), MOD-23).
import { describe, expect, it } from "vitest";
import { holdCooked } from "./cooked-circle";

const meal = (recipeId: string, foods: string[], held: string[] = []) => ({
  recipeId,
  parts: foods.map((key) => ({ key, quantity: "1" })),
  parents: held.map((id) => ({ id, k: 1 })),
});

describe("holdCooked: the foods and pasti that would close a circle", () => {
  const meals = [
    meal("ragu", ["beef:brand"], ["base"]),
    meal("base", ["onion"]),
    meal("lasagne", ["cookedRagu", "pasta"]),
    meal("salad", ["onion"]),
  ];
  const cooked = new Map([
    ["cookedRagu", { recipeId: "ragu" }],
    ["cookedLasagne", { recipeId: "lasagne" }],
  ]);
  it("the food of its own ricetta, what holds it, and so on up", () => {
    const up = ["cookedRagu", "cookedLasagne", "lasagne"];
    expect(holdCooked("ragu", meals, cooked).sort()).toEqual([...up].sort());
    expect(holdCooked("base", meals, cooked).sort()).toEqual([...up, "ragu"].sort());
    expect(holdCooked("lasagne", meals, cooked)).toEqual(["cookedLasagne"]);
    expect(holdCooked("salad", meals, cooked)).toEqual([]);
  });
  it("nothing where no dish was cooked", () => {
    expect(holdCooked("ragu", meals, new Map())).toEqual([]);
  });
});
