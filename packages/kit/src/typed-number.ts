/**
 * The one reading of a typed number, for the kit's fields and the server's forms (door-7): a
 * decimal comma or dot, and the dot of the thousands where three decimals cannot be meant.
 * Core takes plain numbers: the screen reads the text here before it asks core. Pure.
 */

/** Thousands as the app writes them: «12.000», «1.234,5»; never «0.125». */
const GROUPED = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;

/**
 * A typed text without the dots of its thousands; anything else as it is, for its field to refuse.
 * They are thousands where nothing else can be meant (a comma after, or two dots) or where the
 * field is `grouped`: a count or a weight in grams, never typed to three decimals.
 */
export function ungrouped(raw: string, grouped = false): string {
  const t = raw.trim();
  const dots = GROUPED.test(t) && (grouped || t.includes(",") || t.split(".").length > 2);
  return dots ? t.replaceAll(".", "") : raw;
}

/** Digits with one comma or dot, a sign before: never «1e3» or «0x10», which `Number` reads. */
const DIGITS = /^[+-]?(\d+[.,]?\d*|[.,]\d+)$/;

/** A typed number; null: not a number. */
export function typedNumber(raw: string, grouped = false): number | null {
  const t = ungrouped(raw, grouped).trim();
  return DIGITS.test(t) ? Number(t.replace(",", ".")) : null;
}

/** An amount in grams or millilitres. */
export const inGrams = (unit: string | undefined): boolean =>
  unit === "g" || unit === "ml";

/**
 * Whether a declared field is `grouped`: a whole number, minutes, kcal, g and ml — but not grams
 * that stop under a thousand (a label's salt, «1.250»). A load, a distance, a price never.
 */
export const groupedField = (f: {
  type: string;
  unit?: string | undefined;
  max?: number | undefined;
}): boolean =>
  f.type === "integer" ||
  f.type === "duration" ||
  (f.type === "number" &&
    (f.unit === "kcal" ||
      f.unit === "min" ||
      (inGrams(f.unit) && (f.max ?? Infinity) >= 1000)));

/** A micro is `grouped` when a day needs 50 or more of its unit: a thousandth of it is nothing. */
export const groupedNeed = (need: number | null): boolean => need !== null && need >= 50;
