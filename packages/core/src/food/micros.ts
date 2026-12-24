/**
 * core/food/micros.ts — the micronutrients a day's meals brought (kinds.md,
 * E5's list). They come from the catalog's estimates per 100 g of each food
 * (the refined copy's `_estimates`, converted to fields named as E5's
 * micros), times the line's quantity and the entry's servings: estimates,
 * not label values, so a food without them adds nothing. Sodium is the
 * exception: it follows the line's own salt (its snapshot, ADR-0007), as the
 * EU label rule reads it (salt = sodium × 2,5).
 */
import Big from "big.js";
import { MICROS, type Micro } from "../engines/targets";
import { frozenText } from "./frozen-text";
import { hundredth } from "./hundredth";

export const MICRO_FIELDS: readonly string[] = MICROS;
const SODIUM_MG_PER_G_SALT = 400;

export type MicroLine = {
  quantity: string;
  values: Record<string, string>;
  /** The food's estimates per 100, by field ("vitD"); none when unknown. */
  estimates?: Record<string, string>;
};

/** One line's micros: each one's amount, exact, and as the number it is alone. */
type Amounts = readonly (readonly [Micro, Big, number])[];
/**
 * The lines read last, by the text of all their amounts come from: a food's row, its preps and the
 * meals it is in ask the same line, on every day drawn (as `kinds.ts` `splits`; W-237 A1).
 */
const amounts = new Map<string, Amounts>();
const MOST_AMOUNTS = 4_000;
/** The estimates' part of that text. */
const microText = frozenText((est) => MICROS.map((m) => est?.[m] ?? "none").join("\n"));

function lineMicros(l: MicroLine, servings: string | null): Amounts {
  const est = l.estimates;
  const salted = l.values["salt"] ?? "none";
  const key = `${servings ?? "1"}\n${l.quantity}\n${salted}\n${microText(est)}`;
  let had = amounts.get(key);
  if (!had) {
    const grams = new Big(l.quantity).times(new Big(servings ?? "1"));
    const out: [Micro, Big, number][] = [];
    const add = (m: Micro, v: Big) => out.push([m, v, v.toNumber()]);
    for (const m of MICROS) {
      if (m === "na") continue;
      const per = est?.[m];
      if (per !== undefined) add(m, hundredth(new Big(per).times(grams)));
    }
    const salt = l.values["salt"];
    if (salt !== undefined)
      add("na", hundredth(new Big(salt).times(grams)).times(SODIUM_MG_PER_G_SALT));
    if (amounts.size >= MOST_AMOUNTS) amounts.clear();
    amounts.set(key, (had = out));
  }
  return had;
}

/** Micro → the amount eaten (mg or µg, as E5's target), only those some food carried. */
export function dayMicros(
  entries: readonly { servings: string | null; lines: readonly MicroLine[] }[],
): Partial<Record<Micro, number>> {
  const lines = entries.flatMap((e) => e.lines.map((l) => lineMicros(l, e.servings)));
  // one line alone: its amounts are the sums
  if (lines.length === 1) return Object.fromEntries(lines[0]!.map(([m, , n]) => [m, n]));
  const sums = new Map<Micro, Big>();
  for (const line of lines)
    for (const [m, v] of line) sums.set(m, sums.get(m)?.plus(v) ?? v);
  return Object.fromEntries([...sums].map(([m, v]) => [m, v.toNumber()]));
}
