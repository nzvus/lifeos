"use client";
/**
 * A tile that grows where it stands (PAT-13 «One tile, one move»; his 26 Dec: «deve essere
 * semplicemente che tocchi, la stessa si estende, non è che se ne apre un'altra a fianco… queste
 * cose dovrebbero essere comuni per tutti i comportamenti delle tile»). One tap, and the tile keeps
 * its place and its size, its ground running down into a part as wide as its row (`GrownPart`), as
 * a folder's tab does: its neighbours do not move sideways. A tap on it, a tap outside or Esc shuts
 * it. One tile of a row at a time. The move is 240 ms to come and 180 to go (VIS-90), none under
 * reduced motion.
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { flushSync } from "react-dom";
import { leaveMs, msOf } from "./leave";
import { loadInside, useInside } from "./inside-late";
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

export function useGrown(start: string | null = null) {
  const inside = useInside();
  const [key, setKey] = useState(start);
  const tile = useRef<HTMLElement | null>(null);
  const part = useRef<HTMLDivElement | null>(null);
  const byHand = useRef(false);
  const leaving = useRef<Animation | null>(null);

  const grow = (next: string) => {
    leaving.current?.cancel();
    leaving.current = null;
    byHand.current = true;
    if (inside) setKey(next);
    else
      loadInside().then(
        () => setKey(next),
        () => {},
      );
  };
  const shut = () => {
    if (leaving.current) return;
    const el = part.current;
    const gone = key;
    // another tile may have grown meanwhile: only this one is shut
    const done = () => setKey((now) => (now === gone ? null : now));
    // a key held inside it goes with it: its tile takes the focus back
    if (el?.contains(document.activeElement))
      tile.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    const move = el && byHand.current ? play(el, true) : null;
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
    const t = tile.current;
    const p = part.current;
    const row = t?.parentElement;
    if (key === null || !t || !p || !row) return;
    // grown by a hand, not drawn so: it and its end come in sight by the least, and it moves
    if (byHand.current) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    const again = () => join(t, p);
    again();
    if (byHand.current) {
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
    // `inside` come late: a tile drawn open has its part only now
  }, [key, inside]);
  useShutOutside(
    part,
    key === null ? undefined : { run: shut, keep: () => tile.current },
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    shut();
  };
  return {
    key,
    /** The pieces its part is made of; null till they are here, and no tile grows. */
    inside,
    shut,
    /** The tap that grows it, and shuts it when it is grown. */
    toggle: (of: string) => (key === of ? shut() : grow(of)),
    /** What the tile's element carries, grown or not. */
    tile: (of: string) =>
      key === of
        ? { "data-grow": of, ref: tile as Ref<never>, onKeyDown }
        : { "data-grow": of },
    /** What its part carries (`GrownPart`). */
    part: { ref: part, onKeyDown },
  };
}

export type Grown = ReturnType<typeof useGrown>;
