/**
 * core/food/totals.ts — what a composite entry adds up to (v1's invariant:
 * a meal's totals are the sum of its lines, computed on read, exact, rounded
 * once at display). Each line holds its snapshot per 100 (ADR-0007): a line
 * gives value × quantity / 100, times the entry's servings.
 */
import Big from "big.js";
import { hundredth } from "./hundredth";
import { isKept } from "./kept-line";
import { GRAMS_FIELD } from "./kinds";

export type SnapshotLine = { quantity: string; values: Record<string, string> };

/** One line's amounts, exact, and as the text each is alone. */
type Amounts = readonly (readonly [string, Big, string])[];
/** The lines read last, by all their text (as `kinds.ts` `splits`; W-237 A1). */
const amounts = new Map<string, Amounts>();
const MOST_AMOUNTS = 4_000;

/**
 * An amount of a line whose numbers were carried to its weight and back (its `grams`, FD-92): the
 * column keeps four decimals, so 533 kcal in 170 g reads 532.99998. Within what that rounding can
 * move, the two decimals it was typed with are the amount: a day's total never moves by «Tipo».
 */
function carried(x: Big, qty: Big): Big {
  const plain = x.round(2);
  return plain.eq(0) ||
    x
      .minus(plain)
      .abs()
      .gt(hundredth(qty.abs().times("0.00005")))
    ? x
    : plain;
}

function lineAmounts(l: SnapshotLine, servings: string | null): Amounts {
  const key = JSON.stringify([servings, l.quantity, l.values]);
  let had = amounts.get(key);
  if (!had) {
    const qty = new Big(l.quantity).times(new Big(servings ?? "1"));
    const own = l.values[GRAMS_FIELD] !== undefined;
    had = Object.entries(l.values).flatMap(([field, v]) => {
      // what it keeps of its food is no number of its label
      if (isKept(field)) return [];
      const exact = hundredth(new Big(v).times(qty));
      const x = own ? carried(exact, qty) : exact;
      return [[field, x, x.toString()] as const];
    });
    if (amounts.size >= MOST_AMOUNTS) amounts.clear();
    amounts.set(key, had);
  }
  return had;
}

/** Field → exact total (a decimal string), over the fields any line has. */
export function lineTotals(
  lines: readonly SnapshotLine[],
  servings: string | null = null,
): Record<string, string> {
  const each = lines.map((l) => lineAmounts(l, servings));
  if (each.length === 1)
    return Object.fromEntries(each[0]!.map(([field, , text]) => [field, text]));
  const sums = new Map<string, Big>();
  for (const line of each)
    for (const [field, v] of line) sums.set(field, sums.get(field)?.plus(v) ?? v);
  return Object.fromEntries([...sums].map(([f, v]) => [f, v.toString()]));
}
