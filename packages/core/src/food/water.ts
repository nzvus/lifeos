/**
 * core/food/water.ts — the water in the day's food (FD-71): each eaten line's grams × its food's
 * water after its preps (`lineEstimates`: brand over food, the part eaten, what cooking gives or
 * takes). A food whose value nobody gave is named as missing, never counted as 0. A dish weighed once
 * cooked (W-159, FD-74): its foods' raw water less the weight it lost, in place of the cotture's yields,
 * never both. Pure.
 */
import { foodOf } from "./day";
import { plateOf } from "./dish-weight";
import { edibleShare, EDIBLE_FIELD } from "./edible";
import { lineEstimates } from "./kinds";
import { hasLinePreps, linePreps, PREP_PREFIX, PREPS } from "./states";

/** The catalog field: grams of water per 100 g eaten. */
export const WATER_FIELD = "water";

type Line = {
  values: Readonly<Record<string, string>>;
  estimates?: Readonly<Record<string, string>>;
};
/** The share of a line eaten of what was weighed: its own, else its food's. */
const shareOf = ({ values, estimates }: Line): number =>
  Number(
    edibleShare(
      hasLinePreps(values)
        ? values[PREP_PREFIX + "parteEdibile"]
        : estimates?.[EDIBLE_FIELD],
    ) ?? 1,
  );
/**
 * A line's water per 100 g as it went in: what it reads, less what its cotture gave or took
 * (`applyPreps`). Not read from its food, which may have changed since (`kept-line.ts`).
 */
const rawWater = (
  l: Line & Parameters<typeof foodOf>[0]["lines"][number],
  estimates: Parameters<typeof foodOf>[1],
): number => {
  const read = Number(l.estimates![WATER_FIELD]);
  // none left by its cottura: how much went is no more in the number, so its food's own is read
  if (read === 0) {
    const values = Object.fromEntries(
      Object.entries(l.values).filter(
        ([f]) => !PREPS.some((p) => f === PREP_PREFIX + p.key),
      ),
    );
    return Number(lineEstimates({ ...l, values }, estimates)?.[WATER_FIELD] ?? 0);
  }
  const on = new Set<string>(linePreps(l.values));
  const group = l.estimates?.["group"] ?? "";
  return PREPS.reduce(
    (n, p) => n - (on.has(p.key) ? shareOf(l) * ((p.yieldG?.[group] ?? 100) - 100) : 0),
    read,
  );
};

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
    const plate = plateOf(e);
    // of a dish weighed: its water as it went in, and the weight of what went in, peel off
    let raw = 0;
    let went = 0;
    for (const [n, l] of f.lines.entries()) {
      const eaten = Number(l.quantity) * Number(f.servings ?? "1");
      const per = l.estimates?.[WATER_FIELD];
      if (!(eaten > 0)) continue;
      if (per === undefined || per === "") missing.add(l.name);
      else if (plate === null) grams += (eaten * Number(per)) / 100;
      else raw += (eaten * rawWater({ ...e.lines[n]!, ...l }, estimates)) / 100;
      went += eaten * shareOf(l);
    }
    // what it lost is water alone, as a cottura's yield says; more than it had leaves none
    if (plate !== null)
      grams += Math.max(0, raw - (went - plate * Number(f.servings ?? "1")));
  }
  return { litres: grams / 1000, missing: [...missing] };
}
