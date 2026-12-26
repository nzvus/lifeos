/**
 * core/food/meal.ts — a meal's lines from the composer (V-04), checked: each
 * names a choice the server read (`readFoodChoices`) and a quantity; the
 * line keeps that choice's values per 100 as its snapshot (ADR-0007) and
 * its name at logging. The meal's own fields (role, time, status) are
 * checked as any entry's (core/entries `checkEntry`).
 */
import type { CheckedLine } from "../entries";
import {
  ESTIMATE_FIELDS,
  MEAL_ESTIMATE_GRAMS,
  mealEstimateFits,
  type EstimateField,
} from "./meal-estimate";
export { ESTIMATE_FIELDS, type EstimateField };
import { weighed, type FoodChoice, type RecipeChoice } from "./choices";
import { lineTotals } from "./totals";

export type LineInput = { key: string; quantity: string };
export type LineError = "unknown" | "quantity" | "too_much";
export type LinesError = "empty" | "too_many";

const QUANTITY = /^\d+([.,]\d{1,2})?$/; // the column keeps 2 decimals
const MAX_QUANTITY = 5000;
const MAX_LINES = 40;

export function checkMealLines(
  lines: readonly LineInput[],
  choices: ReadonlyMap<string, FoodChoice>,
):
  | { ok: true; lines: CheckedLine[] }
  | { ok: false; lines?: LinesError; at: Record<number, LineError> } {
  if (lines.length === 0) return { ok: false, lines: "empty", at: {} };
  if (lines.length > MAX_LINES) return { ok: false, lines: "too_many", at: {} };
  const at: Record<number, LineError> = {};
  const out: CheckedLine[] = [];
  lines.forEach((l, i) => {
    const c = choices.get(l.key);
    const q = l.quantity.trim().replace(",", ".");
    if (!c) at[i] = "unknown";
    else if (!QUANTITY.test(q) || Number(q) <= 0) at[i] = "quantity";
    else if (Number(q) > MAX_QUANTITY) at[i] = "too_much";
    else
      out.push({
        itemId: c.foodId,
        productId: c.productId,
        name: c.name,
        quantity: q,
        unit: c.unit,
        // per 100 g as he weighed it (FD-09)
        per100: weighed(c),
      });
  });
  return Object.keys(at).length > 0 ? { ok: false, at } : { ok: true, lines: out };
}

/**
 * A meal saved as a day's lines (pure; the one way for a tap and for the Piano, Q-410 (a)):
 * each at its saved amount, on the pack its ingredient names (Q-302 (a)), and beside them each
 * line's preset preps — the writer (`onUsualBrand`) turns its snapshot into «as eaten after
 * them» (FD-96). A stima it holds × k is a line of its totals, with no food (W-56): the voce is
 * then an estimate. Null when a part is no longer a valid line.
 */
export function recipeLines(
  r: Pick<RecipeChoice, "parts">,
  choices: ReadonlyMap<string, FoodChoice>,
): { lines: CheckedLine[]; stati: (readonly string[] | undefined)[] } | null {
  const weighed = r.parts.filter((p) => !p.mealEstimate);
  const checked = checkMealLines(
    weighed.map((p) => ({ key: p.key, quantity: p.quantity })),
    choices,
  );
  if (!checked.ok && (weighed.length > 0 || r.parts.length === 0)) return null;
  const foods = checked.ok ? [...checked.lines] : [];
  return {
    lines: r.parts.map((p) => {
      if (p.mealEstimate)
        return mealEstimateLine(p.mealEstimate.name, p.mealEstimate.per100, p.quantity);
      const l = foods.shift()!;
      return p.format ? { ...l, formatId: p.format } : l;
    }),
    stati: r.parts.map((p) => p.stati),
  };
}

/** A stima as a voce's line: no food, its totals the values per 100 of its 100 g (FOOD-41). */
export const mealEstimateLine = (
  name: string,
  per100: Record<string, string>,
  quantity = String(MEAL_ESTIMATE_GRAMS),
): CheckedLine => ({ itemId: null, productId: null, name, quantity, unit: "g", per100 });

export type EstimateError = "required" | "number" | "too_much";
/** An estimate's confidence, as v1's estimated meals were converted. */
export const ESTIMATE_CONFIDENCE = "0.60";

/**
 * Typed totals as the meal's one line (migration.md): no food, 100 g, the
 * totals as its values per 100, so every sum reads it like any line. Kcal
 * are needed; the rest is optional and a field left empty stays unknown
 * (absent), never 0 (ledger FOOD-25, FOOD-41); all at most 4 decimals, as stored: one
 * opened again and left is itself.
 */
export function checkEstimate(
  typed: Partial<Record<EstimateField, string>>,
  name: string,
):
  | { ok: true; line: CheckedLine }
  | { ok: false; at: Partial<Record<EstimateField, EstimateError>> } {
  const at: Partial<Record<EstimateField, EstimateError>> = {};
  const per100: Record<string, string> = {};
  for (const f of ESTIMATE_FIELDS) {
    const raw = (typed[f] ?? "").trim().replace(",", ".");
    if (raw === "") {
      if (f === "kcal") at[f] = "required";
      continue;
    }
    if (!/^\d+(\.\d{1,4})?$/.test(raw)) at[f] = "number";
    else if (!mealEstimateFits(f, Number(raw))) at[f] = "too_much";
    else per100[f] = raw;
  }
  if (Object.keys(at).length > 0) return { ok: false, at };
  return {
    ok: true,
    line: mealEstimateLine(name.trim() || "Stima", per100),
  };
}

/**
 * A logged meal typed as an estimate (the one line `checkEstimate` makes,
 * no food): its name and totals, to open it again as typed. A converted
 * meal marked estimated but made of foods is not one: it opens with them.
 */
export function typedEstimate(
  values: Record<string, unknown>,
  lines: readonly {
    itemId: string | null;
    name: string;
    quantity: string;
    values: Record<string, string>;
  }[],
): { name: string; totals: Partial<Record<EstimateField, string>> } | null {
  const [l] = lines;
  if (values["estimated"] !== true || lines.length !== 1 || !l || l.itemId !== null)
    return null;
  const sums = lineTotals([{ quantity: l.quantity, values: l.values }]);
  const totals: Partial<Record<EstimateField, string>> = {};
  for (const f of ESTIMATE_FIELDS) if (sums[f] !== undefined) totals[f] = sums[f];
  return { name: l.name, totals };
}
