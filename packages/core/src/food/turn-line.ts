/**
 * core/food/turn-line.ts — one line of a rough pasto as a weighed line of the ingrediente it becomes,
 * and back («Tipo», `turn.ts`): the same totals said in the other kind's terms. An entry's line and a
 * repeat's (`turn-repeats.ts`) are both turned here. Pure.
 */
import { isKeptText } from "./kept-line";
import { GRAMS_FIELD, lineGrams, MEAL_ESTIMATE_GRAMS } from "./meal-estimate";

type Numbers = Readonly<Record<string, string>>;
export type TurnedLine = { quantity: string; values: Record<string, string> };

/**
 * A number × `times`, in the column's four decimals. One typed with two comes back as typed: the
 * other way's rounding, at most half its last decimal × `times`, is taken off. Pure.
 */
export function scaled(n: string | number, times: number): string {
  const x = Number(n) * times;
  const plain = +x.toFixed(2);
  return String(
    times > 1 && Math.abs(plain - x) <= 0.00006 * times ? plain : +x.toFixed(4),
  );
}

/** A line's numbers of another amount; what it keeps as a text (`kept-line.ts`) is of none. */
const times = (values: Numbers, k: number) =>
  Object.fromEntries(
    Object.entries(values).map(([f, v]) => [f, isKeptText(f) ? v : scaled(v, k)]),
  );

/** A rough line weighed, its numbers per 100 g; `grams` (100 of each 100) says they are its own. */
export function asFoodLine(
  l: { quantity: string; values: Numbers },
  grams: number,
  source: string,
): TurnedLine {
  const q = Number(l.quantity);
  const quantity = +(lineGrams(l, source) ?? (grams * q) / MEAL_ESTIMATE_GRAMS).toFixed(
    2,
  );
  return {
    quantity: String(quantity),
    values: { ...times(l.values, q / quantity), [GRAMS_FIELD]: "100" },
  };
}

/**
 * A weighed line as a rough one: its portion's line × k where two decimals say it, else its own
 * amount as one portion. `values`: its numbers per 100 g.
 */
export function asMealLine(q: number, values: Numbers, grams: number): TurnedLine {
  const share = (q / grams) * MEAL_ESTIMATE_GRAMS;
  const two = Math.abs(+share.toFixed(2) - share) < 1e-9 ? +share.toFixed(2) : 0;
  const quantity = two > 0 ? two : MEAL_ESTIMATE_GRAMS;
  const weight = scaled(q, MEAL_ESTIMATE_GRAMS / quantity);
  return {
    quantity: String(quantity),
    values: { ...times(values, q / quantity), [GRAMS_FIELD]: weight },
  };
}

/** Grams as portions, two decimals; null where they would say another amount. */
export function portionsOf(q: string | number | null, grams: number): number | null {
  const k = +(Number(q ?? 0) / grams).toFixed(2);
  return k > 0 && Math.abs(k * grams - Number(q)) <= 0.005 ? k : null;
}
