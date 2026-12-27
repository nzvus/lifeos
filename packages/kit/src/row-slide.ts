"use client";
/**
 * A tapped chip opens under the finger (W-214, Q-646 (a); PAT-103): in a sideways row of things
 * the one chosen is the open one, wider than when small. After a tap the row slides, by its own
 * scroll and never the page's, so that chip is whole, clear of the faded edges and still under
 * the finger; where the scroll's ends stop the slide, the chip is widened up to the finger. The
 * move is VIS-90's one timing, drawn from where each chip was; under reduced motion it is done.
 */
import { useLayoutEffect, useRef, type MouseEvent, type RefObject } from "react";

/** The faded edge of a sideways row (kit.css `k-doors-edge`), px. */
const FADE = 32;
/** An end with nothing past it has no fade: only the chip's own ring. */
const END = 2;
/** The chip reaches past the finger by this much, px. */
const UNDER = 8;

/**
 * Where a chip's left edge goes, px from the row's: as near as it can to where it was, whole and
 * clear of both fades where the row has the room, never off the finger. Pure.
 */
export function chipLeft(c: {
  /** The row's width; the chip's, open. */
  row: number;
  width: number;
  /** Its left edge when tapped, and the finger, both from the row's left. */
  was: number;
  x: number;
  /** Nothing before it, nothing after it. */
  first: boolean;
  last: boolean;
}): number {
  const left = c.first ? END : FADE;
  const right = c.last ? END : FADE;
  // no room for both fades: what is left is shared, a chip wider than its row starts at its edge
  const room = Math.max(0, c.row - c.width);
  const k = Math.min(1, room / (left + right));
  const whole = Math.max(left * k, Math.min(c.was, c.row - right * k - c.width));
  return Math.min(Math.max(whole, c.x + UNDER - c.width), c.x - UNDER);
}

type Tap = { el: HTMLElement; x: number; scroll: number; was: Map<Element, DOMRect> };

/**
 * The row's click handler (`onClickCapture`), on a row whose chips are its direct children.
 * `on`: the key of the one open; opened by no tap (its box just opened, the session goes on to
 * the next esercizio) it is brought into view too, by the least scroll. `off`: chips never grow.
 */
export function useRowSlide(
  ref: RefObject<HTMLDivElement | null>,
  on: string | null | undefined,
  off = false,
) {
  const tap = useRef<Tap | null>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    const t = tap.current;
    tap.current = null;
    if (!row || off) return;
    const chips = [...row.children] as HTMLElement[];
    for (const c of chips) c.style.minWidth = "";
    const box = row.getBoundingClientRect();
    const open = chips.find((c) => c.getAttribute("aria-pressed") === "true");
    // the tapped one, open now or put back; a row scrolled since (a slow save) is left alone
    if (t && row.contains(t.el) && Math.abs(row.scrollLeft - t.scroll) < 2) {
      const at = chips.indexOf(t.el);
      const to = chipLeft({
        row: box.width,
        width: t.el.getBoundingClientRect().width,
        was: t.was.get(t.el)!.left - box.left,
        x: t.x - box.left,
        first: at === 0,
        last: at === chips.length - 1,
      });
      row.scrollLeft += t.el.getBoundingClientRect().left - box.left - to;
      const r = t.el.getBoundingClientRect();
      if (t.x > r.right - UNDER + 2)
        t.el.style.minWidth = Math.ceil(t.x + UNDER + 2 - r.left) + "px";
      return glide(row, chips, t.was);
    }
    if (!open) return;
    const r = open.getBoundingClientRect();
    if (r.left < box.left) row.scrollLeft -= box.left - r.left + FADE;
    else if (r.right > box.right - FADE) row.scrollLeft += r.right - box.right + FADE;
  }, [ref, on, off]);
  return (e: MouseEvent<HTMLDivElement>) => {
    const row = e.currentTarget;
    const el = [...row.children].find((c) => c.contains(e.target as Node));
    if (off || !(el instanceof HTMLElement) || !el.hasAttribute("aria-pressed")) return;
    const was = new Map([...row.children].map((c) => [c, c.getBoundingClientRect()]));
    const r = was.get(el)!;
    // a key press has no finger: the chip's middle
    const x = e.detail === 0 ? r.left + r.width / 2 : e.clientX;
    tap.current = { el, x, scroll: row.scrollLeft, was };
  };
}

/** Each chip drawn from where it was to where it is: only a drawing, the layout is done. */
function glide(
  row: HTMLElement,
  chips: readonly HTMLElement[],
  was: ReadonlyMap<Element, DOMRect>,
) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const css = getComputedStyle(row);
  const time = css.getPropertyValue("--t-box").trim();
  const duration = parseFloat(time) * (time.endsWith("ms") ? 1 : 1000);
  if (!(duration > 0)) return;
  const easing = css.getPropertyValue("--ease").trim() || "ease";
  for (const c of chips) {
    const a = was.get(c);
    if (!a) continue;
    const b = c.getBoundingClientRect();
    const dx = a.left - b.left;
    const more = Math.max(0, b.width - a.width);
    if (Math.abs(dx) < 1 && more < 1) continue;
    // 8 px more below: a grown tile's ground runs down there into its part
    c.animate(
      [
        {
          transform: `translateX(${dx}px)`,
          clipPath: `inset(0 ${more}px -8px 0 round 8px)`,
        },
        { transform: "none", clipPath: "inset(0 0 -8px 0 round 8px)" },
      ],
      { duration, easing },
    );
  }
}
