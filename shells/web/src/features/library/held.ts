/**
 * features/library/held.ts — a meal's lines for its box in the Library (MOD-23, ADR-0065;
 * Q-630 (a)): the meals it holds, each a line × k, then its own foods. Pure.
 */
import type { RecipeChoice } from "@lifeos/core/food/choices";
import { changedFrom, oddWeight } from "@lifeos/core/food/dish-weight";
import { MEAL_ESTIMATE_GRAMS, mealEstimateKey } from "@lifeos/core/food/meal-estimate";
import type { MealInBox } from "./library";

export type IngredientLine = {
  key: string;
  quantity: number;
  format?: string;
  /** Its preset preps (Q-410 (a)). */
  stati?: string[];
  /** The marca it stores, no longer offered (`RecipeChoice`). */
  gone?: string;
};

/**
 * Which stored line it is, as the writers find it (`lineAsShown`): its food and the marca it
 * stores, a gone one too — two lines shown as one plain food are two (W-260).
 */
export const lineAt = (p: Pick<IngredientLine, "key" | "gone">): string =>
  p.gone ? p.key + ":" + p.gone : p.key;
/** A meal held as a line, with the foods it brings, × its multiplier. */
export type HeldMeal = { id: string; name: string; k: number; foods: IngredientLine[] };

/**
 * A meal's foods split by where they come from: each held meal's foods × k, then its own — what
 * is left once theirs are taken out. A held meal not among `recipes` (gone) brings nothing here:
 * its foods stay in the meal's own, never lost from sight.
 */
export function heldAndOwn(
  recipe: RecipeChoice,
  recipes: readonly RecipeChoice[],
): { held: HeldMeal[]; own: IngredientLine[] } {
  const left = new Map(recipe.parts.map((p) => [lineAt(p), Number(p.quantity)]));
  const held = (recipe.parents ?? []).flatMap(({ id, k }) => {
    const meal = recipes.find((r) => r.recipeId === id);
    if (!meal) return [];
    // a stima brings itself: one line of its totals (W-56)
    const brings: RecipeChoice["parts"] = meal.estimate
      ? [{ key: mealEstimateKey(id), quantity: String(MEAL_ESTIMATE_GRAMS) }]
      : meal.parts;
    const foods = brings.map((p) => ({
      key: p.key,
      quantity: +(Number(p.quantity) * k).toFixed(1),
      ...(p.stati ? { stati: p.stati } : {}),
    }));
    // the exact amount, not the one shown: 0,05 g of rounding is no food of its own
    for (const p of brings)
      left.set(lineAt(p), (left.get(lineAt(p)) ?? 0) - Number(p.quantity) * k);
    return [{ id, name: meal.name, k, foods }];
  });
  const own = recipe.parts.flatMap((p) => {
    const q = left.get(lineAt(p)) ?? 0;
    return q > 0.005
      ? [
          {
            key: p.key,
            quantity: +q.toFixed(2),
            ...(p.format ? { format: p.format } : {}),
            ...(p.stati ? { stati: p.stati } : {}),
            ...(p.gone ? { gone: p.gone } : {}),
          },
        ]
      : [];
  });
  return { held, own };
}

/**
 * Each line's own name, whatever brand is on it: its food, and which of that food's lines it is. A
 * pick changes a line's key, not this; two lines never share one.
 */
export function lineIds(lines: readonly { key: string }[]): string[] {
  const seen = new Map<string, number>();
  return lines.map(({ key }) => {
    const food = key.split(":")[0]!;
    const n = seen.get(food) ?? 0;
    seen.set(food, n + 1);
    return food + "#" + n;
  });
}

/** What some foods cost in cents, each at its price per 100; one with none is left out. */
export const foodsCents = (
  foods: readonly { quantity: number; centsPer100?: number }[],
): number => foods.reduce((n, f) => n + (f.quantity * (f.centsPer100 ?? 0)) / 100, 0);

/** The meals that hold this one, at any depth: putting one of them inside it would loop. */
export function holdersOf(id: string, recipes: readonly RecipeChoice[]): Set<string> {
  const out = new Set<string>();
  const walk = (at: string) => {
    for (const r of recipes)
      if (!out.has(r.recipeId) && r.parents?.some((p) => p.id === at)) {
        out.add(r.recipeId);
        walk(r.recipeId);
      }
  };
  walk(id);
  return out;
}

/**
 * A ricetta's cooked weight for its box (W-159): none for one with no foods, or with a typed pasto among
 * them, whose grams are no weight.
 */
export function weighsOf(r: RecipeChoice): Pick<MealInBox, "weighs"> {
  const raw = r.parts.reduce((n, p) => n + Number(p.quantity), 0);
  if (r.estimate || !(raw > 0) || r.parts.some((p) => p.mealEstimate)) return {};
  const w = r.cooked;
  return {
    weighs: {
      ...{ grams: w?.grams ?? null, raw },
      ...(w && changedFrom(w, raw) ? { changed: true } : {}),
      ...(w && oddWeight(w) ? { odd: true } : {}),
    },
  };
}
