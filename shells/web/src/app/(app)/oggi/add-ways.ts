/**
 * The ricette of each dish that has more than one, as the add says them (MOD-21, Q-695 (a)): by the
 * thing's key, its dish and its name beside it. Pure.
 */
import type { FoodChoice, RecipeChoice } from "@lifeos/core/food/choices";
import { wayLabels } from "@lifeos/core/food/ways";
import { itemKey } from "@lifeos/core/things";
import type { AddThing } from "@/features/add/things-view";

export function waysSaid(
  recipes: readonly RecipeChoice[],
  choices: readonly FoodChoice[],
): ReadonlyMap<string, NonNullable<AddThing["way"]>> {
  const by = new Map(choices.map((c) => [c.key, c]));
  return new Map(
    recipes.flatMap(({ name, recipeId: of, ways = [] }) => {
      if (ways.length < 2) return [];
      const labels = wayLabels(
        name,
        ways.map((w) => ({
          id: w.recipeId,
          name: w.name,
          foods: w.parts.map((p) => ({
            id: p.key.split(":")[0]!,
            name: by.get(p.key)?.name ?? "",
            quantity: Number(p.quantity),
            unit: by.get(p.key)?.unit ?? "",
          })),
        })),
      );
      return [...labels].map(([id, label]) => [itemKey(id), { of, label }] as const);
    }),
  );
}
