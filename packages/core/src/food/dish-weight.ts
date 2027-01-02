/**
 * core/food/dish-weight.ts — a dish weighed once cooked (W-159, Q-699 (a), FD-74): the weight of the whole
 * dish as its lines make it, one «× 1», with what those lines weighed as they went in. Typed on the
 * ricetta (`weigh-dish.ts`), copied on each voce made from it, which reads its own from then on (ADR-0007):
 * weighed again, no voce moves. A line changed since, the dish is taken to lose the same share. Pure.
 */
import { COOKED_FROM, COOKED_WEIGHT } from "./cooked-source";
import { PREPS } from "./states";

export type DishWeight = {
  /** The whole dish once cooked, in grams. */
  grams: number;
  /** Its foods as they went in, in grams. */
  from: number;
};
export const DISH_WEIGHT_FIELDS = [COOKED_WEIGHT, COOKED_FROM] as const;

/** The weight some stored values say; none where one of the two is not a number above 0. */
export function dishWeight(
  values: Readonly<Record<string, unknown>>,
): DishWeight | undefined {
  const grams = Number(values[COOKED_WEIGHT] ?? NaN);
  const from = Number(values[COOKED_FROM] ?? NaN);
  return grams > 0 && from > 0 ? { grams, from } : undefined;
}

/** The same as the rows of a ricetta or a voce; none for a dish not weighed. */
export const weightRows = (w: DishWeight | undefined) =>
  w
    ? [
        { field: COOKED_WEIGHT, num: String(w.grams) },
        { field: COOKED_FROM, num: String(w.from) },
      ]
    : [];

/** The whole dish now, its foods weighing `raw` as they go in. */
export const wholeNow = (w: DishWeight, raw: number): number => (w.grams * raw) / w.from;
/** Whether its foods weigh something else since it was weighed. */
export const changedFrom = (w: DishWeight, raw: number): boolean =>
  Math.abs(w.from - raw) >= 0.01;

/**
 * What one «× 1» of a voce weighs cooked; null: not weighed, or a line of it has no food, whose grams
 * are no weight (`meal-estimate.ts`).
 */
export function plateOf(i: {
  values: Readonly<Record<string, unknown>>;
  lines: readonly { itemId: string | null; quantity: string }[];
}): number | null {
  const w = dishWeight(i.values);
  if (!w || i.lines.some((l) => l.itemId === null)) return null;
  const raw = i.lines.reduce((n, l) => n + Number(l.quantity), 0);
  return raw > 0 ? wholeNow(w, raw) : null;
}

/** The least and the most one food of 100 g weighs cooked, of all the cotture measured (CREA). */
const YIELDS = PREPS.flatMap((p) => Object.values(p.yieldG ?? {}));
const [LEAST, MOST] = [Math.min(...YIELDS) / 100, Math.max(...YIELDS) / 100];
/** Out of what any one food does: a weight to look at again, never refused (FD-08). */
export const oddWeight = (w: DishWeight): boolean =>
  w.grams < w.from * LEAST || w.grams > w.from * MOST;
