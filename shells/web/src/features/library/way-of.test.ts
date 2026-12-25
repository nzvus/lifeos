import { describe, expect, it } from "vitest";
import { toldApart } from "./way-of";

describe("the names of the join's list, on a narrow phone (W-159)", () => {
  const names = ["Insalata di riso", "Insalata di riso 2", "Insalata di riso 3"];
  it("two that begin alike are cut in the middle: the end that differs is seen", () => {
    expect(names.map((n) => toldApart(n, names))).toEqual([
      "Insalata di riso",
      "Insalata… 2",
      "Insalata… 3",
    ]);
    const two = ["Pasta al forno con zucca", "Pasta al forno con speck"];
    expect(two.map((n) => toldApart(n, two))).toEqual(["Pasta… zucca", "Pasta… speck"]);
  });
  it("a short one, and one that differs early, stay whole", () => {
    const all = ["Toast 1", "Toast 2", "Riso, pollo e zucchine", "Riso, uova e zucchine"];
    expect(all.map((n) => toldApart(n, all))).toEqual(all);
  });
});
