/**
 * core/food/portion-day.ts — a meal's «porzione» read from its day (FD-55, MOD-64): the meals
 * of its ruolo are one part (as FD-54 counts them), the day's other meals — done and planned,
 * before and after (his «indipendentemente dalla temporalità», Q-70 (a)) — are what is taken,
 * a session near it and the hour of bed are its context. Pure: the day is the caller's.
 */
import { withoutKept } from "../band/items";
import type { DayItem, FoodTargets } from "../day";
import { plannedCarbs } from "../engines/targets/ranges";
import { lineTotals } from "./totals";
import { portionOf, portionScore, type Amounts, type Portion } from "./portion";
import { partOf } from "../kinds/signals";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const mealPart = partOf("kcal_eaten", "meals");
const nightPart = partOf("night_sleep");
const sessionPart = partOf("sessions_done");

/** FD-10's bounds: a ruolo may still come while its window is open (the day's minute). */
const ROLE_END: Record<string, number> = {
  breakfast: 11 * 60,
  lunch: 15 * 60,
  snack: 18 * 60 + 30,
  dinner: 28 * 60,
};
const BED = 23 * 60 + 30;

const live = (i: DayItem) => i.status === "done" || i.status === "planned";
const partKey = (m: DayItem) => m.subcategory ?? m.id;

export function mealAmounts(meals: readonly DayItem[]): Amounts {
  const out: Amounts = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
  for (const m of meals) {
    const servings =
      typeof m.values["servings"] === "string" ? m.values["servings"] : null;
    const t = lineTotals(m.lines, servings);
    for (const k of Object.keys(out) as (keyof Amounts)[]) out[k] += Number(t[k] ?? 0);
  }
  return out;
}

/** A day with a session fatta or prevista: FD-31's carbs floor (Q-71 (a)). */
export const hardDay = (items: readonly DayItem[]) =>
  items.some((i) => sessionPart(i) && live(i));

export type MealPortion = { portion: Portion; got: Amounts; score: number };

export function mealPortion(
  meal: DayItem,
  items: readonly DayItem[],
  targets: FoodTargets | null,
  weightKg: number | null,
  /** His usual share by ruolo (`usualShares`). */
  usual: Readonly<Record<string, number>>,
  /** The minute now while the day is going; null for a day that is over. */
  now: number | null,
): MealPortion | null {
  if (!mealPart(meal) || !live(meal) || !targets || !(targets.kcal > 0)) return null;
  const meals = items.filter((i) => mealPart(i) && live(i));
  const key = partKey(meal);
  const mine = meals.filter((m) => partKey(m) === key);
  const got = mealAmounts(mine);
  if (!(got.kcal > 0)) return null;
  const here = new Set(meals.map(partKey));
  const open =
    now === null
      ? 0
      : Object.entries(usual)
          .filter(([r]) => !here.has(r) && (ROLE_END[r] ?? 0) > now)
          .reduce((a, [, u]) => a + u, 0);
  const at = meal.minute;
  const sessions = items.filter((i) => sessionPart(i) && live(i) && i.minute !== null);
  const endOf = (s: DayItem) => s.minute! + (Number(s.values["durationMin"]) || 60);
  const bedAt = withoutKept(items).find((i) => nightPart(i))?.minute ?? BED;
  const portion = portionOf({
    kcal: targets.kcal,
    weightKg,
    hardDay: hardDay(items),
    plannedCarbs: plannedCarbs(targets),
    usual: usual[key] ?? null,
    roles: here.size,
    others: mealAmounts(meals.filter((m) => partKey(m) !== key)).kcal,
    open,
    main: meal.subcategory !== "snack",
    afterSession:
      at !== null && sessions.some((s) => at - endOf(s) >= -15 && at - endOf(s) <= 120),
    beforeSession:
      at !== null && sessions.some((s) => s.minute! - at >= 60 && s.minute! - at <= 180),
    nearBed: at !== null && at >= bedAt - 120 && at <= bedAt,
  });
  if (!portion) return null;
  // what one of its pasti does not say (a stima's line, no cibo) is a floor, never 0 (FD-06)
  const lacks = (k: keyof Amounts) =>
    mine.some((m) => m.lines.some((l) => !l.itemId && l.values[k] === undefined));
  const score = portionScore(got, portion, lacks);
  return score === null ? null : { portion, got, score };
}
