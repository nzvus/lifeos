/**
 * core/engines/stats.ts — the small statistics every engine and page shares, written once (PRD-53).
 * Pure.
 */

/** The mean; null when there is nothing to average, never a 0 nobody logged (PRD-22). */
export const meanOrNull = (xs: readonly number[]): number | null =>
  xs.length ? mean(xs) : null;

/** The mean of a list known to hold something (`NaN` when empty). */
export const mean = (xs: readonly number[]): number =>
  xs.reduce((a, b) => a + b, 0) / xs.length;

/** The median: an odd count gives one of the values given (`NaN` when empty). */
export function median(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** To 2 decimals. */
export const round2 = (x: number): number => Math.round(x * 100) / 100;
