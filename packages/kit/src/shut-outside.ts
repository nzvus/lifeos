"use client";
/**
 * A «cos'è» tile goes at a tap outside it (PAT-51; Q-472 (b), his «yc» 12 Dec; his W-131 «Le info
 * dovrebbero scomparire al tocco di altro? Magari solo alcune sono permanenti?»). `run`: the
 * caller's shut (its own state: the fact, the prep's words, the criterion picked). `keep`: the row
 * its key stands in — a tap there is the row's (its key shuts it, a sibling shows its own). A tile
 * nobody opened (the gym's advice, «Come valutiamo») is given no `Shut` and stays.
 */
import { useEffect, useRef, type RefObject } from "react";
import { heldLift } from "./hold";

export type Shut = {
  /** `kept`: what the tap outside fell on, to stay where it is on the screen. */
  run: (kept?: Element) => void;
  /** The row its key stands in, found from the tile. */
  keep?: (tile: Element) => Element | null | undefined;
  /** A tap there does its own job and leaves it open. */
  spare?: ((t: Element) => boolean) | undefined;
};

/** The row drawn just before the tile (or before its wrapper `up`). */
export const rowBefore =
  (up?: string) =>
  (tile: Element): Element | null =>
    (up ? tile.closest(up) : tile)?.previousElementSibling ?? null;

/** Whether a tap on `t` shuts the tile: outside it and its key's row, and no hold's lift. */
export function shutsAt(own: Element | null, s: Shut, t: Element): boolean {
  const mine = own?.contains(t) || (own && s.keep?.(own)?.contains(t));
  return !!own && !heldLift() && !mine && !s.spare?.(t);
}

export function useShutOutside(tile: RefObject<Element | null>, shut: Shut | undefined) {
  // the caller's latest `run` and `keep`, without listening again at each render
  const now = useRef(shut);
  useEffect(() => {
    now.current = shut;
  });
  const on = !!shut;
  useEffect(() => {
    if (!on) return;
    // a click, not a pointerdown: a finger landing to scroll is no tap (memory no-active-motion)
    const out = (e: MouseEvent) => {
      const t = e.target as Element;
      const s = now.current;
      if (s && shutsAt(tile.current, s, t)) s.run(t);
    };
    document.addEventListener("click", out, true);
    return () => document.removeEventListener("click", out, true);
  }, [on, tile]);
}
