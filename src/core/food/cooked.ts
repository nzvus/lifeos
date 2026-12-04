/**
 * core/food/cooked.ts — cooked is a state of the cibo, never a marca (FD-95, Q-294 (a), Q-297 (a)).
 * A cibo may carry its values per 100 g cooked as «cooked.<field>» (each with source and
 * confidence, MOD-12) and its cooked/raw weight ratio «cookedRatio». A riga eaten cooked keeps
 * «cooked» = 1 among its own numbers. Pure.
 */
import Big from "big.js";

/** The riga's own field: 1 when it was eaten cooked. */
export const COOKED_FIELD = "cooked";
/** The cibo's cooked/raw weight ratio (100 g raw → ratio × 100 g cooked). */
export const COOKED_RATIO = "cookedRatio";
/** The catalog fields of the cibo's values per 100 g cooked: «cooked.kcal»… */
export const cookedFields = (fields: readonly string[]) =>
  fields.map((f) => COOKED_FIELD + "." + f);

/** A catalog field «cooked.kcal» → «kcal»; null for any other field. */
export function cookedOf(field: string): string | null {
  return field.startsWith(COOKED_FIELD + ".")
    ? field.slice(COOKED_FIELD.length + 1)
    : null;
}

/**
 * A riga's values per 100 g cooked: the cibo's own cooked values; a value it has none for (a
 * price, a nutrient the source did not give) is the raw one over the weight ratio — the same
 * grams, now heavier or lighter; with no ratio it stays missing, never the raw one (PRD-22).
 */
export function cookedPer100(
  raw: Readonly<Record<string, string>>,
  cooked: Readonly<Record<string, string>>,
  ratio?: string,
): Record<string, string> {
  const r = Number(ratio);
  const out: Record<string, string> = { ...cooked };
  for (const [f, v] of Object.entries(raw)) {
    if (f in out || f === COOKED_FIELD) continue;
    if (f === "nova") out[f] = v;
    else if (r > 0 && Number.isFinite(Number(v)) && v !== "")
      out[f] = new Big(v).div(r).round(4).toString();
  }
  return out;
}
