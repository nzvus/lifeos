"use client";
/** A row a finger moves aside (an entry of the day, a line of a pasto; W-251, W-258): one drag. */
import { useRef, useState, type PointerEvent } from "react";
import { dragShift, type Drag } from "./swipe-axis";

type On = PointerEvent<HTMLDivElement>;

export function useRowDrag(o: {
  /** The ways it goes: to the left (it takes away), to the right (its own act, PAT-15). */
  left?: boolean;
  right?: boolean;
  /** Nothing is dragged now (its amount is typed). */
  off?: boolean;
  /** Let go: how far it was, px, and its width. */
  onEnd: (dx: number, width: number) => void;
}) {
  const { left = true, right = false, off = false, onEnd } = o;
  const drag = useRef<Drag | null>(null);
  /** How far it is moved, px. */
  const [by, setBy] = useState(0);
  const allowed = (x: number) => (left ? x : Math.max(0, x));
  return {
    by,
    /** Whether a finger is on it, for a row inside another's. */
    busy: () => drag.current !== null,
    down: (e: On) => {
      if (!off) drag.current = { x: e.clientX, y: e.clientY, axis: null };
    },
    move: (e: On) => {
      const x = dragShift(drag.current, e, right);
      if (x !== null) setBy(allowed(x));
    },
    up: (e: On) => {
      // the drag's own shift, not the drawn one: on a busy page it is behind (`Drag`)
      const x = allowed(drag.current?.dx ?? 0);
      drag.current = null;
      setBy(0);
      onEnd(x, e.currentTarget.offsetWidth || 1);
    },
    cancel: () => {
      drag.current = null;
      setBy(0);
    },
  };
}
