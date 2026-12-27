"use client";
/**
 * How a grown tile's part moves, joins its tile and shuts (PAT-13; which one is grown: `useGrown`).
 * The move is 240 ms to come and 180 to go (VIS-90), none under reduced motion. Used by the part
 * alone (`GrownPart`), so it comes late with it (W-237).
 */
import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import type { Grown } from "./grown";
import { leaveMs, msOf } from "./leave";
import { useShutOutside } from "./shut-outside";

const styled = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The part runs down from the tile, and back up into it. */
function play(el: Element, out: boolean): Animation | null {
  const ms = out ? leaveMs() : leaveMs() && msOf(styled("--t-move"));
  if (!ms || !el.animate) return null;
  const at = (height: string) => ({ height, overflow: "hidden" });
  const move = [at("0px"), at(el.getBoundingClientRect().height + "px")];
  return el.animate(out ? move.reverse() : move, {
    duration: ms,
    easing: styled("--ease") || "ease",
    // the way out holds its last frame until the part is gone
    ...(out ? { fill: "forwards" as const } : {}),
  });
}

/**
 * Joins the two into one area: how far the tile's ground runs down (`--bridge`, read by the row),
 * and at which ends the part has no round corner, the tile standing right above it.
 */
function join(tile: Element, part: HTMLElement) {
  const t = tile.getBoundingClientRect();
  const p = part.getBoundingClientRect();
  tile.parentElement?.style.setProperty("--bridge", Math.max(0, p.top - t.bottom) + "px");
  part.dataset.join =
    (t.left < p.left + 1 ? "start " : "") + (t.right > p.right - 1 ? "end" : "");
}

/** The part's element, moved and joined as long as it is drawn: a tile's part is drawn anew. */
export function useGrowing(grown: Grown | undefined) {
  const part = useRef<HTMLDivElement | null>(null);
  const leaving = useRef(false);

  const shut = () => {
    const el = part.current;
    if (!grown || !el || leaving.current) return;
    const { at, key, set } = grown;
    // another tile may have grown meanwhile: only this one is shut
    const done = () => set((now) => (now === key ? null : now));
    // a key held inside it goes with it: its tile takes the focus back
    if (el.contains(document.activeElement))
      at.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    const move = grown.byHand.current ? play(el, true) : null;
    if (!move) return done();
    leaving.current = true;
    move.finished.then(
      () => flushSync(done),
      () => {},
    );
  };
  useLayoutEffect(() => {
    if (grown) grown.leave.current = shut;
  });
  useLayoutEffect(() => {
    const t = grown?.at.current;
    const p = part.current;
    const row = t?.parentElement;
    if (!grown || !t || !p || !row) return;
    // grown by a hand, not drawn so: it and its end come in sight by the least, and it moves
    if (grown.byHand.current) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    const again = () => join(t, p);
    again();
    if (grown.byHand.current) {
      p.scrollIntoView({ block: "nearest" });
      play(p, false);
    }
    // its row slid sideways, or drawn again at another size
    row.addEventListener("scroll", again, { passive: true });
    const size = new ResizeObserver(again);
    size.observe(row);
    return () => {
      row.removeEventListener("scroll", again);
      size.disconnect();
      row.style.removeProperty("--bridge");
    };
    // once, as it is drawn: a part is one tile's
  }, []);
  useShutOutside(part, grown && { run: shut, keep: () => grown.at.current });
  return part;
}
