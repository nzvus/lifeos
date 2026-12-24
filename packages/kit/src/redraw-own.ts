/** TRIAL, never merged: a piece that keeps its fingers and its arrows, wherever it stands. */
import type { KeyboardEvent, PointerEvent } from "react";

/** Else a drag begun on any of its tiles moves the row under it (and deletes the meal) or turns
 * the page, and an arrow on a slider turns the week. */
export const own = {
  "data-own-swipe": "",
  onPointerDown: (e: PointerEvent) => e.stopPropagation(),
  onKeyDown: (e: KeyboardEvent) => {
    if (/^(Arrow|Page|Home|End)/.test(e.key)) e.stopPropagation();
  },
};
