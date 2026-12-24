import { describe, expect, it } from "vitest";
import { packSize } from "./pack-size";

describe("a new pack's size, as typed (door-7)", () => {
  it.each([
    ["1 kg", 1000],
    ["1.000 g", 1000],
    ["1.000", 1000],
    ["1.000\u00a0g", 1000],
    ["1.5 kg", 1500],
    ["1,5 kg", 1500],
    ["1.250 kg", 1250],
    ["1,5", 1.5],
    ["1.5", 1.5],
    ["12,5 g", 12.5],
    ["1.234,5 g", 1234.5],
    ["500", 500],
    ["500g", 500],
    ["500 G", 500],
    ["500 gr", 500],
    ["500 grammi", 500],
  ])("«%s» of a pack in g is %d", (typed, g) => expect(packSize(typed, "g")).toBe(g));
  it.each([
    ["1 l", 1000],
    ["1,5 L", 1500],
    ["33 cl", 330],
    ["1.500 ml", 1500],
    ["750", 750],
  ])("«%s» of a pack in ml is %d", (typed, ml) => expect(packSize(typed, "ml")).toBe(ml));
  it("what is not one size, or not of its unit, is refused, never guessed", () => {
    for (const bad of [
      "",
      "0",
      "grande",
      "1 l",
      "1.5.2",
      "2 x 125 g",
      "1 lb",
      "-5",
      "1e21",
    ])
      expect(packSize(bad, "g"), bad).toBeNull();
    expect(packSize("1 kg", "ml")).toBeNull();
  });
});
