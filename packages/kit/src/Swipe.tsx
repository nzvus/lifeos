"use client";
/**
 * Swipe — a sideways swipe on what it wraps goes to the page before or after
 * (ledger UI-76: no ‹ › arrows on the phone; the developer, 30 Oct: «le frecce
 * di navigazione rompono tutto»). Links, not state: it only changes the page.
 *
 * On a computer (ledger UI-98, his 3 Nov «da pc come si scorre tra le
 * settimane, mesi?») the same move has three more ways: two small arrows on
 * the sides, shown only where there is a mouse (`hover: hover` and `pointer:
 * fine`, kit.css `.k-side`), the keys ← → (`keys`, one per page) and a
 * sideways scroll of the touchpad.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { useGo } from "./go";
import { lockAxis, slideTo, type Drag } from "./swipe-axis";

const WHEEL = 120;

/** The pointer and wheel handlers of a strip that moves to `prev` / `next`. */
export function useSideMove(
  prev: string | null,
  next: string | null,
  keys = false,
  onGo?: () => void,
  into?: (to: string) => void,
) {
  const start = useRef<Drag | null>(null);
  const wheel = useRef({ sum: 0, at: 0 });
  // the app's move when it gave one (task 6, DT-62), else a page load
  const page = useGo();
  const move = into ?? page;
  const go = (to: string | null) => {
    if (!to) return;
    onGo?.();
    move(to);
  };
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))
        return;
      if (e.key === "ArrowLeft" && prev) go(prev);
      if (e.key === "ArrowRight" && next) go(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, prev, next, move]);
  return {
    onPointerDown: (e: { clientX: number; clientY: number }) => {
      start.current = { x: e.clientX, y: e.clientY, axis: null };
    },
    onPointerMove: (e: { clientX: number; clientY: number }) => {
      const s = start.current;
      if (s) s.axis ??= lockAxis(e.clientX - s.x, e.clientY - s.y);
    },
    onPointerUp: (e: { clientX: number; clientY: number }) => {
      const s = start.current;
      start.current = null;
      // a finger that went up or down first is scrolling, wherever it lifts
      if (!s || s.axis === "v") return;
      const to = slideTo(e.clientX - s.x, e.clientY - s.y);
      if (to) go(to === "next" ? next : prev);
    },
    onPointerCancel: () => {
      start.current = null;
    },
    onWheel: (e: { deltaX: number; deltaY: number; timeStamp: number }) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      const w = wheel.current;
      if (e.timeStamp - w.at > 400) w.sum = 0;
      w.at = e.timeStamp;
      w.sum += e.deltaX;
      if (Math.abs(w.sum) > WHEEL) {
        const to = w.sum > 0 ? next : prev;
        w.sum = 0;
        go(to);
      }
    },
  };
}

/** The two arrows a mouse gets; hidden on a touch screen (kit.css `.k-side`). */
export function SideArrows({
  prev,
  next,
  prevLabel,
  nextLabel,
  onGo,
  move,
}: {
  prev: string | null;
  next: string | null;
  prevLabel: string;
  nextLabel: string;
  onGo?: () => void;
  move?: (to: string) => void;
}) {
  if (move)
    return [
      { to: prev, side: "prev", label: prevLabel, sign: "‹" },
      { to: next, side: "next", label: nextLabel, sign: "›" },
    ].map(
      ({ to, side, label, sign }) =>
        to && (
          <button
            key={side}
            type="button"
            className={"k-side " + side}
            aria-label={label}
            onClick={() => move(to)}
          >
            {sign}
          </button>
        ),
    );
  return (
    <>
      {prev && (
        <a className="k-side prev" href={prev} aria-label={prevLabel} onClick={onGo}>
          ‹
        </a>
      )}
      {next && (
        <a className="k-side next" href={next} aria-label={nextLabel} onClick={onGo}>
          ›
        </a>
      )}
    </>
  );
}

export function Swipe({
  prev,
  next,
  label,
  keys = false,
  prevLabel = "Prima",
  nextLabel = "Dopo",
  onGo,
  move,
  children,
}: {
  prev: string | null;
  next: string | null;
  label: string;
  /** ← → move it too: only the page's main strip. */
  keys?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  /** Before it goes (DateNav keeps its month open). */
  onGo?: () => void;
  /** It moves inside its piece, and `prev` and `next` are no pages (`Time`'s months). */
  move?: (to: string) => void;
  children: ReactNode;
}) {
  const side = useSideMove(prev, next, keys, onGo, move);
  return (
    <div className="k-swipe" aria-label={label} {...side}>
      {children}
      <SideArrows
        prev={prev}
        next={next}
        prevLabel={prevLabel}
        nextLabel={nextLabel}
        {...(onGo ? { onGo } : {})}
        {...(move ? { move } : {})}
      />
    </div>
  );
}
