/**
 * features/day/floors.ts — what a stima does not say: the day's micros it has no number for are
 * floors (FD-06, W-56). Pure.
 */
import type { DayItem } from "@lifeos/core/day";
import { typedEstimate } from "@lifeos/core/food/meal";
import type { NutrientsData } from "@lifeos/kit";

/** Whether a voce is a stima, its one line typed (FD-92). */
export const isMealEstimate = (i: DayItem) => typedEstimate(i.values, i.lines) !== null;

/**
 * The day's micros with a stima among its pasti: each one it does not say is a floor, «≥», not
 * judged short (FD-06, W-56).
 */
export function floors(
  m: NonNullable<NutrientsData["micros"]>,
  meals: readonly DayItem[],
): NonNullable<NutrientsData["micros"]> {
  const bare = meals
    .filter((i) => i.status === "done" || i.status === "planned")
    .flatMap((i) => i.lines)
    .filter((l) => !l.itemId && !l.productId && Number(l.values["kcal"] ?? 0) > 0);
  if (bare.length === 0) return m;
  const lacks = (k: string) =>
    bare.some((l) => l.values[k === "na" ? "salt" : k] === undefined);
  return {
    ...m,
    groups: m.groups.map((g) => ({
      ...g,
      items: g.items.map((x) => (x.key && lacks(x.key) ? { ...x, atLeast: true } : x)),
    })),
  };
}
