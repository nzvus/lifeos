"use client";
/**
 * One list for every page (PAT-40, his §239): the first 10 rows, then a «+10» tile at the end
 * that shows the next ten, again and again, until the list is whole (VIS-110's one exception:
 * the list's next rows). The page grows; no box of its own, no «Mostra meno».
 * Rows come from the server as children; the list only windows them, so a tap asks nothing.
 * A new search or sort remounts it (the caller's `key`) and starts from the first ten.
 */
import { Children, useState, type ComponentProps, type ReactNode } from "react";
import { LIST_STEP, LIST_WINDOW, listWindow } from "./list";
import { WORDS } from "./words";

/** «+N»: the tile that brings the next ones, at a list's end or at an end of the days (`Time`). */
export const MoreKey = ({
  n,
  label,
  press,
}: {
  n: number;
  label: string;
  /** Its touch, as its place takes one. */
  press: Pick<ComponentProps<"button">, "onClick" | "onPointerDown">;
}) => (
  <button
    type="button"
    className="k-chip k-hchip k-listnext"
    aria-label={label}
    {...press}
  >
    +{n}
  </button>
);

/**
 * How many are shown, and the «+N» tile that shows the next ones (null when none is left): for
 * what is no column of rows — tiles in a grid, days in a line. `List` is drawn with it.
 */
export function useNext(
  total: number,
  window = LIST_WINDOW,
  step = LIST_STEP,
  exact = false,
): { shown: number; more: ReactNode } {
  const [taps, setTaps] = useState(0);
  const { shown, rest, next } = listWindow(total, taps, window, step, exact);
  return {
    shown,
    more:
      rest > 0 ? (
        <MoreKey
          n={next}
          label={WORDS.showNext(next, rest)}
          press={{ onClick: () => setTaps(taps + 1) }}
        />
      ) : null,
  };
}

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
  const { shown, more } = useNext(rows.length, window, step);
  return (
    <div className={"k-stack g" + gap} role="list" aria-label={label}>
      {rows.slice(0, shown).map((r, i) => (
        <div key={i} role="listitem">
          {r}
        </div>
      ))}
      {more}
    </div>
  );
}
