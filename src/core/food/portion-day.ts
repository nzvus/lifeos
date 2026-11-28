/**
 * core/food/portion-day.ts — a pasto's «porzione» read from its day (FD-55, MOD-64): the pasti
 * of its ruolo are one part (as FD-54 counts them), the day's other pasti — fatto and previsto,
 * before and after (his «indipendentemente dalla temporalità», Q-70 (a)) — are what is taken,
 * a sessione near it and the hour of bed are its context. Pure: the day is the caller's.
 */
import type { DayItem, FoodTargets } from "../day";
import { lineTotals } from "./totals";
import { portionOf, portionScore, type Amounts, type Portion } from "./portion";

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

/** A day with a sessione fatta or prevista: FD-31's carbs floor (Q-71 (a)). */
export const hardDay = (items: readonly DayItem[]) =>
  items.some((i) => i.kind.key === "session" && live(i));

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
  if (meal.kind.key !== "meal" || !live(meal) || !targets || !(targets.kcal > 0))
    return null;
  const meals = items.filter((i) => i.kind.key === "meal" && live(i));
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
  const sessions = items.filter(
    (i) => i.kind.key === "session" && live(i) && i.minute !== null,
  );
  const endOf = (s: DayItem) => s.minute! + (Number(s.values["durationMin"]) || 60);
  const bedAt =
    items.find((i) => i.kind.key === "sleep" && i.start && (i.minute ?? 0) >= 18 * 60)
      ?.minute ?? BED;
  const portion = portionOf({
    kcal: targets.kcal,
    weightKg,
    hardDay: hardDay(items),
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
  return portion ? { portion, got, score: portionScore(got, portion) } : null;
}
