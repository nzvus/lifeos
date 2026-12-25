/**
 * A day not all logged, said roughly (BD-46, MOD-44): what was eaten in the WHOLE day, what is
 * logged included, as the range the person pulled on the day's bar. Pure.
 */

/** Over it the number is a slip. */
export const ROUGH_MAX_KCAL = 20_000;

/** The day's whole food, kcal, as said. `low` null: never pulled, so it is what is logged, read each
 * time — a wrong log mended later leaves no trace of itself here. */
export type RoughDay = { low: number | null; high: number };

/**
 * What a day said roughly counts as, for the filter and for every number drawn: its ends never under
 * what is logged (food logged after moves the low one up, the high one only when it passes that
 * too) and their middle.
 */
export function roughEaten(r: RoughDay, eaten: number) {
  const low = Math.max(r.low ?? 0, Math.round(eaten));
  const high = Math.max(r.high, low);
  return { low, high, kcal: (low + high) / 2 };
}

/**
 * What the filter takes: the middle, its error half the range and never under an estimate's
 * (`least`, 30 %). A person's day swings ±25 % and a logged one is itself ±10 to 30 % (study R-35),
 * so two handles close together are a rounder guess, never a surer day than a logged one.
 */
export function roughIntake(r: RoughDay, eaten: number, least: number) {
  const { low, high, kcal } = roughEaten(r, eaten);
  return { kcal, sd: Math.max((high - low) / 2, least * kcal) };
}
