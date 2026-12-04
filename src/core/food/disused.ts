/**
 * core/food/disused.ts — which of his cibi and pasti salvati are «disusati» today (MOD-20,
 * Q-300 (a)), from the choices as read: a cibo's life is its own with its marche's; kept
 * whatever their use are the ingredients of a live pasto salvato (his W-65: «lascia… gli
 * ingredienti dei pasti»), a pasto that is a line of another (MOD-23), and what the caller
 * names (his preferiti). Pure; nothing is written.
 */
import {
  disused,
  lifeOf,
  preferredIds,
  USE_RULE,
  type Life,
  type UseRule,
} from "../catalog/disused";
import type { IsoDate } from "../engines/time";
import type { FoodChoice, RecipeChoice } from "./choices";

type Lived = Pick<FoodChoice, "key" | "foodId" | "life">;

/** Each cibo's life: its own with its marche's (the marca is where a line starts, MOD-51). */
function foodLives(foods: readonly Lived[]): Map<string, Life[]> {
  const lives = new Map<string, Life[]>();
  for (const f of foods)
    if (f.foodId && f.life) lives.set(f.foodId, [...(lives.get(f.foodId) ?? []), f.life]);
  return lives;
}

/**
 * The choice keys that are his preferiti by use (Q-313 (a)): the five cibi (assunzioni among
 * them) and the five pasti salvati logged on the most days of the last 28.
 */
export function preferredFood(
  foods: readonly Lived[],
  recipes: readonly Pick<RecipeChoice, "key" | "life">[],
  today: IsoDate,
  rule: UseRule = USE_RULE,
): Set<string> {
  return new Set([
    ...preferredIds(
      [...foodLives(foods)].map(([id, own]) => ({ id, life: lifeOf(own)! })),
      today,
      rule,
    ),
    ...preferredIds(
      recipes.map((r) => ({ id: r.key, ...(r.life ? { life: r.life } : {}) })),
      today,
      rule,
    ),
  ]);
}

/** The choice keys (a cibo's, a pasto's) that are disusati on `today`. */
export function disusedFood(
  foods: readonly Pick<FoodChoice, "key" | "foodId" | "life">[],
  recipes: readonly Pick<
    RecipeChoice,
    "key" | "recipeId" | "parts" | "parents" | "life"
  >[],
  today: IsoDate,
  /** Ids kept whatever their use (his preferiti). */
  keep: readonly string[] = [],
  rule: UseRule = USE_RULE,
): Set<string> {
  const kept = new Set(keep);
  for (const r of recipes) {
    // a part's key is its cibo's id, or «cibo:marca»
    for (const p of r.parts) kept.add(p.key.split(":")[0]!);
    for (const p of r.parents ?? []) kept.add(p.id);
  }
  const lives = foodLives(foods);
  const out = new Set<string>();
  for (const [id, own] of lives)
    if (disused(lifeOf(own)!, today, kept.has(id), rule)) out.add(id);
  for (const r of recipes)
    if (r.life && disused(r.life, today, kept.has(r.recipeId), rule)) out.add(r.key);
  return out;
}
