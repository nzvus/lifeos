/**
 * core/food/pack-label.ts — a value typed on a confezione (Q-194 (a)): its own label holds a
 * field only where it differs from its marca's (Q-153 (a), FD-01, field by field over the
 * marca); typed equal, its own is removed and it follows the marca again.
 */
export function packOwnValue(
  marca: Readonly<Record<string, number>>,
  field: string,
  typed: number,
): number | null {
  const m = marca[field];
  return m !== undefined && Math.abs(m - typed) < 1e-9 ? null : typed;
}
