/** Pixels a finger moves before a row knows: a swipe sideways, or a scroll. */
const LOCK_PX = 10;

/** How far a slide goes before letting go counts (px): one for a line, a strip, the page (W-258). */
export const DRAG = 72;

/**
 * The axis of a drag once it is clear, or null while it is not: a row moves only on «h», so a
 * finger scrolling the page never shifts it (his §211, §241 (b)).
 */
export function lockAxis(mx: number, my: number): "h" | "v" | null {
  if (Math.abs(mx) > LOCK_PX && Math.abs(mx) > Math.abs(my)) return "h";
  if (Math.abs(my) > LOCK_PX) return "v";
  return null;
}

/** Pixels sideways before a slider follows: a tap's wobble stays a tap. */
const MOVES = 4;

/**
 * The axis of a finger on a slider (the clock, the day's total): sideways at once, sooner than a
 * row's swipe; up or down it is the page's scroll and the value stays.
 */
export const sliderAxis = (mx: number, my: number): "h" | "v" | null =>
  Math.abs(mx) >= MOVES && Math.abs(mx) > Math.abs(my) ? "h" : lockAxis(mx, my);

/**
 * On a piece whose fingers are its own (the clock, «Ripeti»'s block, the day's total), wherever it stands: a drag
 * begun on it moves neither the row under it (which would delete it) nor the page (`PageSwipe`).
 */
export const OWN_FINGER = {
  "data-own-swipe": "",
  onPointerDown: (e: { stopPropagation: () => void }) => e.stopPropagation(),
};

/**
 * Whether a finger landed level with such a piece of the row: beside it, in the box's margin or on
 * its edge, it is the piece's too, or a drag that missed it by a pixel would delete the row.
 */
export const besideOwn = (row: Element, y: number) =>
  [...row.querySelectorAll("[data-own-swipe]")].some((piece) => {
    const { top, bottom } = piece.getBoundingClientRect();
    return y >= top && y <= bottom;
  });

/** Where a slide of `dx`, `dy` leads, once it is clearly sideways and long enough. */
export function slideTo(dx: number, dy: number): "prev" | "next" | null {
  if (lockAxis(dx, dy) !== "h" || Math.abs(dx) < DRAG) return null;
  return dx < 0 ? "next" : "prev";
}

/**
 * Where a finger landed, its axis once clear, and the shift of its last move (`dx`): the lift
 * reads that, never the one drawn. On a busy page the last moves and the lift come before React
 * draws, and a whole swipe was lost.
 */
export type Drag = { x: number; y: number; axis: "h" | "v" | null; dx?: number };

/**
 * One move of a row's swipe: locks the axis (and captures the pointer on «h»), then the shift the
 * row takes — to the left only, or with `both` to the right too (a planned slid to the right is
 * done, PAT-15) — or null while it must stay put.
 */
export function dragShift(
  d: Drag | null,
  e: { clientX: number; clientY: number; pointerId: number; currentTarget: Element },
  both = false,
): number | null {
  if (!d) return null;
  const mx = e.clientX - d.x;
  if (d.axis === null) {
    d.axis = lockAxis(mx, e.clientY - d.y);
    if (d.axis === "h") e.currentTarget.setPointerCapture(e.pointerId);
  }
  if (d.axis !== "h") return null;
  return (d.dx = both ? mx : Math.min(0, mx));
}
