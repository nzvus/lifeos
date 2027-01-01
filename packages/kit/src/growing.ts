"use client";
/**
 * How a grown tile's part moves, joins its tile and shuts (PAT-13; which one is grown: `useGrown`).
 * The move is 240 ms to come and 180 to go (VIS-90), none under reduced motion. Used by the part
 * alone (`GrownPart`), so it comes late with it (W-237).
 */
import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import type { Grown } from "./grown";
import { holdPage } from "./hold-page";
import { joinCorners, keepJoined } from "./join";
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
 * and how round the part's corners are, the tile standing above them (`join.ts`).
 */
function join(tile: Element, part: HTMLElement) {
  const t = tile.getBoundingClientRect();
  const p = part.getBoundingClientRect();
  tile.parentElement?.style.setProperty("--bridge", Math.max(0, p.top - t.bottom) + "px");
  joinCorners(tile, part);
}

/** Until when the page follows the tile touched last: one tap can shut more than one part. */
let following: { kept: Element; end: number } | null = null;

/**
 * What shuts above the tile touched pulls it up from under the finger: as long as it shuts the page
 * is scrolled by as much (W-273 (9)). By its place on the page, so the finger's own scroll stays;
 * the browser's own answer to the same pull is off meanwhile, or the two would add up.
 */
function keepStill(touched: Element, above: Element) {
  // the key, not the drawing or the word in it: those move inside a tile that takes its name
  const kept = touched.closest("button, a, [role=button]") ?? touched;
  // what stands on the screen, not on the page (a toast, the dock, a stuck band), is never pulled:
  // its place on the page is the scroll itself, and following it would scroll without end
  const round: [Element, number][] = [];
  for (let e: Element | null = kept; e; e = e.parentElement) {
    if (/fixed|sticky/.test(getComputedStyle(e).position)) return;
    round.push([e, e.getBoundingClientRect().top]);
  }
  if (!(above.compareDocumentPosition(kept) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
  const page = document.documentElement.style;
  const end = performance.now() + leaveMs() + 50;
  // followed already: a second part shut by the same tap is in the same pull, never counted twice
  if (following?.kept === kept) {
    following.end = end;
    return;
  }
  const mine = (following = { kept, end });
  const from = window.scrollY;
  let [el, stood] = round[0]!;
  let was = stood + from;
  page.overflowAnchor = "none";
  const step = () => {
    // another tile touched meanwhile: its own follower goes on
    if (following !== mine) return;
    // a key its own tap draws away (the month's tile, W-219 (7)): what it stood in is followed
    if (!el.isConnected) {
      [el, stood] = round.find(([e]) => e.isConnected)!;
      was = stood + from;
    }
    const top = el.getBoundingClientRect().top;
    const now = top + window.scrollY;
    // never past where it stood: what opens by the same tap may have scrolled it back in sight
    const back = Math.min(was - now, stood - top);
    if (back > 0) window.scrollBy(0, -back);
    was = now;
    if (performance.now() < mine.end) requestAnimationFrame(step);
    else {
      following = null;
      page.overflowAnchor = "";
    }
  };
  requestAnimationFrame(step);
}

/** The parts drawn now: one grown by a hand shuts the others. */
const drawn = new Map<Element, (kept: Element) => void>();

/** The part's element, moved and joined as long as it is drawn: a tile's part is drawn anew. */
export function useGrowing(grown: Grown | undefined) {
  const part = useRef<HTMLDivElement | null>(null);
  const leaving = useRef(false);

  const shut = (kept?: Element) => {
    const el = part.current;
    if (!grown || !el || leaving.current) return;
    const { at, key, set } = grown;
    holdPage();
    if (kept) keepStill(kept, el);
    // another tile may have grown meanwhile: only this one is shut
    const done = () => set((now) => (now === key ? null : now));
    // a key held inside it goes with it: its tile takes the focus back
    if (el.contains(document.activeElement))
      (at.current?.matches("button")
        ? at.current
        : at.current?.querySelector<HTMLElement>("button")
      )?.focus({ preventScroll: true });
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
    // a tap shuts what is open elsewhere (`shut-outside.ts`); a hold's lift is no tap: said here
    if (grown.byHand.current)
      for (const [other, shutIt] of drawn) if (!other.contains(t)) shutIt(t);
    drawn.set(p, (kept) => grown.leave.current?.(kept));
    // grown by a hand, not drawn so: it and its end come in sight by the least, and it moves
    if (grown.byHand.current) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    // its row slid sideways, or drawn again at another size, too
    const apart = keepJoined(row, p, () => join(t, p));
    // its row may be sliding it under the finger (`row-slide.ts`): joined again where it stops
    void Promise.allSettled((t.getAnimations?.() ?? []).map((a) => a.finished)).then(
      () => p.isConnected && t.isConnected && join(t, p),
    );
    if (grown.byHand.current) {
      p.scrollIntoView({ block: "nearest" });
      if (!grown.swapped.current) play(p, false);
    }
    return () => {
      drawn.delete(p);
      apart();
      row.style.removeProperty("--bridge");
    };
    // once, as it is drawn: a part is one tile's
  }, []);
  useShutOutside(part, grown && { run: shut, keep: () => grown.at.current });
  return part;
}
