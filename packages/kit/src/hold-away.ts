"use client";
/**
 * The long press of a row of keyed things (the cube's legend, the live chips; PAT-63): the same
 * press as `useHold` (Q-582 (a): one clock, the lift does nothing after a hold, kept on the
 * document in `hold.ts`), with the key of the thing held handed to the caller's `onHold`.
 */
import { useEffect, useRef } from "react";
import { HOLD_MS, holdActed, holdPress } from "./hold";

/** How far the finger may drift before it is a scroll, not a hold. */
const SLOP = 8;

export function useHoldAway(onHold: ((key: string) => void) | undefined) {
  const hold = useRef<{
    t: ReturnType<typeof setTimeout> | null;
    from: { x: number; y: number } | null;
  }>({ t: null, from: null });
  const release = () => {
    if (hold.current.t) clearTimeout(hold.current.t);
    hold.current.t = null;
    hold.current.from = null;
  };
  useEffect(() => release, []);
  /** The handlers a held thing carries. */
  const on = (k: string) =>
    onHold
      ? {
          onPointerDown: (e: {
            pointerType?: string;
            clientX: number;
            clientY: number;
          }) => {
            release();
            holdPress(e);
            hold.current.from = { x: e.clientX, y: e.clientY };
            hold.current.t = setTimeout(() => {
              release();
              holdActed();
              onHold(k);
            }, HOLD_MS);
          },
          onPointerMove: (e: { clientX: number; clientY: number }) => {
            const f = hold.current.from;
            if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > SLOP) release();
          },
          onPointerUp: release,
          onPointerLeave: release,
          onPointerCancel: release,
          onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
        }
      : {};
  return { on };
}
