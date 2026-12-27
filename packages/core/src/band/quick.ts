/**
 * core/band/quick.ts — which quick key of the band's «Aggiungi» a thing of the day is the same as
 * (W-233 (7), research R-50): sent with the plan, so the key ticks what is planned and adds no
 * second one. Told by what the thing is, never by its name. Pure, Node-free.
 */
import type { DayItem } from "../day/timeline";
import { storedServings } from "../entries/stored";
import { doseAlone } from "../food/compounds";
import { isEaten } from "../kinds/builtins";

export const QUICK_KEYS = [
  "water",
  "coffee",
  "creatine",
  "meal",
  "weight",
  "mood",
] as const;
export type QuickKey = (typeof QUICK_KEYS)[number];

/** The key of a kind, but for what is told by its dose. */
const BY_KIND: ReadonlyMap<string, QuickKey> = new Map([
  ["water", "water"],
  ["meal", "meal"],
  ["weigh_in", "weight"],
  ["checkin", "mood"],
]);

/**
 * Its key, or null when no key adds such a thing. A coffee or a creatine is one by its dose, as the
 * day names it (`doseAlone`), in a pasto too; an assunzione of anything else has none.
 * `compounds`: caffeine, creatine per 100 by food, as the day reads them.
 */
export function quickKeyOf(
  i: Pick<DayItem, "kind" | "lines" | "values">,
  compounds: ReadonlyMap<string, Record<string, string>>,
): QuickKey | null {
  const { key } = i.kind;
  const dose = isEaten(key) ? doseAlone(i.lines, storedServings(i), compounds) : null;
  return dose?.of ?? BY_KIND.get(key) ?? null;
}
