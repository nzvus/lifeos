/**
 * core/food/edible.ts — the part of what he weighs that is eaten (FD-09, his W-49, Q-232 (a)).
 * A food's values are per 100 g of what is eaten, as labels and USDA give them (a clementine:
 * peeled); he weighs it as it comes (with its peel). Its «parte edibile» is the share eaten of
 * what is weighed, in %, with its source (USDA SR's «refuse»: clementines 23 %, peel and
 * seeds). A riga's values per 100 g as weighed are every nutrient × that share — never the price
 * (bought with the peel) nor NOVA (a class, not an amount). With no share, nothing changes. Pure.
 */
import Big from "big.js";
import { PRICE_FIELD } from "./cost";

/** The catalog field: the share eaten of what is weighed, in % (1–100). */
export const EDIBLE_FIELD = "edible";

/** Fields that are not an amount per 100 g, so the share never scales them. */
const KEPT = new Set<string>([PRICE_FIELD, "nova", EDIBLE_FIELD]);

/** The share as a fraction, or null when it changes nothing (unknown, 100 %, or out of range). */
export function edibleShare(edible: string | number | null | undefined): Big | null {
  if (edible === null || edible === undefined || edible === "") return null;
  const n = Number(edible);
  if (!Number.isFinite(n) || n <= 0 || n >= 100) return null;
  return new Big(n).div(100);
}

/**
 * Values per 100 g eaten → per 100 g as weighed: each numeric amount × the share, rounded to the
 * database's 4 decimals; the price, NOVA, the share itself and any text kept as they are.
 */
export function asWeighed<T extends Record<string, string>>(
  per100: T,
  edible: string | number | null | undefined,
): T {
  const share = edibleShare(edible);
  if (!share) return per100;
  const out: Record<string, string> = {};
  for (const [f, v] of Object.entries(per100)) {
    const n = Number(v);
    out[f] =
      KEPT.has(f) || v === "" || !Number.isFinite(n)
        ? v
        : new Big(v).times(share).round(4).toString();
  }
  return out as T;
}

/** A logged line's snapshot (ADR-0007): its id, its cibo, its values per 100. */
export type PastLine = {
  id: string;
  itemId: string | null;
  values: Record<string, string>;
};

/**
 * His lines logged before a cibo had its share (Q-232 (a)): those whose snapshot still equals the
 * cibo's values per 100 g eaten, each with its values as weighed. A line already weighed (or
 * logged with other values) differs, so running it twice changes nothing. Pure.
 */
export function pastLinesToWeigh(
  lines: readonly PastLine[],
  /** By cibo: its values per 100 g eaten and its share in %. */
  foods: ReadonlyMap<string, { per100: Record<string, string>; edible: string }>,
): { id: string; values: Record<string, string> }[] {
  return lines.flatMap((l) => {
    const f = l.itemId ? foods.get(l.itemId) : undefined;
    if (!f || !edibleShare(f.edible)) return [];
    const same = ["kcal", "carbs", "protein", "fat"].every(
      (k) => f.per100[k] === undefined || Number(l.values[k]) === Number(f.per100[k]),
    );
    return same && l.values["kcal"] !== undefined
      ? [{ id: l.id, values: asWeighed(l.values, f.edible) }]
      : [];
  });
}
