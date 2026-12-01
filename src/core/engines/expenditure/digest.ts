/**
 * core/engines/expenditure/digest.ts — digerire, a pasto at a time (MOD-65; his Q-190, 1 Dec:
 * «l'approccio più scientifico, preciso e realistico»). Pure.
 *
 * How much: each macro's energy × its own share (Westerterp 2004, Nutr Metab 1:5, «DIT values
 * for separate nutrients»: protein 20–30 %, carbohydrate 5–10 %, fat 0–3 %); what the macros do
 * not hold (alcohol, polyols, a pasto with no macros) at the mixed diet's share (`TEF_SHARE`).
 *
 * When: two first-order steps in a row, A → B → C (the kinetic analysis of the thermic effect,
 * Metabolism 2000,
 * https://www.sciencedirect.com/science/article/abs/pii/S0026049500510002 — «two consecutive
 * first-order reactions»; its peak times were not readable from here). The tail's rate is set by
 * the chamber's bounds (Westerterp 2004): not back to basal 4 h after breakfast nor 5 h after
 * lunch, basal 8 h after dinner, «completely terminated at approximately 10 hours» — here 95 % of
 * it by 8 h. The peak from 30 min (a chicken meal) to 120 min (a tofu meal) after eating (IJBBB,
 * chicken vs tofu meals, 30-min calorimetry, https://www.ijbbb.org/papers/125-N012.pdf, read in a
 * search summary only); 60 min in the middle.
 */
import { TEF_SHARE, type Range } from "./everyday";

/** Each macro's thermic share of its own energy (Westerterp 2004). */
export const TEF_OF: Record<"protein" | "carbs" | "fat", Range> = {
  protein: { low: 0.2, high: 0.3 },
  carbs: { low: 0.05, high: 0.1 },
  fat: { low: 0, high: 0.03 },
};
const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

export type Macros = {
  kcal: number;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
};

/** A pasto's thermic effect: by its macros, the rest at the mixed share; kcal only: the mixed share. */
export function tefOf(m: Macros): Range {
  let low = 0;
  let high = 0;
  let inMacros = 0;
  for (const k of ["protein", "carbs", "fat"] as const) {
    const g = m[k];
    if (g == null || g <= 0) continue;
    const e = g * KCAL_PER_G[k];
    inMacros += e;
    low += e * TEF_OF[k].low;
    high += e * TEF_OF[k].high;
  }
  const rest = Math.max(0, m.kcal - inMacros);
  return { low: low + rest * TEF_SHARE.low, high: high + rest * TEF_SHARE.high };
}

/** The tail's rate, per hour: 95 % done by 8 h. */
const TAIL = -Math.log(0.05) / 8;
/** The rise's rate for a peak at `h` hours: ln(b/a)/(b − a) = h, solved once. */
function riseFor(h: number): number {
  let lo = TAIL * 1.0001;
  let hi = 50;
  for (let i = 0; i < 80; i++) {
    const b = (lo + hi) / 2;
    if (Math.log(b / TAIL) / (b - TAIL) > h) lo = b;
    else hi = b;
  }
  return (lo + hi) / 2;
}
/** The peak, hours after eating: early · middle · late. */
export const TEF_PEAK_H = { early: 0.5, mid: 1, late: 2 } as const;
const RISE = {
  early: riseFor(TEF_PEAK_H.early),
  mid: riseFor(TEF_PEAK_H.mid),
  late: riseFor(TEF_PEAK_H.late),
};

/** The share of a pasto's thermic effect spent by `h` hours after eating (0 → 1). */
export function tefDone(h: number, peak: keyof typeof RISE = "mid"): number {
  if (h <= 0) return 0;
  const a = TAIL;
  const b = RISE[peak];
  return 1 - (b * Math.exp(-a * h) - a * Math.exp(-b * h)) / (b - a);
}
