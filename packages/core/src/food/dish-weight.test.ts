// A dish weighed once cooked, its water worked out by hand (W-159, Q-699 (a), FD-74).
import { describe, expect, it } from "vitest";
import { item, line } from "../day/test-day";
import type { DayLine } from "../day/timeline";
import { oddWeight, plateOf } from "./dish-weight";
import { foodWater } from "./water";

const foods = new Map<string, Record<string, string>>([
  ["potato", { water: "80", group: "tubers" }],
  ["peel", { water: "80", group: "tubers", edible: "90" }],
  ["meat", { water: "70", group: "meat" }],
  ["pasta", { water: "10", group: "grains_refined" }],
  ["dried", { water: "20", group: "veg" }],
  ["bread", { group: "grains_refined" }],
]);
const of = (name: string, quantity: string, values: Record<string, string> = {}) =>
  line(name, quantity, values, { itemId: name });
const grams = (
  lines: DayLine[],
  w: { cookedGrams?: string; cookedFrom?: string },
  servings = "1",
) =>
  foodWater([item("meal", { lines, values: { ...w, servings } })], foods).litres * 1000;
const at = (cooked: number, from: number) => ({
  cookedGrams: String(cooked),
  cookedFrom: String(from),
});

describe("the water left in a dish weighed cooked (FD-74)", () => {
  it("its foods' water less the weight lost, by what is on the plate", () => {
    // 480 + 280 g of water; 1000 g became 800: 200 g went
    const lines = [of("potato", "600"), of("meat", "400")];
    expect(grams(lines, at(800, 1000))).toBeCloseTo(560, 6);
    expect(grams(lines, at(800, 1000), "0.5")).toBeCloseTo(280, 6);
    expect(grams(lines, {})).toBeCloseTo(760, 6);
  });
  it("a line's own cottura is not counted again", () => {
    const fried = { "stato.inPadella": "1" };
    const lines = [of("potato", "600", fried), of("meat", "400")];
    // unweighed, the pan's yield: 600 × 36 % gone
    expect(grams(lines, {})).toBeCloseTo(760 - 216, 6);
    expect(grams(lines, at(800, 1000))).toBeCloseTo(560, 6);
    // its cottura had left none to read: the food's own 20 g is what went in
    expect(grams([of("dried", "100", fried)], {})).toBe(0);
    expect(grams([of("dried", "100", fried)], at(90, 100))).toBeCloseTo(10, 6);
  });
  it("the peel's weight is no water lost", () => {
    // 1000 g weighed, 900 eaten with 720 of water, 800 cooked
    expect(grams([of("peel", "1000")], at(800, 1000))).toBeCloseTo(620, 6);
    const boiled = { "stato.parteEdibile": "90", "stato.lessato": "1" };
    expect(grams([of("peel", "1000", boiled)], at(800, 1000))).toBeCloseTo(620, 6);
  });
  it("a dish that took up water holds more; one that lost all it had, none", () => {
    expect(grams([of("pasta", "100")], at(236, 100))).toBeCloseTo(146, 6);
    expect(grams([of("pasta", "100")], at(50, 100))).toBe(0);
  });
  it("a food with no value is still missing, its dish's others counted", () => {
    const lines = [of("potato", "600"), of("bread", "100")];
    const got = foodWater([item("meal", { lines, values: at(650, 700) })], foods);
    expect(got.missing).toEqual(["bread"]);
    expect(got.litres * 1000).toBeCloseTo(430, 6);
  });
  it("a line changed since: the same share lost", () => {
    const lines = [of("potato", "300"), of("meat", "200")];
    expect(plateOf({ values: at(800, 1000), lines })).toBe(400);
    expect(grams(lines, at(800, 1000))).toBeCloseTo(280, 6);
  });
  it("a line with no food has no weight of its own: «× n», as before", () => {
    const lines = [of("potato", "300"), line("Stima", "100")];
    expect(plateOf({ values: at(800, 1000), lines })).toBeNull();
    expect(grams(lines, at(800, 1000))).toBeCloseTo(240, 6);
  });
});

it("a weight no food could come to is odd: ten times more, or ten times less", () => {
  const odd = (g: number) => oddWeight({ grams: g, from: 1000 });
  expect([98, 400, 980, 2400, 9800].map(odd)).toEqual([true, true, false, false, true]);
});
