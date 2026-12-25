/**
 * features/day/floors.ts — what a stima does not say: the day's macros, limits and micros it has no
 * number for are floors (FD-06, W-56): «≥», judged only once past their mark, in the drawing and in
 * the voto. Pure.
 */
import type { DayItem } from "@lifeos/core/day";
import { typedEstimate } from "@lifeos/core/food/meal";
import type { NutrientsData } from "@lifeos/kit";

/** Whether a voce is a stima, its one line typed (FD-92). */
export const isMealEstimate = (i: DayItem) => typedEstimate(i.values, i.lines) !== null;

/** Whether some pasto of the day, done or planned, is a line with no cibo that lacks a field. */
export function unsaid(meals: readonly DayItem[]): (field: string) => boolean {
  const bare = meals
    .filter((i) => i.status === "done" || i.status === "planned")
    .flatMap((i) => {
      const estimate = isMealEstimate(i);
      return i.lines.filter(
        (l) =>
          !l.itemId &&
          !l.productId &&
          // a line of no energy says nothing of a meal; one whose energy is not known may be any
          (Number(l.values["kcal"] ?? 0) > 0 ||
            (estimate && l.values["kcal"] === undefined)),
      );
    });
  return (field) => bare.some((l) => l.values[field] === undefined);
}

/** A sum some pasto lacks: a floor. */
export const floorOf = (lacks: boolean) => (lacks ? { atLeast: true as const } : {});

/** The day's micros, each one a stima does not say a floor. */
export function floors(
  m: NonNullable<NutrientsData["micros"]>,
  lacks: (field: string) => boolean,
): NonNullable<NutrientsData["micros"]> {
  return {
    ...m,
    groups: m.groups.map((g) => ({
      ...g,
      items: g.items.map((x) =>
        x.key && lacks(x.key === "na" ? "salt" : x.key) ? { ...x, atLeast: true } : x,
      ),
    })),
  };
}
