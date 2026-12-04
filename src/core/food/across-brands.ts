/**
 * core/food/across-brands.ts — a cibo's uses read over all its marche (MOD-51, Q-302 (a)). Pure.
 */

/**
 * A cibo's newest uses over all its lines, whatever their marca (Q-302 (a): a new line starts
 * on a marca, so its «Di solito», MOD-51, cannot read only the lines with none): for each cibo
 * with a line on a marca in the window, the quantities and times of every group, newest first.
 */
export function acrossBrands(
  uses: readonly {
    itemId: string | null;
    productId: string | null;
    uses: number;
    recentQty: (string | null)[] | null;
    recentAt: (string | number | null)[] | null;
  }[],
  /** How many of the newest are kept. */
  keep: number,
): Map<string, { qty: (string | null)[]; at: (string | number | null)[] }> {
  const pairs = new Map<string, { q: string | null; t: string | number | null }[]>();
  const branded = new Set<string>();
  for (const u of uses) {
    if (u.itemId === null || u.uses === 0) continue;
    if (u.productId !== null) branded.add(u.itemId);
    pairs.set(u.itemId, [
      ...(pairs.get(u.itemId) ?? []),
      ...(u.recentQty ?? []).map((q, i) => ({ q, t: u.recentAt?.[i] ?? null })),
    ]);
  }
  const when = (t: string | number | null) => (t === null ? -Infinity : Number(t));
  const out = new Map<
    string,
    { qty: (string | null)[]; at: (string | number | null)[] }
  >();
  for (const id of branded) {
    const newest = [...pairs.get(id)!]
      .sort((a, b) => when(b.t) - when(a.t))
      .slice(0, keep);
    out.set(id, { qty: newest.map((p) => p.q), at: newest.map((p) => p.t) });
  }
  return out;
}
