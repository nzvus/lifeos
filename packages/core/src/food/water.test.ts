import { describe, expect, it } from "vitest";
import { item, line } from "../day/test-day";
import type { DayItem, DayLine } from "../day/timeline";
import { foodWater } from "./water";

const of = (name: string, quantity: string) => line(name, quantity, {}, { itemId: name });
const meal = (lines: DayLine[], over: Partial<DayItem> = {}) =>
  item("meal", { lines, ...over });
const foods = new Map<string, Record<string, string>>([
  ["apple", { water: "85", group: "fruit" }],
  ["clementine", { water: "87", group: "fruit", edible: "77" }],
  ["oil", { water: "0", group: "oils" }],
  ["bread", { group: "grains_refined" }],
]);

describe("the water in the food (FD-71)", () => {
  it("grams eaten × its water, the peel left out, by the porzioni; planned meals bring none", () => {
    expect(foodWater([meal([of("apple", "200")])], foods).litres).toBeCloseTo(0.17);
    expect(foodWater([meal([of("clementine", "100")])], foods).litres).toBeCloseTo(
      0.06699,
    );
    const two = meal([of("apple", "200")], { values: { servings: "2" } });
    expect(foodWater([two], foods).litres).toBeCloseTo(0.34);
    expect(
      foodWater([meal([of("apple", "200")], { status: "planned" })], foods).litres,
    ).toBe(0);
  });
  it("a food with no value is missing, once, never 0; a food that holds none is known", () => {
    const got = foodWater(
      [
        meal([of("bread", "80"), of("oil", "10"), of("apple", "100")]),
        meal([of("bread", "40"), line("Stima", "100")]),
      ],
      foods,
    );
    expect(got.litres).toBeCloseTo(0.085);
    expect(got.missing).toEqual(["bread", "Stima"]);
  });
});
