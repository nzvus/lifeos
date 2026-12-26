/**
 * Which numbers of the food's form take the dot of the thousands (`typedNumber`, door-7): its
 * kcal, its pack, and the micros a day needs 50 or more of (the box's rule, `groupedNeed`), with
 * caffeine and taurine, counted in hundreds of mg. A label's grams do not: «1.250» of salt.
 */
const GROUPED = new Set([
  "kcal",
  "packageSize",
  ...["vitA", "vitC", "vitK", "folate", "choline", "ca", "mg", "k", "i", "se"].map(
    (k) => "x." + k,
  ),
  "x.caffeine",
  "x.taurine",
]);

export const foodGrouped = (field: string): boolean => GROUPED.has(field);
