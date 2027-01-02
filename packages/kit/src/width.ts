"use client";
/** A piece's own width, measured: a drawing sized from it, never scaled (rule 09). */
import { useCallback, useState } from "react";

export function useWidth(fallback: number) {
  const [w, setW] = useState(fallback);
  // as the element comes, for a piece may draw it only once it is opened (the day's hours, W-269
  // (1b)), and before the paint: drawn at the fallback first, a piece as high as its width moved
  // what is under it when its own came (PAT-71, W-251)
  const ref = useCallback((el: HTMLDivElement) => {
    const s = getComputedStyle(el);
    const own = (x: number) => x > 0 && setW(Math.round(x));
    own(el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight));
    // always with its own end: without one React calls this again with null as the piece goes
    if (typeof ResizeObserver === "undefined") return () => {};
    const ro = new ResizeObserver(([e]) => own(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
