"use client";
/**
 * SidewaysWheel (his 27 Nov, W-15: «su pc non si puo scorrere lateralmente»; VIS-06): with a
 * mouse, the wheel moves a row that scrolls sideways when the turn starts on it — a phone swipes
 * it, a touchpad already scrolls it sideways, a plain wheel only went down the page. One rule for
 * every sideways row of the kit, mounted once by the page shell. The turn belongs to the row only
 * if it starts there: a wheel already scrolling the page goes on scrolling it while the pointer
 * crosses a row, and a row at its end lets the page go on.
 */
import { useEffect } from "react";

/** A pause longer than this starts a new turn of the wheel (ms). */
export const WHEEL_TURN_MS = 300;

/** A wheel's line, in px, when it counts in lines (Firefox with a mouse). */
const LINE_PX = 16;

/** The sideways scroll a vertical wheel of `dy` px gives a row, or null to leave it to the page:
 *  only a mostly vertical turn, only while the row can still move that way. */
export function wheelSideways(
  dx: number,
  dy: number,
  row: { left: number; width: number; view: number },
): number | null {
  if (dy === 0 || Math.abs(dx) >= Math.abs(dy)) return null;
  const max = row.width - row.view;
  if (max <= 1) return null;
  if (dy < 0 && row.left <= 0) return null;
  if (dy > 0 && row.left >= max - 1) return null;
  return dy;
}

/** The nearest row around `t` that scrolls sideways and has more than it shows. */
function sidewaysRow(t: EventTarget | null): HTMLElement | null {
  for (
    let el = t instanceof Element ? t : null;
    el && el !== document.body;
    el = el.parentElement
  ) {
    if (!(el instanceof HTMLElement)) continue;
    const s = getComputedStyle(el);
    if (s.overflowX !== "auto" && s.overflowX !== "scroll") continue;
    if (el.scrollWidth > el.clientWidth + 1) return el;
  }
  return null;
}

export function SidewaysWheel() {
  useEffect(() => {
    // the turn under way: the row it started on (null = the page), and when it last moved
    let turn: { row: HTMLElement | null; at: number } = { row: null, at: -Infinity };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.shiftKey) return;
      if (e.timeStamp - turn.at > WHEEL_TURN_MS)
        turn = { row: sidewaysRow(e.target), at: e.timeStamp };
      turn.at = e.timeStamp;
      const row = turn.row;
      if (!row || !row.contains(e.target as Node)) return;
      const k = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? row.clientWidth : 1;
      const by = wheelSideways(e.deltaX * k, e.deltaY * k, {
        left: row.scrollLeft,
        width: row.scrollWidth,
        view: row.clientWidth,
      });
      if (by === null) return;
      e.preventDefault();
      row.scrollLeft += by;
    };
    document.addEventListener("wheel", onWheel, { passive: false });
    return () => document.removeEventListener("wheel", onWheel);
  }, []);
  return null;
}
