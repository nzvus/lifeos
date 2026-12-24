import { parseQuantity } from "@lifeos/core/food/off";
import { typedNumber } from "@lifeos/kit";

/** Grams as people write them, for `parseQuantity`'s units. */
const GRAMS = /^(gr|grammi|grammo)$/;

/**
 * A new pack's size as typed, in the brand's unit: «500», «1.000 g», «1 kg», «1,5 l» (door-7).
 * null when it is not one size, or one of the other unit: the field refuses it. A dot before
 * three digits is a thousand in g, ml and cl; in kg and l it is a decimal («1.250 kg»). Pure.
 */
export function packSize(typed: string, unit: "g" | "ml"): number | null {
  const m = /^([\d.,]+)\s*([a-z]*)$/i.exec(typed.trim());
  if (!m) return null;
  const said = m[2]!.toLowerCase() || unit;
  const u = GRAMS.test(said) ? "g" : said;
  const n = typedNumber(m[1]!, u !== "kg" && u !== "l");
  const size = n === null ? null : parseQuantity(n + " " + u);
  return size?.unit === unit && Number(size.amount) > 0 ? Number(size.amount) : null;
}
