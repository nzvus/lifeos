/**
 * core/food/disused.ts — which of his foods and meals saved are «disusati» today (MOD-20,
 * Q-300 (a)), from the choices as read: a food's life is its own with its brands's; kept
 * whatever their use are the ingredients of a live meal saved (his W-65: «lascia… gli
 * ingredienti dei pasti»), a meal that is a line of another (MOD-23), and what the caller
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
import { isOffered, type FoodChoice, type RecipeChoice } from "./choices";

type Lived = Pick<FoodChoice, "key" | "foodId" | "life" | "archived">;

/** Each food's life: its own with its brands's (the brand is where a line starts, MOD-51). */
function foodLives(foods: readonly Lived[]): Map<string, Life[]> {
  const lives = new Map<string, Life[]>();
  for (const f of foods)
    if (f.foodId && f.life) lives.set(f.foodId, [...(lives.get(f.foodId) ?? []), f.life]);
  return lives;
}

/**
 * The choice keys that are his preferiti by use (Q-313 (a)): the five foods (intakes among
 * them) and the five meals saved logged on the most days of the last 28.
 */
export function preferredFood(
  foods: readonly Lived[],
  recipes: readonly Pick<RecipeChoice, "key" | "life">[],
  today: IsoDate,
  rule: UseRule = USE_RULE,
): Set<string> {
  return new Set([
    ...preferredIds(
      [...foodLives(foods.filter(isOffered))].map(([id, own]) => ({
        id,
        life: lifeOf(own)!,
      })),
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

/** The choice keys (a food's, a meal's) that are disusati on `today`. */
export function disusedFood(
  foods: readonly Pick<FoodChoice, "key" | "foodId" | "life">[],
  recipes: readonly Pick<
    RecipeChoice,
    "key" | "recipeId" | "parts" | "parents" | "life" | "ways"
  >[],
  today: IsoDate,
  /** Ids kept whatever their use (his preferiti). */
  keep: readonly string[] = [],
  rule: UseRule = USE_RULE,
): Set<string> {
  const kept = new Set(keep);
  for (const r of recipes.flatMap(
    (x): readonly Pick<RecipeChoice, "recipeId" | "parts" | "parents">[] => x.ways ?? [x],
  )) {
    // a part's key is its food's id, or «cibo:marca»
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
