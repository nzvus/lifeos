// W-246: a thing says one kcal wherever it is drawn — the label's (FD-07), summed over its lines (FD-50),
// never what its macros make (FD-08 only marks that) — in the row, the sort, the box and the chip.
import { describe, expect, it } from "vitest";
import { energyL1 } from "@lifeos/kit";
import type { FoodChoice, RecipeChoice } from "@lifeos/core/food/choices";
import { waysMean } from "@lifeos/core/food/ways";
import { brandFace, brandOptions } from "@/features/box/brand-choice";
import { headValue, recipeRows, sortValue } from "@/features/library/library";
import { wayFace } from "@/features/library/ways";
import { dishBox, linesData } from "./meal-box";

const refs = { targets: null, micros: [], estimates: new Map() } as never;
const food = (key: string, per100: Record<string, string>): FoodChoice => ({
  key,
  foodId: key,
  productId: null,
  name: key,
  brand: null,
  unit: "g",
  per100,
  uses: 0,
  lastQty: null,
});
// labels off their macros: 4P + 4C + 9G + 2F is 398 and 84, not 350 and 100
const FOODS = [
  food("a", { kcal: "350", protein: "10", carbs: "70", fat: "8", fibre: "3" }),
  food("b", { kcal: "100", protein: "2", carbs: "18", fat: "0", fibre: "2" }),
  {
    ...food("Patate", {
      kcal: "100",
      protein: "2",
      carbs: "18",
      sugars: "1",
      fat: "0",
      fibre: "2",
    }),
    edible: "80",
    drawing: { group: "tubers" },
  },
];
const by = new Map(FOODS.map((f) => [f.key, f]));
const meal = (parts: RecipeChoice["parts"], more: Partial<RecipeChoice> = {}) =>
  ({
    key: "recipe:m",
    recipeId: "m",
    name: "m",
    parts,
    uses: 0,
    ...more,
  }) as RecipeChoice;
const PARTS = [
  { key: "a", quantity: "100" },
  { key: "b", quantity: "150" },
];

/** The row's text, the sort's number, the box's text and the chip's, for a pasto. */
function said(m: RecipeChoice) {
  const row = recipeRows([m], FOODS)[0]!;
  const { data } = dishBox(m, by, refs);
  return {
    row: headValue(row, "kcal", "meals"),
    sort: Math.round(sortValue(row, "kcal")!),
    box: energyL1(data)!.short,
    chip: wayFace({ meal: { data } } as never).values![0],
  };
}

describe("a pasto says one kcal everywhere (W-246)", () => {
  const all = (kcal: number) => ({
    row: kcal + "\u00a0kcal",
    sort: kcal,
    box: kcal + "\u00a0kcal",
    chip: kcal + "\u00a0kcal",
  });
  it("the sum of its lines' own kcal", () => {
    expect(said(meal(PARTS))).toEqual(all(500));
  });
  it("a stima's typed kcal", () => {
    const estimate = { kcal: "640", protein: "20", carbs: "50", fat: "10" };
    expect(said(meal([], { estimate }))).toEqual(all(640));
  });
  it("a line with a preset counts after it, in the row too (Q-410 (a))", () => {
    const m = meal([
      { key: "Patate", quantity: "1000", stati: ["parteEdibile", "lessato", "inFrigo"] },
    ]);
    const s = said(m);
    expect(s.sort).toBeLessThan(800);
    expect(s).toEqual(all(s.sort));
  });
  it("a dish of two ricette: the mean of the rows is the box's", () => {
    const ways = [
      { ...meal(PARTS), weigh: 3 },
      { ...meal([PARTS[0]!]), recipeId: "n", weigh: 1 },
    ];
    const mean = waysMean(
      recipeRows(ways, FOODS).map((r, i) => ({
        weigh: ways[i]!.weigh,
        values: r.values,
      })),
    );
    const { data } = dishBox({ ...meal(PARTS), ways } as RecipeChoice, by, refs);
    expect(data.kcal!.v).toBeCloseTo(mean["kcal"]!, 2);
  });
  it("a kcal no line carries is never 0: the macros' (FD-06)", () => {
    const c = food("c", { protein: "10", carbs: "10" });
    const { data } = dishBox(
      meal([{ key: "c", quantity: "100" }]),
      new Map([["c", c]]),
      refs,
    );
    expect(data.kcal).toBeUndefined();
    expect(energyL1(data)!.short).toBe("80\u00a0kcal");
  });
});

describe("a food and its marche too (W-246)", () => {
  const LABEL = { kcal: 350, protein: 10, carbs: 70, fat: 8, fibre: 3 };
  it("a marca's chip, in the Elenco and under a line, says its box's kcal: the label's", () => {
    const data = linesData([{ key: "a", quantity: "100" }], by, refs, {}, true);
    const box = energyL1(data)!.short;
    expect(box).toBe("350\u00a0kcal");
    expect(brandFace(LABEL, []).values).toEqual([box]);
    const line = brandOptions(
      { marche: [{ id: "m", name: "M", values: LABEL, packs: [] }] },
      "m|",
      "g",
    );
    expect(line.at(-1)!.face!.values).toEqual([box]);
  });
  it("no kcal on the label: the macros', on both", () => {
    expect(brandFace({ protein: 10, carbs: 10 }, []).values).toEqual(["80\u00a0kcal"]);
  });
});
