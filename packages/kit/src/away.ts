/**
 * «A tap elsewhere shuts it»: one for every piece that opens in place (a choice's list, a fact's
 * row, a step, a held tile's frame; his W-220: one, not a copy a piece). `onAway` runs for a press
 * that lands outside `box`, once that press has had its click: shut as the finger lands, the row
 * goes back to its place under it and the click falls on another key (a step open, «Ripeti»
 * tapped, «Elimina» pressed). `keeps` names what, though outside, belongs to it.
 */
import { useEffect, useRef, type RefObject } from "react";

/** A lifted finger's click comes within this, or never (a hold, a finger that slid). */
const CLICK_MS = 300;

/**
 * Calls `away` after the click of each press that lands where `outside` says; a press the page
 * takes to scroll has none and shuts then. Answers how to stop listening: what waits is dropped,
 * so a piece that click has shut already is not shut twice.
 */
export function listenAway(outside: (target: Element) => boolean, away: () => void) {
  let armed = false;
  let wait: ReturnType<typeof setTimeout> | undefined;
  const after = (ms: number) => {
    if (!armed) return;
    clearTimeout(wait);
    wait = setTimeout(() => {
      armed = false;
      away();
    }, ms);
  };
  const down = (e: Event) => {
    if (outside(e.target as Element)) armed = true;
  };
  const lifted = () => after(CLICK_MS);
  // past every handler of that click, whichever stops it on its way
  const done = () => after(0);
  const heard = [
    ["pointerdown", down],
    ["pointerup", lifted],
    ["pointercancel", done],
    ["click", done],
  ] as const;
  for (const [on, f] of heard) window.addEventListener(on, f, true);
  return () => {
    clearTimeout(wait);
    for (const [on, f] of heard) window.removeEventListener(on, f, true);
  };
}

export function useAway(
  box: RefObject<Element | null>,
  onAway: (() => void) | undefined,
  keeps?: (target: Element) => boolean,
) {
  const last = useRef({ onAway, keeps });
  last.current = { onAway, keeps };
  const on = !!onAway;
  useEffect(() => {
    if (!on) return;
    return listenAway(
      (t) => !last.current.keeps?.(t) && !!box.current && !box.current.contains(t),
      () => last.current.onAway?.(),
    );
  }, [box, on]);
}
