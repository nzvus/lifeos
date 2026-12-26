/**
 * MonthGrid (W-219, PAT-13): one month of days, the weekdays' letters over it, blank cells outside
 * it. The one grid of the kit: under Oggi's title (`DateNav`), the days of a period (`RangeNav`),
 * the days of one thing (`Time`). What a day is there — a link or a key, its mark, its words —
 * is `cell`'s, asked for each day.
 */
import type { ComponentProps, ReactNode } from "react";
import { monthOf } from "./calendar";
import { Glyph } from "./Glyph";
import { WORDS } from "./words";

export type MonthCell = {
  /** What it is, in the stylesheet's words: «today», «future». */
  mark?: string;
  /** The day and its state, for a screen reader. */
  label: string;
  /** The day has a page of its own. */
  href?: string;
  /** With no page: the key it is. */
  press?: Omit<ComponentProps<"button">, "className" | "aria-label" | "type"> & {
    "data-day"?: string;
  };
  /** With its number: the voto's dot, a count's bar. */
  drawn?: ReactNode;
};

/** The voto's dot under a day's number. */
export const MonthDot = ({ tone }: { tone: string }) => (
  <span className="dot" style={{ background: tone }} />
);

export function MonthGrid({
  day,
  label,
  repeats = [],
  cell,
}: {
  /** Any day of the month. */
  day: string;
  label: string;
  /** The weekdays on which something comes back, Monday 1 … Sunday 7: their letter says so. */
  repeats?: readonly number[];
  cell: (day: string) => MonthCell;
}) {
  const m = monthOf(day);
  return (
    <div className="k-month" role="grid" aria-label={label}>
      {["L", "M", "M", "G", "V", "S", "D"].map((h, i) =>
        repeats.includes(i + 1) ? (
          <span key={i} className="h again">
            {h}
            <Glyph
              of={{ ui: "refresh" }}
              size="xs"
              decorative={false}
              said={WORDS.time.again}
            />
          </span>
        ) : (
          <span key={i} className="h">
            {h}
          </span>
        ),
      )}
      {Array.from({ length: m.lead }, (_, i) => (
        <span key={"b" + i} className="c out" />
      ))}
      {m.days.map((d) => {
        const c = cell(d);
        const cls = "c" + (c.mark ? " " + c.mark : "");
        const inside = (
          <>
            <span>{Number(d.slice(8))}</span>
            {c.drawn}
          </>
        );
        return c.href !== undefined ? (
          <a key={d} href={c.href} className={cls} aria-label={c.label}>
            {inside}
          </a>
        ) : (
          <button key={d} type="button" className={cls} aria-label={c.label} {...c.press}>
            {inside}
          </button>
        );
      })}
    </div>
  );
}
