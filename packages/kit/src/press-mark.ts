/**
 * How a thing held or being changed looks (W-262; PAT-13): one attribute on the tile that is
 * seen, `data-press`, drawn by one block of kit.css. No piece draws its own.
 * - `down`: the finger stays; its tile fills from its start, once a tap or a scroll is out of
 *   the question (the fill's first 150 ms draw nothing);
 * - `held`: the hold has acted, the finger still there: full, with the tile's own 2 px edge;
 * - `open`: what it opened is there (a field, its verbs): the edge alone;
 * - `up`: the finger has gone and nothing stayed open: what was drawn fades.
 */
export type PressMark = "down" | "held" | "open" | "up";

/** The tile seen where a hand presses: a head's name, a value's whole tile, else the piece. */
export const tileOf = (el: Element): Element =>
  el.querySelector(":scope > .k-hlead") ?? el.closest(".k-editable, .k-livestep > .k-step") ?? el;

/** How long a mark takes to go, kit.css's `--t-base`. */
const GO_MS = 180;

export function markPress(tile: Element, to: PressMark | null) {
  if (to) tile.setAttribute("data-press", to);
  else tile.removeAttribute("data-press");
}

/** The mark goes: its colour fades; a fill that never got to its end is gone at once. */
export function unmark(tile: Element) {
  if (tile.getAttribute("data-press") === "down") return markPress(tile, null);
  markPress(tile, "up");
  setTimeout(() => {
    if (tile.getAttribute("data-press") === "up") markPress(tile, null);
  }, GO_MS);
}
