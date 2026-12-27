/**
 * A small tile and the part under it, one area as a folder's tab and its sheet (PAT-13, `kinds.md` 9):
 * the part keeps its round corners only where the tile does not stand on them. A row slides under
 * the finger, so a tile can stand anywhere along the part: on its corner, a few pixels in, half out
 * of the row (W-219). Used by the grown tiles (`growing.ts`) and by the opened day (`Time.tsx`).
 */

/** Each top corner of the part, as round as the room the tile leaves it. On the element itself:
 *  a rule of the stylesheet lost to the part's own, more exact one, and every corner stayed round. */
export function joinCorners(tile: Element, part: HTMLElement) {
  const t = tile.getBoundingClientRect();
  const p = part.getBoundingClientRect();
  // out of sight past an end, it stands on neither corner
  const over = t.right > p.left && t.left < p.right;
  const room = (px: number) =>
    over ? `min(var(--r-control), ${Math.max(0, px)}px)` : "";
  part.style.borderTopLeftRadius = room(t.left - p.left);
  part.style.borderTopRightRadius = room(p.right - t.right);
}

/** Joined as long as it is drawn: `again` runs now, as the row slides and at another size. Its
 *  answer takes the two apart: the part round again. */
export function keepJoined(
  row: Element,
  part: HTMLElement,
  again: () => void,
): () => void {
  again();
  row.addEventListener("scroll", again, { passive: true });
  const size = new ResizeObserver(again);
  size.observe(row);
  return () => {
    row.removeEventListener("scroll", again);
    size.disconnect();
    part.style.borderTopLeftRadius = part.style.borderTopRightRadius = "";
  };
}
