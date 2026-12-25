/**
 * core/food/meal-estimate.ts — what a stima carries (FD-92, W-56, W-55): a pasto with no ingredienti, its
 * totals typed. Every field a cibo is typed with but its NOVA (a cibo's, not a dish's): the label's,
 * the kinds, the micros (sodium read from the salt), its price. All are the whole stima's, held as
 * the values per 100 of a line of 100 g, so every sum reads it as a cibo's line (FOOD-41); a field
 * left out is unknown, never 0 (FD-06). Pure.
 */
import type { FoodChoice } from "./choices";
import { PRICE_FIELD } from "./cost";
import { GRAMS_FIELD, KIND_FIELDS, ownEstimates } from "./kinds";
import { MICRO_FIELDS } from "./micros";

/** The totals a person may type for a meal they cannot compose (migration.md "estimated"). */
export const ESTIMATE_FIELDS = [
  "kcal",
  "protein",
  "carbs",
  "sugars",
  "fat",
  "saturatedFat",
  "fibre",
  "salt",
] as const;
export type EstimateField = (typeof ESTIMATE_FIELDS)[number];

/**
 * What a rough food weighs, in grams, its portion's as its other numbers are (W-56): a value of its
 * own, never its line's quantity, so typing it moves no total.
 */
export { GRAMS_FIELD };
/**
 * The weight a rough food's one line says: typed, or, on an entry of the import, its quantity, which
 * was its real grams there and only there. Null: not known. Pure.
 */
export function lineGrams(
  l: { quantity: string; values: Readonly<Record<string, string>> },
  source: string,
): number | null {
  const per = l.values[GRAMS_FIELD];
  const q = Number(l.quantity);
  if (per !== undefined) return +((Number(per) * q) / 100).toFixed(2);
  return source === "import" && q > 0 && q !== MEAL_ESTIMATE_GRAMS ? q : null;
}

export const MEAL_ESTIMATE_FIELDS: readonly string[] = [
  ...ESTIMATE_FIELDS,
  ...KIND_FIELDS,
  ...MICRO_FIELDS.filter((m) => m !== "na"),
  PRICE_FIELD,
  GRAMS_FIELD,
];
const KNOWN = new Set(MEAL_ESTIMATE_FIELDS);
export const isMealEstimateField = (f: string): boolean => KNOWN.has(f);

/** The most one number of a stima may be: a slip of the finger is refused; no judgement (FD-08). */
const MAX: Record<string, number> = {
  kcal: 10_000,
  fibre: 500,
  salt: 100,
  [GRAMS_FIELD]: 10_000,
  // 1.000 €
  [PRICE_FIELD]: 100_000,
};
const MICROS = new Set(MICRO_FIELDS);
/** The most a stima's field can hold, one porzione of it: said when a number is over it. */
export const mealEstimateMax = (field: string): number =>
  MAX[field] ?? (MICROS.has(field) ? 100_000 : 1000);
/** A number a stima's field can hold. */
export const mealEstimateFits = (field: string, n: number): boolean =>
  isMealEstimateField(field) &&
  n <= mealEstimateMax(field) &&
  // nothing weighs nothing
  (field === GRAMS_FIELD ? n > 0 : n >= 0);

/** A whole stima, in the grams of its line. */
export const MEAL_ESTIMATE_GRAMS = 100;

/** The key of a saved stima where it stands among cibi: its row's in the lists. */
export const mealEstimateKey = (id: string): string => "recipe:" + id;

/** A saved stima as a cibo of 100 g: what a line × k of it is, wherever cibi are summed. */
export function mealEstimateFood(
  s: { key: string; name: string },
  totals: Record<string, string>,
): FoodChoice {
  const estimates = ownEstimates(totals);
  return {
    key: s.key,
    foodId: null,
    productId: null,
    name: s.name,
    brand: null,
    unit: "g",
    per100: totals,
    ...(estimates ? { estimates } : {}),
    uses: 0,
    lastQty: null,
  };
}
