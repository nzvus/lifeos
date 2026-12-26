"use client";
/**
 * A tile that grows where it stands (PAT-13 «One tile, one move»; his 26 Dec: «deve essere
 * semplicemente che tocchi, la stessa si estende, non è che se ne apre un'altra a fianco… queste
 * cose dovrebbero essere comuni per tutti i comportamenti delle tile»). One tap, and the same tile,
 * at the same place in its row or grid, takes the whole width and grows downward, what it holds
 * inside it; a tap on its head, a tap outside or Esc shuts it. One tile of a row at a time. The
 * caller keeps the tile's element and draws the rest inside while `key` is its own; the move is
 * 240 ms to come and 180 to go (VIS-90), none under reduced motion.
 *
 * A row that scrolls sideways shows it from its left edge, and comes back where it was: its other
 * tiles stay on the page, on both sides of it.
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { leaveMs, msOf } from "./leave";
import { useShutOutside } from "./shut-outside";

/** Where the tile stood before it grew: its place on screen is the way back. */
type Small = { left: number; width: number; height: number };

const styled = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** The small tile and the grown one as one move: its height, and its sides cut to where it was. */
function play(el: Element, small: Small, out: boolean): Animation | null {
  const ms = out ? leaveMs() : leaveMs() && msOf(styled("--t-move"));
  if (!ms || !el.animate) return null;
  const r = el.getBoundingClientRect();
  const left = Math.max(0, small.left - r.left);
  const right = Math.max(0, r.right - small.left - small.width);
  const round = getComputedStyle(el).borderTopLeftRadius;
  const frame = (h: number, l: number, rt: number) => ({
    height: h + "px",
    overflow: "hidden",
    clipPath: `inset(0 ${rt}px 0 ${l}px round ${round})`,
  });
  const move = [frame(small.height, left, right), frame(r.height, 0, 0)];
  return el.animate(out ? move.reverse() : move, {
    duration: ms,
    easing: styled("--ease") || "ease",
    // the way out holds its last frame until the small tile is drawn
    ...(out ? { fill: "forwards" as const } : {}),
  });
}

export function useGrown(start: string | null = null) {
  const [key, setKey] = useState(start);
  const tile = useRef<HTMLElement | null>(null);
  const small = useRef<Small | null>(null);
  const leaving = useRef<Animation | null>(null);

  const grow = (next: string, from: Element) => {
    leaving.current?.cancel();
    leaving.current = null;
    const r = from.closest("[data-grow]")?.getBoundingClientRect();
    small.current = r ? { left: r.left, width: r.width, height: r.height } : null;
    setKey(next);
  };
  const shut = () => {
    if (leaving.current) return;
    const el = tile.current;
    const gone = key;
    // another tile may have grown meanwhile: only this one is shut
    const done = () => setKey((now) => (now === gone ? null : now));
    // a key held inside it goes with it: its head takes the focus back
    if (el?.contains(document.activeElement))
      el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    const move = el && small.current ? play(el, small.current, true) : null;
    if (!move) return done();
    leaving.current = move;
    move.finished.then(
      () => {
        flushSync(done);
        move.cancel();
        leaving.current = null;
      },
      () => {},
    );
  };
  useLayoutEffect(() => {
    const el = tile.current;
    const row = el?.parentElement;
    if (key === null || !el || !row) return;
    const before = row.scrollLeft;
    const pad = parseFloat(getComputedStyle(row).paddingLeft) || 0;
    if (row.scrollWidth > row.clientWidth)
      row.scrollLeft +=
        el.getBoundingClientRect().left - row.getBoundingClientRect().left - pad;
    // grown by a hand, not drawn so: it moves, and its end comes in sight by the least
    if (small.current) {
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
      play(el, small.current, false);
    }
    return () => {
      row.scrollLeft = before;
    };
  }, [key]);
  useShutOutside(tile, key === null ? undefined : { run: shut });

  return {
    key,
    shut,
    /** The tap that grows it, and shuts it when it is grown. */
    toggle: (of: string, from: Element) => (key === of ? shut() : grow(of, from)),
    grow,
    /** What the tile's element carries, grown or not. */
    tile: (of: string) =>
      key === of
        ? {
            "data-grow": of,
            ref: tile as React.RefObject<never>,
            onKeyDown: (e: KeyboardEvent) => {
              if (e.key !== "Escape") return;
              e.stopPropagation();
              shut();
            },
          }
        : { "data-grow": of },
  };
}
