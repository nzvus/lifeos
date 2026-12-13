import { describe, expect, it } from "vitest";
import type { FoodChoice } from "@lifeos/core/food/choices";
import { collapseBrands } from "./LinePicks";

const c = (key: string, brand: string | null): FoodChoice => ({
  key,
  foodId: key.split(":")[0]!,
  productId: key.includes(":") ? key.split(":")[1]! : null,
  name: "Passata di pomodoro",
  brand,
  unit: "g",
  per100: {},
  uses: 0,
  lastQty: null,
});

describe("the composer's family picks (ADR-0060)", () => {
  it("a food with brands shows once, a brand only when named", () => {
    const found = [c("p", null), c("p:m", "Mutti"), c("p:c", "Cirio")];
    expect(collapseBrands(found, "passata").map((x) => x.key)).toEqual(["p"]);
    expect(collapseBrands(found, "passata mutti").map((x) => x.key)).toEqual([
      "p",
      "p:m",
    ]);
  });
});
