// What each ricetta is called beside its dish (`wayLabels`; Q-695 (a), W-159): what it alone has, else
// what it alone goes without.
import { describe, expect, it } from "vitest";
import { wayLabels } from "./ways";

const food = (name: string, quantity = 100) => ({ id: name, name, quantity, unit: "g" });
const labels = (...ways: [name: string, foods: string[]][]) => [
  ...wayLabels(
    "Porridge alla mela",
    ways.map(([name, foods], i) => ({
      ...{ id: String(i), name },
      foods: foods.map((f) => food(f)),
    })),
  ).values(),
];
const DISH = "Porridge alla mela";

describe("a ricetta that differs by one food (Q-695 (a))", () => {
  it("«Senza …» on the one without, never the pasto's name again", () => {
    expect(
      labels(
        [DISH, ["Avena", "Mela"]],
        ["Con le mandorle", ["Avena", "Mela", "Mandorle"]],
      ),
    ).toEqual(["Senza mandorle", "Con le mandorle"]);
  });

  it("one of three: only what all the others have", () => {
    expect(
      labels(
        [DISH, ["Avena", "Noci"]],
        ["Con miele", ["Avena", "Mandorle", "Miele", "Noci"]],
        ["Con uva", ["Avena", "Mandorle", "Uva"]],
      ),
    ).toEqual(["Senza mandorle", "Con miele", "Con uva"]);
    // «Mandorle» is not in every other one: nothing it alone goes without
    expect(
      labels([DISH, ["Avena"]], ["Ricco", ["Avena", "Mandorle"]], ["Base", ["Avena"]]),
    ).toEqual([DISH, "Ricco", "Base"]);
  });

  it("a food of its own says more than one it lacks", () => {
    expect(labels([DISH, ["Avena", "Pera"]], ["Mele", ["Avena", "Mela"]])).toEqual([
      "Pera",
      "Mele",
    ]);
  });

  it("no two alike, an acronym as it is written", () => {
    expect(labels([DISH, ["Avena"]], [DISH + " 2", ["Avena", "TVP"]])).toEqual([
      "Senza TVP",
      "TVP",
    ]);
  });
});
