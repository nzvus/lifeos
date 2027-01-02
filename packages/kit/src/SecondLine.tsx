"use client";
/**
 * The second line of a box's head (PAT-102, VIS-111): one quiet tile under icon, name and value,
 * two lines at most, one where the look gives it one (a shut row: the style's line clamp says how
 * many). Longer, it stops at the last words that end a fact within them, and
 * nothing is lost: a tap shows it whole in place, a tap again folds it, as an explained fact's
 * tile (`InfoTile`, rule 05), with the same corner «a tap opens» (Q-462 (A)).
 */
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Where its words may stop: after a fact («a · b»), a sentence or an item of a list. */
export const stops = (text: string) =>
  [...text.matchAll(/ · |[.,:;] (?!·)/g)].map((m) => m.index);

export function SecondLine({ text }: { text: string }) {
  const tile = useRef<HTMLElement>(null);
  const [whole, setWhole] = useState(false);
  // how much of it its lines hold: null, all of it (or not measured yet)
  const [end, setEnd] = useState<number | null>(null);
  const words = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (whole || end !== null) return;
    const node = words.current?.firstChild;
    if (!node) return;
    const lines = Number(getComputedStyle(words.current!).webkitLineClamp) || 2;
    const fits = (to: number) => {
      const r = document.createRange();
      r.setStart(node, 0);
      r.setEnd(node, to);
      return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size <= lines;
    };
    if (fits(text.length)) return;
    const at = stops(text).filter(fits).at(-1);
    setEnd(at ?? text.length);
  }, [text, whole, end]);
  // measured again on another width (a phone turned); other words are another line (its key)
  const cut = end !== null;
  useLayoutEffect(() => {
    const t = tile.current;
    if (!t) return;
    let width = t.clientWidth;
    const watch = new ResizeObserver(() => {
      if (t.clientWidth === width) return;
      width = t.clientWidth;
      setEnd(null);
    });
    watch.observe(t);
    return () => watch.disconnect();
    // cut, it is another element: a button
  }, [cut]);
  const line = <span ref={words}>{whole || !cut ? text : text.slice(0, end)}</span>;
  return !cut ? (
    <span ref={tile} className="k-meta k-sub">
      {line}
    </span>
  ) : (
    <button
      ref={tile as RefObject<HTMLButtonElement>}
      type="button"
      className={"k-meta k-sub k-opens" + (whole ? " whole" : "")}
      aria-expanded={whole}
      onClick={() => setWhole((w) => !w)}
    >
      {line}
    </button>
  );
}
