import { describe, expect, it } from "vitest";
import { lineTotals } from "./totals";
import { scaled } from "./turn-line";

describe("a meal's totals", () => {
  it("sums value × quantity / 100 per line, exactly, times the servings", () => {
    const lines = [
      { quantity: "80", values: { kcal: "372", protein: "13.5" } },
      { quantity: "30.5", values: { kcal: "250" } },
    ];
    expect(lineTotals(lines)).toEqual({ kcal: "373.85", protein: "10.8" });
    expect(lineTotals(lines, "0.5")).toEqual({ kcal: "186.925", protein: "5.4" });
  });

  it("is empty with no lines, and never a float error", () => {
    expect(lineTotals([])).toEqual({});
    expect(
      lineTotals([
        { quantity: "10", values: { x: "0.1" } },
        { quantity: "10", values: { x: "0.2" } },
      ]),
    ).toEqual({ x: "0.03" });
  });

  it("carried to a weight by «Tipo», the same amount, whatever the weight (FD-92)", () => {
    for (let g = 5; g <= 1500; g += 7.5)
      for (const kcal of ["533", "0.07", "61.25", "1204.5"]) {
        const values = { kcal: scaled(kcal, 100 / g), grams: "100" };
        expect(
          lineTotals([{ quantity: String(g), values }])["kcal"],
          `${kcal} in ${g}`,
        ).toBe(kcal);
      }
    // one of a food, with no weight of its own, stays exact
    expect(lineTotals([{ quantity: "170", values: { kcal: "313.5294" } }])).toEqual({
      kcal: "532.99998",
    });
  });
});
