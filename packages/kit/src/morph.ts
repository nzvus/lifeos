"use client";
/** The one morph clock (VIS-90): `DayHours`' ritmo ↔ balance; at once under reduced motion. */
import { useEffect, useRef, useState } from "react";

/** `--t-box` in ms (kit.css). */
const T_BOX = 500;

/** Animates toward 1 when `open`, toward 0 when not; at once under reduced motion. */
export function useMorph(open: boolean) {
  const [t, setT] = useState(open ? 1 : 0);
  const tRef = useRef(t);
  useEffect(() => {
    const goal = open ? 1 : 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      tRef.current = goal;
      setT(goal);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / T_BOX;
      last = now;
      const cur = tRef.current;
      const next = goal > cur ? Math.min(goal, cur + dt) : Math.max(goal, cur - dt);
      tRef.current = next;
      setT(next);
      if (next !== goal) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open]);
  return t;
}
