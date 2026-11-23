/** Pixels a finger moves before a row knows: a swipe sideways, or a scroll. */
export const LOCK_PX = 10;

/**
 * The axis of a drag once it is clear, or null while it is not: a row moves only on «h», so a
 * finger scrolling the page never shifts it (his §211, §241 (b)).
 */
export function lockAxis(mx: number, my: number): "h" | "v" | null {
  if (Math.abs(mx) > LOCK_PX && Math.abs(mx) > Math.abs(my)) return "h";
  if (Math.abs(my) > LOCK_PX) return "v";
  return null;
}

/** Where a finger landed, and its axis once clear. */
export type Drag = { x: number; y: number; axis: "h" | "v" | null };

/**
 * One move of a row's swipe: locks the axis (and captures the pointer on «h»), then the left-only
 * shift the row takes, or null while it must stay put.
 */
export function dragShift(
  d: Drag | null,
  e: { clientX: number; clientY: number; pointerId: number; currentTarget: Element },
): number | null {
  if (!d) return null;
  const mx = e.clientX - d.x;
  if (d.axis === null) {
    d.axis = lockAxis(mx, e.clientY - d.y);
    if (d.axis === "h") e.currentTarget.setPointerCapture(e.pointerId);
  }
  return d.axis === "h" ? Math.min(0, mx) : null;
}
