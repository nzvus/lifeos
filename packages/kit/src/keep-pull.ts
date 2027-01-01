import { useEffect, type RefObject } from "react";
import type { Drag } from "./swipe-axis";

/**
 * A pull that is the piece's own leaves no fling behind. The browser counts a fast one as a throw of
 * the page even where the page cannot move, and takes the next tap, on any key, as the hand that stops
 * it: no click, for over a second after a long hard one (seen on Chrome; `touch-action` does not change
 * it; the tap on «Annulla» after a row flicked away, W-216 (5)). Its moves refused, there is no throw.
 * `drag`: the finger's; till it is clear it goes sideways the page may scroll. Every piece a finger pulls
 * sideways has it (`e2e/touch.spec.ts`); the page's own slide (`PageSwipe`) leaves no throw.
 */
export function useKeepPull(
  piece: RefObject<HTMLElement | null>,
  drag: RefObject<Pick<Drag, "axis"> | null>,
) {
  useEffect(() => {
    const el = piece.current;
    // React's own listeners are passive: they cannot refuse
    const move = (e: TouchEvent) => {
      if (e.cancelable && drag.current?.axis === "h") e.preventDefault();
    };
    el?.addEventListener("touchmove", move, { passive: false });
    return () => el?.removeEventListener("touchmove", move);
  }, [piece, drag]);
}
