"use client";
/**
 * A thing that leaves with a move (the moves' trial, change 2026-12-18-moves; fleet's table C:
 * «closing is the same back, one step faster»). React takes a closed thing off the page at
 * once, so its way out cannot play: these hooks keep it for the length the stylesheet names in
 * `--mv-out` on <html>. With no trial on, or under reduced motion, the length is 0 and a thing
 * leaves at once, as before.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from "react";

/** «180ms», «0.5s», «» → milliseconds. */
export function msOf(text: string): number {
  const t = text.trim();
  const n = parseFloat(t);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return t.endsWith("ms") ? n : n * 1000;
}

/** How long a leaving thing stays: the page's `--mv-out`, 0 when no stylesheet names it. */
export function leaveMs(): number {
  if (typeof document === "undefined") return 0;
  return msOf(getComputedStyle(document.documentElement).getPropertyValue("--mv-out"));
}

/**
 * For a thing its parent opens and shuts (`Sheet`, `Toast`): `shown` stays true while it
 * leaves, `leaving` marks that time.
 */
export function useLeave(open: boolean): { shown: boolean; leaving: boolean } {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  // before the paint: with no length the thing is gone in the same frame, as before
  useLayoutEffect(() => {
    if (open || !shown) return;
    const ms = leaveMs();
    if (ms === 0) {
      setShown(false);
      return;
    }
    const t = setTimeout(() => setShown(false), ms);
    return () => clearTimeout(t);
  }, [open, shown]);
  return { shown: open || shown, leaving: !open && shown };
}

/**
 * For a thing that holds its own state (a Box): `toggle` opens at once and shuts after the way
 * out; `moved` is true once a hand has opened or shut it, so a thing drawn open does not play.
 */
export function useOpenMove(start = false): {
  open: boolean;
  leaving: boolean;
  moved: boolean;
  toggle: () => void;
} {
  // `out`: the way out's length while it plays, else 0
  const [state, setState] = useState({ open: start, out: 0, moved: false });
  const toggle = useCallback(() => {
    const ms = leaveMs();
    setState((s) => {
      // a second tap while it leaves turns it back (table C: every move can be turned back)
      if (!s.open || s.out > 0) return { open: true, out: 0, moved: true };
      return ms === 0
        ? { open: false, out: 0, moved: true }
        : { open: true, out: ms, moved: true };
    });
  }, []);
  // the way out's end; a tap that turned it back clears the wait
  useEffect(() => {
    if (state.out === 0) return;
    const t = setTimeout(
      () => setState((s) => (s.out > 0 ? { open: false, out: 0, moved: true } : s)),
      state.out,
    );
    return () => clearTimeout(t);
  }, [state.out]);
  return { open: state.open, leaving: state.out > 0, moved: state.moved, toggle };
}
