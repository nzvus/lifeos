"use client";
/**
 * A thing that leaves with a move (VIS-90; his Q-579 (B), 18 Dec; fleet's table C: «closing is
 * the same back, one step faster»). React takes a closed thing off the page at once, so its way
 * out cannot play: these hooks keep it for the length the kit's stylesheet names in `--t-leave`
 * on <html>. Under reduced motion, or with no stylesheet (a test), the length is 0 and a thing
 * leaves at once.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { holdSoon } from "./inside-late";

/** «180ms», «0.5s», «» → milliseconds. */
export function msOf(text: string): number {
  const t = text.trim();
  const n = parseFloat(t);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return t.endsWith("ms") ? n : n * 1000;
}

/** How long a leaving thing stays: the page's `--t-leave`, 0 when no stylesheet names it. */
export function leaveMs(): number {
  if (typeof document === "undefined") return 0;
  return msOf(getComputedStyle(document.documentElement).getPropertyValue("--t-leave"));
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

/** The last tile's slide ends: `--t-move` and its 160 ms of wait (`k-door-in`, kit.css). */
const SETTLE_MS = 450;

/**
 * For a thing that holds its own state (a Box): `toggle` opens at once and shuts after the way
 * out; `moved` is true once a hand has opened or shut it, so a thing drawn open does not play.
 * `settled`: open long enough that what came with it has slid in — what is drawn after (a read's
 * answer, a row that changes) appears where it stands, never slides again (W-251).
 */
export function useOpenMove(start = false): {
  open: boolean;
  leaving: boolean;
  moved: boolean;
  settled: boolean;
  toggle: () => void;
} {
  // `out`: the way out's length while it plays, else 0
  const [state, setState] = useState({ open: start, out: 0, moved: false });
  const toggle = useCallback(() => {
    const ms = leaveMs();
    // opened, the page only gets longer: the room is given back at the next scroll
    holdSoon();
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
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!state.open) return setSettled(false);
    const t = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(t);
  }, [state.open]);
  return {
    open: state.open,
    leaving: state.out > 0,
    moved: state.moved,
    settled: state.open && settled,
    toggle,
  };
}
