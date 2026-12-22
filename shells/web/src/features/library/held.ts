/**
 * features/library/held.ts — a meal's lines for its box in the Library (MOD-23, ADR-0065;
 * Q-630 (a)): the meals it holds, each a line × k, then its own foods. Pure.
 */
import type { RecipeChoice } from "@lifeos/core/food/choices";

export type IngredientLine = {
  key: string;
  quantity: number;
  format?: string;
  /** Its preset preps (Q-410 (a)). */
  stati?: string[];
};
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
  const left = new Map(recipe.parts.map((p) => [p.key, Number(p.quantity)]));
  const held = (recipe.parents ?? []).flatMap(({ id, k }) => {
    const meal = recipes.find((r) => r.recipeId === id);
    if (!meal) return [];
    const foods = meal.parts.map((p) => ({
      key: p.key,
      quantity: +(Number(p.quantity) * k).toFixed(1),
      ...(p.stati ? { stati: p.stati } : {}),
    }));
    // the exact amount, not the one shown: 0,05 g of rounding is no food of its own
    for (const p of meal.parts)
      left.set(p.key, (left.get(p.key) ?? 0) - Number(p.quantity) * k);
    return [{ id, name: meal.name, k, foods }];
  });
  const own = recipe.parts.flatMap((p) => {
    const q = left.get(p.key) ?? 0;
    return q > 0.005
      ? [
          {
            key: p.key,
            quantity: +q.toFixed(1),
            ...(p.format ? { format: p.format } : {}),
            ...(p.stati ? { stati: p.stati } : {}),
          },
        ]
      : [];
  });
  return { held, own };
}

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
