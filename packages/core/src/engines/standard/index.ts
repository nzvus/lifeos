/**
 * The standard of an object's number (MOD-51 as changed by Q-50 (a), PAT-107): what a new entry
 * starts from. His own value wins; else the median of his last 8 uses in the same context, from 3
 * up; else of his last 8 in any context; else his last one; else the type's default («stima»,
 * PRD-22). Never the last single value when three or more exist (`standards-study.md` §3).
 */
export const STANDARD_LAST = 8;
export const STANDARD_MIN = 3;

export type StandardSource = "set" | "context" | "all" | "last" | "default";
export type Standard = { value: number; source: StandardSource; n: number };
/** One use, newest first; `ctx` is the cut the type has (a meal's role, a routine), null if none. */
export type Use<C extends string = string> = { value: number; ctx: C | null };

/** The median, to 2 decimals: an odd count gives one of his own values (a 7,2 g capsule stays 7,2). */
export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length / 2;
  const v = s.length % 2 ? s[Math.floor(m)]! : (s[m - 1]! + s[m]!) / 2;
  return Math.round(v * 100) / 100;
}

export function standardOf<C extends string>(p: {
  set?: number | null | undefined;
  uses: readonly Use<C>[];
  ctx?: C | null | undefined;
  fallback?: number | null | undefined;
}): Standard | null {
  if (p.set != null && p.set > 0) return { value: p.set, source: "set", n: 0 };
  const uses = p.uses.filter((u) => Number.isFinite(u.value) && u.value > 0);
  if (p.ctx != null) {
    const here = uses.filter((u) => u.ctx === p.ctx).slice(0, STANDARD_LAST);
    if (here.length >= STANDARD_MIN)
      return {
        value: median(here.map((u) => u.value)),
        source: "context",
        n: here.length,
      };
  }
  const all = uses.slice(0, STANDARD_LAST);
  if (all.length >= STANDARD_MIN)
    return { value: median(all.map((u) => u.value)), source: "all", n: all.length };
  if (uses[0]) return { value: uses[0].value, source: "last", n: 1 };
  if (p.fallback != null && p.fallback > 0)
    return { value: p.fallback, source: "default", n: 0 };
  return null;
}

/** Each context with enough uses of its own, for the «Di solito» Box (PAT-107), in `order`. */
export function standardsByContext<C extends string>(
  uses: readonly Use<C>[],
  order: readonly C[],
): { ctx: C; standard: Standard }[] {
  return order.flatMap((ctx) => {
    const s = standardOf({ uses, ctx });
    return s?.source === "context" ? [{ ctx, standard: s }] : [];
  });
}
