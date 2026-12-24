/**
 * A day not closed, said roughly (BD-46, MOD-44): how much was eaten in the WHOLE day, what is
 * logged included, as a level with its range or as a round number. Pure.
 *   the usual day    the person's own trusted days (filter.ts): their mean ± SD
 *   a feast          one of their usual biggest voci of the day, eaten to the limit instead;
 *                    an enormous one, two. Hengist et al. 2020 (Br J Nutr, 14 men, pizza):
 *                    comfortably full 1 584 kcal, «could not eat another bite» 3 113 kcal
 *   between levels   the edge is half-way between their two centres, so the ranges touch
 * Two such meals in a day is this app's own assumption, not the study's.
 */
export const FULL_MEAL_KCAL = 1584;
export const MAX_MEAL_KCAL = 3113;
/** A typed number over it is a slip. */
export const ROUGH_MAX_KCAL = 20_000;
/** Under so many trusted days there is no usual: only a typed number. */
export const USUAL_MIN_DAYS = 5;

export const ROUGH_LEVELS = ["usual", "more", "feast", "huge"] as const;
export type RoughLevel = (typeof ROUGH_LEVELS)[number];

/** What a trusted day of theirs holds, kcal: its mean, its SD, its biggest voce's mean. */
export type UsualDay = { kcal: number; sd: number; meal: number; days: number };
export type KcalRange = { low: number; high: number };
/** The mark as said: the level tapped with the range it showed, or a number (`low` = `high`). */
export type RoughDay = KcalRange & { level: RoughLevel | null };

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function usualDay(
  days: readonly { kcal: number; meal: number }[],
): UsualDay | null {
  if (days.length < USUAL_MIN_DAYS) return null;
  const kcal = mean(days.map((d) => d.kcal));
  const sd = Math.sqrt(
    days.reduce((a, d) => a + (d.kcal - kcal) ** 2, 0) / (days.length - 1),
  );
  return {
    kcal: Math.round(kcal),
    sd: Math.round(sd),
    meal: Math.round(mean(days.map((d) => d.meal))),
    days: days.length,
  };
}

/** The levels with their ranges, to the hundred; `eaten`, what is logged, is under none of them. */
export function roughLevels(
  u: UsualDay,
  eaten = 0,
): (KcalRange & { level: RoughLevel })[] {
  const full = u.kcal - u.meal + FULL_MEAL_KCAL;
  const feast = u.kcal - u.meal + MAX_MEAL_KCAL;
  const huge = u.kcal - 2 * u.meal + 2 * MAX_MEAL_KCAL;
  const usual = u.kcal + u.sd;
  const e1 = Math.max(usual + 100, (full + feast) / 2);
  const e2 = Math.max(e1 + 100, (feast + huge) / 2);
  const edges = [u.kcal - u.sd, usual, e1, e2, Math.max(e2 + 100, 2 * huge - e2)].map(
    (x) => Math.max(0, Math.round(x / 100) * 100),
  );
  return ROUGH_LEVELS.map((level, i) => ({
    level,
    ...notUnder({ low: edges[i]!, high: edges[i + 1]! }, eaten),
  })).filter((l) => l.high > l.low);
}

/** Never lower than what is logged. */
export const notUnder = (r: KcalRange, eaten: number): KcalRange => ({
  low: Math.max(r.low, Math.round(eaten)),
  high: Math.max(r.high, Math.round(eaten)),
});

/** What the filter takes: the middle, as wide as the range and never surer than an estimate. */
export function roughIntake(r: KcalRange, eaten: number, estimateError: number) {
  const { low, high } = notUnder(r, eaten);
  const kcal = (low + high) / 2;
  return { kcal, sd: Math.max((high - low) / 2, estimateError * kcal) };
}
