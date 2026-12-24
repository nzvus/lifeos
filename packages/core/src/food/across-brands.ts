/**
 * core/food/across-brands.ts — a food's uses read over all its brands (MOD-51, Q-302 (a)). Pure.
 */

/**
 * A food's newest uses over all its lines, whatever their brand (Q-302 (a): a new line starts
 * on a brand, so its «Di solito», MOD-51, cannot read only the lines with none): for each food
 * with a line on a brand in the window, the quantities and times of every group, newest first.
 */
export function acrossBrands(
  uses: readonly {
    itemId: string | null;
    productId: string | null;
    uses: number;
    recentQty: (string | null)[] | null;
    recentAt: (string | number | null)[] | null;
    /** Each one's day, a count of days: what places a use with no start (W-250). */
    recentDay: (string | number | null)[] | null;
  }[],
  /** How many of the newest are kept. */
  keep: number,
): Map<string, { qty: (string | null)[]; at: (string | number | null)[] }> {
  type Use = { q: string | null; t: string | number | null; day: number };
  const pairs = new Map<string, Use[]>();
  const branded = new Set<string>();
  for (const u of uses) {
    if (u.itemId === null || u.uses === 0) continue;
    if (u.productId !== null) branded.add(u.itemId);
    pairs.set(u.itemId, [
      ...(pairs.get(u.itemId) ?? []),
      ...(u.recentQty ?? []).map((q, i) => ({
        q,
        t: u.recentAt?.[i] ?? null,
        day: Number(u.recentDay?.[i] ?? 0),
      })),
    ]);
  }
  // as the read orders one group: the day first, then the start, none last in its own day
  const when = (t: string | number | null) => (t === null ? -Infinity : Number(t));
  const out = new Map<
    string,
    { qty: (string | null)[]; at: (string | number | null)[] }
  >();
  for (const id of branded) {
    const newest = [...pairs.get(id)!]
      .sort((a, b) => b.day - a.day || (a.t === b.t ? 0 : when(b.t) - when(a.t)))
      .slice(0, keep);
    out.set(id, { qty: newest.map((p) => p.q), at: newest.map((p) => p.t) });
  }
  return out;
}
