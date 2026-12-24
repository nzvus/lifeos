/**
 * features/box/typed-field.ts — which stored field a number typed in a box is (MOD-01): a measure's
 * cell, a limit's, a kind or a micro of the focus views. One map for a cibo's box, a stima's in the
 * Elenco and on the day (W-56). Pure.
 */

/** A measure's cell key → its field in the catalog (the kit says «fiber»). */
export const FIELD: Record<string, string> = {
  kcal: "kcal",
  protein: "protein",
  carbs: "carbs",
  fat: "fat",
  fiber: "fibre",
};

/** The focus views' keys → the catalog's fields: «micro:vitD», «kind:fiber:pectin» (his §224). */
export const estimateField = (key: string): string | null => {
  const [kind, a, b] = key.split(":");
  if (kind === "micro" && a) return a;
  if (kind === "kind" && a && b) return (FIELD[a] ?? a) + "_" + b;
  return null;
};

/** Any cell's field. */
export const typedField = (key: string): string =>
  estimateField(key) ?? FIELD[key] ?? key;
