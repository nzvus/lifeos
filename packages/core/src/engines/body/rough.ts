/**
 * A day not all logged, said roughly (BD-46, MOD-44): what was eaten in the WHOLE day, what is
 * logged included, as the range the person pulled on the day's bar. Pure.
 */

/** Over it the number is a slip. */
export const ROUGH_MAX_KCAL = 20_000;

/** The day's whole food, kcal, as said. */
export type RoughDay = { low: number; high: number };

/** Never under what is logged: food logged after the range was said moves its low end up, and its
 * high end only when it passes that too. */
export const notUnder = (r: RoughDay, eaten: number): RoughDay => ({
  low: Math.max(r.low, Math.round(eaten)),
  high: Math.max(r.high, Math.round(eaten)),
});

/**
 * What the filter takes: the middle, its error half the range and never under an estimate's
 * (`least`, 30 %). A person's day swings ±25 % and a logged one is itself ±10 to 30 % (study R-35),
 * so two handles close together are a rounder guess, never a surer day than a logged one.
 */
export function roughIntake(r: RoughDay, eaten: number, least: number) {
  const { low, high } = notUnder(r, eaten);
  const kcal = (low + high) / 2;
  return { kcal, sd: Math.max((high - low) / 2, least * kcal) };
}
