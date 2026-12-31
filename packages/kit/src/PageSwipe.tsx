"use client";
/**
 * PageSwipe (PAT-54; his §267 (e): «non sono mai riuscito a scorrere facilmente da un giorno
 * all'altro»): a sideways swipe anywhere on the page goes to the period before or after, not only
 * on the week strip. What has its own sideways move keeps it — an entry's or a line's swipe
 * (`.k-swipe`, `.k-iswipe`), the week and the month, a row that scrolls sideways, a field, a
 * clock and what is within a finger's reach of it (`nearOwn`): the
 * swipe starts only where nothing else would take it. While the finger moves, the day it leads to
 * slides in from the side, lit once letting go would go there. Touch only: a mouse has the arrows
 * and ← → (`Swipe`). Links, not state: it only changes the page. On a page its pill is drawn in
 * `body` (a portal), so it never stands between two cards or after the dock (VIS-04, PAT-99).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { DRAG, lockAxis, nearOwn, slideTo } from "./swipe-axis";
import { useGo } from "./go";
import { holdDown } from "./hold";

/** Pieces with their own sideways gesture: a swipe starting on them is theirs. */
const OWN =
  ".k-swipe, .k-iswipe, .k-week, .k-month, .k-band, input, textarea, select, [data-own-swipe]";

/** What stands over the page: a finger there is not near what is under it. */
const OVER = ".k-dock, .k-nav, .k-toasts";

/** True when the touch starts inside something that moves sideways by itself. */
function owned(t: EventTarget | null): boolean {
  if (!(t instanceof Element)) return true;
  if (t.closest(OWN)) return true;
  for (let el: Element | null = t; el && el !== document.body; el = el.parentElement) {
    const ox = getComputedStyle(el).overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1)
      return true;
  }
  return false;
}

export function PageSwipe({
  prev,
  next,
  prevLabel,
  nextLabel,
  shown,
}: {
  prev: string | null;
  next: string | null;
  /** The period each side leads to, in words («dom 9»). */
  prevLabel: string;
  nextLabel: string;
  /** A side drawn as if dragged all the way (the gallery's photo). */
  shown?: "prev" | "next";
}) {
  const [dragged, setDrag] = useState(0);
  // the app's move when it gave one (task 6, DT-62), else a page load
  const go = useGo();
  const drag = shown ? (shown === "prev" ? 1 : -1) * DRAG : dragged;
  const start = useRef<{ x: number; y: number; axis: "h" | "v" | null } | null>(null);
  useEffect(() => {
    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      start.current =
        e.touches.length === 1 &&
        t &&
        !owned(e.target) &&
        !nearOwn(t.clientX, t.clientY, (e.target as Element).closest(OVER))
          ? { x: t.clientX, y: t.clientY, axis: null }
          : null;
    };
    const move = (e: TouchEvent) => {
      const s = start.current;
      const t = e.touches[0];
      // a finger whose hold has acted turns no page, wherever it goes (W-216)
      if (holdDown()) return cancel();
      if (!s || !t) return;
      const dx = t.clientX - s.x;
      if (s.axis === null) s.axis = lockAxis(dx, t.clientY - s.y);
      if (s.axis === "h") setDrag((dx < 0 && next) || (dx > 0 && prev) ? dx : 0);
    };
    const up = (e: TouchEvent) => {
      const s = start.current;
      const t = e.changedTouches[0];
      start.current = null;
      setDrag(0);
      if (!s || !t || s.axis !== "h") return;
      const to = slideTo(t.clientX - s.x, t.clientY - s.y);
      const href = to === "prev" ? prev : to === "next" ? next : null;
      if (href) go(href);
    };
    const cancel = () => {
      start.current = null;
      setDrag(0);
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [prev, next, go]);
  const side = drag > 0 ? "prev" : drag < 0 ? "next" : null;
  const reach = Math.min(1, Math.abs(drag) / DRAG);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!shown) setHost(document.body);
  }, [shown]);
  const pill = (
    <span
      className={"k-pgswipe" + (side ? " " + side : "") + (reach >= 1 ? " go" : "")}
      style={{ "--reach": reach } as CSSProperties}
      aria-hidden="true"
    >
      {side && (
        <span className="pill">
          {side === "prev" ? "‹ " + prevLabel : nextLabel + " ›"}
        </span>
      )}
    </span>
  );
  // the gallery draws it in place; a page, in body once mounted
  return shown ? pill : host ? createPortal(pill, host) : null;
}
