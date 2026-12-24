import { describe, expect, it } from "vitest";
import { againstBest, mealBox, withWhy } from "./meal-box";
import type { FoodChoice, RecipeChoice } from "@lifeos/core/food/choices";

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
    // the brand's price: 20 cents per 100 g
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

describe("each marca read against the best of the others (VIS-113)", () => {
  const m = (key: string, value: number | null, d: number) => ({
    key,
    name: key.toUpperCase(),
    data: 1,
    score: { value, parts: [{ key: "density", name: "densità", score: d }] },
  });
  it("the best other marca, its name and its criteria; one alone has none", () => {
    const r = againstBest([m("a", 70, 0.7), m("b", 80, 0.9), m("c", 60, 0.5)]);
    expect(r["a"]!.score!).toMatchObject({
      compare: { label: "B", value: 80, scores: { density: 0.9 } },
    });
    expect(r["b"]!.score!).toMatchObject({ compare: { label: "A", value: 70 } });
    expect(r["a"]!.data).toBe(1);
    expect("key" in r["a"]!).toBe(false);
    expect(againstBest([m("a", 70, 0.7)])["a"]!.score).not.toHaveProperty("compare");
  });
  it("a marca with no voto is never the one read against", () => {
    const r = againstBest([m("a", 70, 0.7), m("b", null, 0.9)]);
    expect(r["a"]!.score).not.toHaveProperty("compare");
  });
});

// Q-410 (a), FD-96: the Library reads a saved meal after each line's preset preps (totals = parts)
describe("a pasto read after its righe's preset stati (Q-410 (a), FD-96)", () => {
  const potatoes: FoodChoice = {
    key: "p",
    foodId: "p",
    productId: null,
    name: "Patate",
    brand: null,
    unit: "g",
    per100: { kcal: "80", protein: "2", carbs: "18", sugars: "1", fat: "0", fibre: "2" },
    edible: "80",
    drawing: { group: "tubers" },
    uses: 0,
    lastQty: null,
  };
  const by = new Map([[potatoes.key, potatoes]]);
  const refs = { targets: null, micros: [], estimates: new Map() };
  const box = (preps?: string[]) =>
    mealBox(
      {
        key: "recipe:b",
        recipeId: "b",
        name: "Purè",
        parts: [{ key: "p", quantity: "200", ...(preps ? { stati: preps } : {}) }],
        uses: 0,
      } satisfies RecipeChoice,
      by,
      refs as never,
    ).data;
  const grams = (d: ReturnType<typeof box>, key: string) =>
    d.macros.find((m) => m.key === key)!.v;
  it("cooked then kept cold: starch to fibre, fewer kcal; the share still applied once", () => {
    const raw = box();
    const kept = box(["parteEdibile", "lessato", "inFrigo"]);
    // as weighed: 200 g × 80 % eaten × 18 g / 100
    expect(grams(raw, "carbs")).toBeCloseTo(28.8, 3);
    const moved = grams(raw, "carbs") - grams(kept, "carbs");
    expect(moved).toBeGreaterThan(0);
    expect(grams(kept, "fiber")).toBeCloseTo(grams(raw, "fiber") + moved, 3);
    expect(raw.foods![0]!.kcal - kept.foods![0]!.kcal).toBeCloseTo(2 * moved, 3);
    // the pick a line has by itself changes nothing; one the chain refuses is left out
    expect(box(["parteEdibile"])).toEqual(raw);
    expect(box(["inFrigo"])).toEqual(raw);
  });
});
