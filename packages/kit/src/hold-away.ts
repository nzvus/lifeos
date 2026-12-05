"use client";
/**
 * A press held whose target is drawn anew (Q-364 (a); `useHold` is the tile's own, which swallows
 * only its own click): after `HOLD_MS` it is a hold, not a tap — the caller's `onHold` runs,
 * and the click the finger's lift makes is swallowed (on the document, since what was under the
 * finger may be drawn anew). Shared by the cube's legend and the live chips (PAT-63).
 */
import { useRef } from "react";

/** A press held this long is a hold, not a tap. */
const HOLD_MS = 500;

export function useHoldAway(onHold: ((key: string) => void) | undefined) {
  const hold = useRef<{ t: ReturnType<typeof setTimeout> | null; done: boolean }>({
    t: null,
    done: false,
  });
  const press = (k: string) => {
    if (!onHold) return;
    hold.current.done = false;
    hold.current.t = setTimeout(() => {
      hold.current.done = true;
      const swallow = (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        hold.current.done = false;
        document.removeEventListener("pointerdown", drop, true);
      };
      const drop = () => document.removeEventListener("click", swallow, true);
      document.addEventListener("click", swallow, { capture: true, once: true });
      document.addEventListener("pointerdown", drop, { capture: true, once: true });
      onHold(k);
    }, HOLD_MS);
  };
  const release = () => {
    if (hold.current.t) clearTimeout(hold.current.t);
    hold.current.t = null;
  };
  /** True once for the click that ends a hold: that click is not a pick. */
  const wasHeld = () => {
    if (!hold.current.done) return false;
    hold.current.done = false;
    return true;
  };
  /** The handlers a held thing carries. */
  const on = (k: string) =>
    onHold
      ? {
          onPointerDown: () => press(k),
          onPointerUp: release,
          onPointerLeave: release,
          onPointerCancel: release,
          onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
        }
      : {};
  return { on, wasHeld };
}
