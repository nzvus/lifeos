/**
 * numbers.ts — the few roundings every drawing of the kit shares, written once (PRD-53): a place
 * is rounded so the server and the browser write the same characters (hydration). Pure.
 */

/** To 2 decimals. */
export const r2 = (n: number): number => Math.round(n * 100) / 100;

/** To the ten: an estimate's kcal. */
export const ten = (n: number): number => Math.round(n / 10) * 10;

/** A share of 1 as a CSS length: 0,125 → «12.5%». */
export const cssShare = (n: number): string => Math.round(n * 1000) / 10 + "%";

/** `v` of `of` as a CSS length, one decimal always: 1 of 8 → «12.5%», 1 of 2 → «50.0%». */
export const pct = (v: number, of: number): string => ((v / of) * 100).toFixed(1) + "%";

/** A place in a drawing, two decimals always. */
export const f2 = (x: number): string => x.toFixed(2);
