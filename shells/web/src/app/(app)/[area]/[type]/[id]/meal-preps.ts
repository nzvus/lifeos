"use server";
/**
 * A saved meal's foods with their preps, read when its box opens in the Library (Q-410 (a); W-10:
 * never for the whole list): by food, the day's own builder (`ciboStati`, PAT-113) judged as the
 * Library judges (`readJudgeRefs`, Q-291 (a)) — so a line's row of preps is the day's, tile by tile.
 */
import { readRecipeChoices } from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import type { PrepsOf } from "@/features/box/preps-row";
import { foodPreps } from "../../../oggi/day-brands";
import { readFoodsOnOpen } from "./library-read";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The meal among his live ones, his choices by key, and the Library's judge (lazy). */
async function readMeal(id: string) {
  if (!UUID.test(id)) return null;
  const { db, owner, today, choices, judge } = await readFoodsOnOpen();
  const meal = everyWay(await readRecipeChoices(db, owner, today, choices)).find(
    (r) => r.recipeId === id,
  );
  return meal
    ? { pasto: meal, by: new Map(choices.map((c) => [c.key, c])), judge }
    : null;
}

export async function mealPreps(id: string): Promise<Record<string, PrepsOf>> {
  const got = await readMeal(id);
  if (!got) return {};
  const { pasto: meal, by } = got;
  const foods = new Set(meal.parts.flatMap((p) => by.get(p.key)?.foodId ?? []));
  if (foods.size === 0) return {};
  const refs = await got.judge();
  const out: Record<string, PrepsOf> = {};
  for (const food of foods) {
    const choice = by.get(food);
    const preps = choice ? foodPreps(choice, refs) : null;
    if (preps) out[food] = preps;
  }
  return out;
}
