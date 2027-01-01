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

/** How many moves the page's own anchor is off for. */
let moving = 0;

/**
 * The browser keeps its place by a thing of its choice, and slides the page by what grew above that:
 * off as long as a part moves, and no longer, or what is drawn late above would push the page
 * (W-273 (5)). Gives back the end of it, which counts once.
 */
function anchorOff(): () => void {
  const page = document.documentElement.style;
  moving++;
  page.overflowAnchor = "none";
  let on = true;
  return () => {
    if (on && --moving === 0) page.overflowAnchor = "";
    on = false;
  };
}

/** The tile touched last, which the page follows: one tap can shut more than one part. */
let following: {
  kept: Element;
  end: number;
  shutting: Element[];
  pull: () => void;
} | null = null;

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
  const end = performance.now() + leaveMs() + 50;
  // followed already: a second part shut by the same tap is in the same pull, never counted twice
  if (following?.kept === kept) {
    following.end = end;
    following.shutting.push(above);
    return;
  }
  const from = window.scrollY;
  let [el, stood] = round[0]!;
  let was = stood + from;
  const pull = () => {
    // a key its own tap draws away (the month's tile, W-219 (7)): what it stood in is followed
    if (!el.isConnected) {
      [el, stood] = round.find(([e]) => e.isConnected)!;
      was = stood + from;
    }
    const top = el.getBoundingClientRect().top;
    const now = top + window.scrollY;
    // never past where it stood: what opens by the same tap may have scrolled it back in sight
    const up = Math.min(was - now, stood - top);
    if (up > 0) window.scrollBy(0, -up);
    was = now;
  };
  const mine = (following = { kept, end, shutting: [above], pull });
  const back = anchorOff();
  // till the parts are gone, not by the clock: a slow computer shuts them later (2 s more at most)
  const goesOn = (now: number) =>
    now < mine.end || (now < mine.end + 2000 && mine.shutting.some((p) => p.isConnected));
  const step = () => {
    // another tile touched meanwhile: its own follower goes on
    if (following !== mine) return back();
    pull();
    if (goesOn(performance.now())) requestAnimationFrame(step);
    else {
      following = null;
      back();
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
    // by its own tile: till the page is drawn without it
    const back = kept ? null : anchorOff();
    // another tile may have grown meanwhile: only this one is shut
    const done = () => {
      set((now) => (now === key ? null : now));
      if (back) requestAnimationFrame(() => requestAnimationFrame(back));
    };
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
      () => back?.(),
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
    const back = grown.byHand.current ? anchorOff() : null;
    // a tap shuts what is open elsewhere (`shut-outside.ts`); a hold's lift is no tap: said here
    if (grown.byHand.current)
      for (const [other, shutIt] of drawn)
        // one drawn inside this very part came with it
        if (!other.contains(t) && !p.contains(other)) shutIt(t);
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
      const move = grown.swapped.current ? null : play(p, false);
      const end = () => requestAnimationFrame(() => back?.());
      if (move) move.finished.then(end, end);
      else requestAnimationFrame(end);
    }
    return () => {
      back?.();
      // gone in this same instant, not a frame later: on a slow page that frame is long in coming
      void Promise.resolve().then(() => following?.pull());
      drawn.delete(p);
      apart();
      row.style.removeProperty("--bridge");
    };
    // once, as it is drawn: a part is one tile's
  }, []);
  const keep = () => grown?.at.current;
  useShutOutside(part, grown && { run: shut, keep, spare: grown.spare });
  return part;
}
