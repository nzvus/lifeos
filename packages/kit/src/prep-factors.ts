/** What the preps on do to a food's micros: apart from their tiles, which only a tap draws. */
import type { PrepOption } from "./PrepTiles";

/** The fields a micro column shows (the share eaten, the weight and the starch are not micros). */
const NOT_MICRO = new Set(["all", "weight", "resistant", "resistantKept"]);

/**
 * What the preps on keep of each micro, together (the product of their shares), his own over it;
 * the band when one prep alone changes it. Pure.
 */
export function factorsBy(
  options: readonly PrepOption[],
  on: readonly string[],
  own: Readonly<Record<string, number>> = {},
): Record<string, { kept: number; own?: boolean; band?: string }> {
  const by: Record<string, { kept: number; n: number; band?: string }> = {};
  for (const o of options)
    if (on.includes(o.key))
      for (const t of o.touches) {
        if (NOT_MICRO.has(t.key)) continue;
        const was = by[t.key];
        by[t.key] = was
          ? { kept: (was.kept * t.kept) / 100, n: was.n + 1 }
          : { kept: t.kept, n: 1, ...(t.band ? { band: t.band } : {}) };
      }
  const out: Record<string, { kept: number; own?: boolean; band?: string }> = {};
  for (const [k, v] of Object.entries(by))
    out[k] = {
      kept: Math.round(v.kept * 10) / 10,
      ...(v.n === 1 && v.band ? { band: v.band } : {}),
    };
  for (const [k, kept] of Object.entries(own))
    if (out[k]) out[k] = { ...out[k], kept, own: true };
  return out;
}
