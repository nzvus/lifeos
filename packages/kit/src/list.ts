/**
 * A list's window (PAT-40, his §239): the first rows shown, then a «+10» tile at the end that
 * shows ten more each tap, until none are left. Pure: what a list of `total` rows shows after
 * `taps` taps. The rows are already on the page, so a tap asks the server nothing.
 */
export const LIST_WINDOW = 10;
export const LIST_STEP = 10;

export function listWindow(
  total: number,
  taps: number,
  window = LIST_WINDOW,
  step = LIST_STEP,
  /** No room for one row more (a card that fits the screen): it too waits behind the tile. */
  exact = false,
): { shown: number; rest: number; next: number } {
  const want = window + taps * step;
  // One row behind the tile is no saving: show it.
  const shown = total <= want + (exact ? 0 : 1) ? total : want;
  const rest = total - shown;
  return { shown, rest, next: Math.min(step, rest) };
}
