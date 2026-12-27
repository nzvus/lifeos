import { useEffect, useRef } from "react";
import { byFinger, drifted, followPress, holdActed, holdPress, type Press } from "./hold";

/**
 * The taps of a piece where a hold is a tap (a calendar's day, W-219): nothing to learn, nothing to
 * slip into. Each acts once, at the lift, if the finger stayed still; one that slid, or that the
 * page took to scroll, does nothing. A quick finger, a mouse and the keyboard have their click; a
 * phone gives none after its own long press (silenced here as for a hold), so a finger down for
 * HOLD_MS or more acts by its lift, and a click that still came would do nothing.
 */
export function useStillTap() {
  const from = useRef<Press | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  return (act: () => void) => ({
    onPointerDown: (e: Press) => {
      stop.current?.();
      stop.current = null;
      from.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        ...(e.pointerType ? { pointerType: e.pointerType } : {}),
      };
      if (e.button) return;
      holdPress(e);
      if (byFinger()) stop.current = slowTap(e, act);
    },
    onClick: (e: { detail: number; clientX: number; clientY: number }) => {
      // a key's click has no finger
      if (e.detail > 0 && from.current && drifted(from.current, e)) return;
      act();
    },
  });
}

/** A finger still down after HOLD_MS: its lift, where it landed, is the tap. */
function slowTap(from: Press, act: () => void): () => void {
  const lifted = (e: Event) => {
    end();
    if (drifted(from, e as globalThis.PointerEvent)) return;
    holdActed();
    act();
  };
  const moved = (e: Event) => drifted(from, e as globalThis.PointerEvent) && end();
  const heard = { pointerup: lifted, pointermove: moved, pointercancel: () => end() };
  const end = () => {
    for (const [t, f] of Object.entries(heard)) document.removeEventListener(t, f, true);
  };
  const early = followPress(from, (lift) => {
    if (lift) return lifted(lift);
    for (const [t, f] of Object.entries(heard)) document.addEventListener(t, f, true);
  });
  return () => (early(), end());
}
