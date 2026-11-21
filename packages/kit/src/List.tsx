"use client";
/**
 * One list for every page (PAT-40, his §239): the first 10 rows, then a «+10» tile at the end
 * that shows the next ten, again and again, until the list is whole (VIS-110's one exception:
 * the list's next rows). The page grows; no box of its own, no «Mostra meno».
 * Rows come from the server as children; the list only windows them, so a tap asks nothing.
 * A new search or sort remounts it (the caller's `key`) and starts from the first ten.
 */
import { Children, useState, type ReactNode } from "react";
import { LIST_STEP, LIST_WINDOW, listWindow } from "./list";
import { WORDS } from "./words";

export function List({
  children,
  label,
  window = LIST_WINDOW,
  step = LIST_STEP,
  gap = 2,
}: {
  children: ReactNode;
  /** What the list holds, for screen readers («Le pesate»). */
  label: string;
  window?: number;
  step?: number;
  gap?: 1 | 2 | 3;
}) {
  const rows = Children.toArray(children);
  const [taps, setTaps] = useState(0);
  const { shown, rest, next } = listWindow(rows.length, taps, window, step);
  return (
    <div className={"k-stack g" + gap} role="list" aria-label={label}>
      {rows.slice(0, shown).map((r, i) => (
        <div key={i} role="listitem">
          {r}
        </div>
      ))}
      {rest > 0 && (
        <button
          type="button"
          className="k-chip k-hchip k-listnext"
          aria-label={WORDS.showNext(next, rest)}
          onClick={() => setTaps(taps + 1)}
        >
          +{next}
        </button>
      )}
    </div>
  );
}
