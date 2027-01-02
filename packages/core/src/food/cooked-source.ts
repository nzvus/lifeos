/**
 * core/food/cooked-source.ts — how a food that is a cooked dish is stored (W-286 (2b), `cooked.ts`): a
 * row of the catalog based on its ricetta, its weight once cooked, and the numbers worked out from it.
 */

/** The source of a number worked out from the ricetta; a kind said in grams: `typed:cooked` (Q-689 (a)). */
export const COOKED = "cooked";
export const COOKED_GRAMS = "typed:" + COOKED;
/** What the whole dish weighed once cooked, in grams: the field that says a food is one. */
export const COOKED_WEIGHT = "cookedGrams";
/** What its foods weighed as they went in, when it was weighed: on a ricetta and on a voce of it (W-159). */
export const COOKED_FROM = "cookedFrom";
