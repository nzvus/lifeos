/**
 * core/food/hundredth.ts — a hundredth of an exact number: the label's values are per 100, so
 * every line's share of one ends here (thousands of times a day drawn). The point moved two
 * places, not a long division: the same number as `div(100)` (W-237 A1).
 */
import Big from "big.js";

/** The places after the point (none for a whole number). */
const places = (x: Big) => x.c.length - 1 - x.e;

export function hundredth(x: Big): Big {
  // zero has its own form, and past `Big.DP` places a division rounds: both left to it
  if (!x.c[0] || places(x) > Big.DP - 2) return x.div(100);
  const out = new Big(x);
  out.e -= 2;
  return out;
}
