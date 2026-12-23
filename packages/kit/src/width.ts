"use client";
/** A piece's own width, measured: a drawing sized from it, never scaled (rule 09). */
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  // read before the first paint: drawn at the fallback first, a piece as high as its width moved
  // what is under it when its own came (PAT-71, W-251)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = getComputedStyle(el);
    const x = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (x > 0) setW(Math.round(x));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => {
      const x = Math.round(e!.contentRect.width);
      if (x > 0) setW(x);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
