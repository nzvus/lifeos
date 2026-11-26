import { describe, expect, it } from "vitest";
import { mealBox, withWhy } from "./meal-box";
import type { FoodChoice, RecipeChoice } from "@/core/food/choices";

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
    // the marca's price: 20 cents per 100 g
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
