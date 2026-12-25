import { useEffect, useRef, type RefObject } from "react";

/**
 * A pull that is the piece's own leaves no fling behind. The browser counts a fast one as a throw of
 * the page even where the page cannot move, and takes the next tap, on any key, as the hand that stops
 * it: no click, for up to 0,6 s (seen on Chrome; `touch-action` does not change it). Its moves refused,
 * there is no throw. `mine`: whether the finger is the piece's by now; till then the page may scroll.
 */
export function useKeepPull(piece: RefObject<HTMLElement | null>, mine: () => boolean) {
  const asks = useRef(mine);
  asks.current = mine;
  useEffect(() => {
    const el = piece.current;
    // React's own listeners are passive: they cannot refuse
    const move = (e: TouchEvent) => {
      if (e.cancelable && asks.current()) e.preventDefault();
    };
    el?.addEventListener("touchmove", move, { passive: false });
    return () => el?.removeEventListener("touchmove", move);
  }, [piece]);
}
