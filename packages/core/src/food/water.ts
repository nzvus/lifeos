/**
 * core/food/water.ts — the water in the day's food (FD-71): each eaten line's grams × its food's
 * water after its preps (`lineEstimates`: brand over food, the part eaten, what cooking gives or
 * takes). A food whose value nobody gave is named as missing, never counted as 0. Pure.
 */
import { foodOf } from "./day";

/** The catalog field: grams of water per 100 g eaten. */
export const WATER_FIELD = "water";

export function foodWater(
  entries: readonly Parameters<typeof foodOf>[0][],
  estimates: Parameters<typeof foodOf>[1],
): {
  litres: number;
  /** The foods eaten with no value, each once. */
  missing: string[];
} {
  let grams = 0;
  const missing = new Set<string>();
  for (const e of entries) {
    const f = foodOf(e, estimates);
    if (f.status !== "done") continue;
    for (const l of f.lines) {
      const eaten = Number(l.quantity) * Number(f.servings ?? "1");
      const per = l.estimates?.[WATER_FIELD];
      if (!(eaten > 0)) continue;
      if (per === undefined || per === "") missing.add(l.name);
      else grams += (eaten * Number(per)) / 100;
    }
  }
  return { litres: grams / 1000, missing: [...missing] };
}
