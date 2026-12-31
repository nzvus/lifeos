"use client";
import { holdDown, LOCK_PX } from "./hold";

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

/** How far outside such a piece a finger still means it (px): what a thumb misses by. */
export const REACH = 12;

/**
 * Whether a finger landed on such a piece or within its reach, on any side. The piece need not be
 * in the row: an entry's clock stands under its box. A drag begun there is nobody's — no row goes,
 * no day turns —, or one that missed the clock by a pixel would delete the meal. `over`: the finger
 * is on this, that stands over the page (the dock): only a piece in it is near.
 */
export const nearOwn = (x: number, y: number, over?: Element | null) =>
  [...document.querySelectorAll("[data-own-swipe]")].some((piece) => {
    if (over && !over.contains(piece)) return false;
    const b = piece.getBoundingClientRect();
    return (
      x >= b.left - REACH &&
      x <= b.right + REACH &&
      y >= b.top - REACH &&
      y <= b.bottom + REACH
    );
  });

/** Whether a finger on `on` slides a row with more to show, up to `within`: the row's, not theirs. */
export function onSlidingRow(on: EventTarget | null, within: Element): boolean {
  for (let el = on as Element | null; el && el !== within; el = el.parentElement) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1)
      return true;
  }
  return false;
}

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
 * done, PAT-15) — or null while it must stay put: a finger whose hold has acted slides nothing.
 */
export function dragShift(
  d: Drag | null,
  e: { clientX: number; clientY: number; pointerId: number; currentTarget: Element },
  both = false,
): number | null {
  if (!d || holdDown()) return null;
  const mx = e.clientX - d.x;
  if (d.axis === null) {
    d.axis = lockAxis(mx, e.clientY - d.y);
    if (d.axis === "h") e.currentTarget.setPointerCapture(e.pointerId);
  }
  if (d.axis !== "h") return null;
  return (d.dx = both ? mx : Math.min(0, mx));
}
