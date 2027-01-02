"use client";
/** A piece's own width, measured: a drawing sized from it, never scaled (rule 09). */
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  const seen = useRef<HTMLDivElement | null>(null);
  const ro = useRef<ResizeObserver | null>(null);
  // after every render, for a piece may draw its element only once it is opened (the day's hours,
  // W-269 (1b)); it is read before the paint: drawn at the fallback first, a piece as high as its
  // width moved what is under it when its own came (PAT-71, W-251)
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === seen.current) return;
    seen.current = el;
    ro.current?.disconnect();
    ro.current = null;
    if (!el) return;
    const s = getComputedStyle(el);
    const x = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (x > 0) setW(Math.round(x));
    if (typeof ResizeObserver === "undefined") return;
    ro.current = new ResizeObserver(([e]) => {
      const x = Math.round(e!.contentRect.width);
      if (x > 0) setW(x);
    });
    ro.current.observe(el);
  });
  useEffect(
    () => () => {
      ro.current?.disconnect();
      seen.current = null;
    },
    [],
  );
  return [ref, w] as const;
}
