"use client";
/**
 * A criterion's «cos'è» in an open score (PAT-51, Q-235 (a)): its info tile as a row of the
 * criteria's own grid, right under its criterion, framed in its colour (PAT-13 «an open piece»,
 * Q-470 (V)). It tells its height, so the panel grows by it and the view keys beside the panel
 * fill the new height — a piece that grows leaves no empty space beside it (his W-169).
 */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { InfoTile } from "./InfoTile";
import { F } from "./format";

export function ScoreAsk({
  order,
  tone,
  onHeight,
  of,
  how,
  onShut,
}: {
  /** A tap outside it and outside the criteria unpicks the criterion (Q-472 (b)). */
  onShut?: () => void;
  /** Its place among the grid's rows (the criteria are ordered in tens). */
  order: number;
  /** The criterion's colour. */
  tone: string;
  /** Its height, each time it changes (its text opened whole); 0 when it leaves. */
  onHeight: (px: number) => void;
  /** The criterion asked: its name, its points of its weight, what it is judged against. */
  of: {
    k: string;
    name: string;
    weight: number;
    score: number;
    against?: string | undefined;
    why?: string | undefined;
  };
  /** «Come valutiamo» for this score: the «?» opens it at this criterion. */
  how?: string | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const tell = () => onHeight(el.offsetHeight);
    tell();
    // brought whole into view in the panel that scrolls (a criterion low in it) — the panel
    // only, after it has grown: the page is never moved (the gallery's page jumped to it)
    const frame = requestAnimationFrame(() => {
      const panel = el.closest(".k-voto-grid");
      if (!panel) return;
      const a = el.getBoundingClientRect();
      const b = panel.getBoundingClientRect();
      if (a.bottom > b.bottom) panel.scrollTop += a.bottom - b.bottom;
      else if (a.top < b.top) panel.scrollTop -= b.top - a.top;
    });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(tell);
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      onHeight(0);
    };
  }, [onHeight]);
  return (
    <div
      ref={ref}
      className="k-voto-ask"
      style={{ order, "--id": tone } as CSSProperties}
    >
      <InfoTile
        title={of.name}
        note={
          <>
            {"· "}
            {/* the judged number with its VIS-21 mark and colour (Q-473 (C), W-131) */}
            <b
              className="k-term"
              style={{ "--term": F.judge(of.score * 100).tone } as CSSProperties}
            >
              <span className={F.judge(of.score * 100).cls} aria-hidden="true" />
              {F.n(of.weight * 100 * of.score, 0) + " su " + F.n(of.weight * 100, 0)}
            </b>
            {of.against ? " · " + of.against : ""}
          </>
        }
        text={of.why ?? ""}
        explain={{ tone }}
        {...(onShut ? { shut: { run: onShut, keep: (t) => t.closest(".k-kcols") } } : {})}
        {...(how
          ? { why: { href: how + "#c-" + of.k, label: "Come valutiamo: " + of.name } }
          : {})}
      />
    </div>
  );
}
