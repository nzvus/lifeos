/**
 * ChartHead (his Q-250 (a) and 2 Dec «in alto a sinistra metti l'icona… in una tile piccola»;
 * VIS-115): the one top of every time chart — Trend, Andamento, Chart, DayHours. One row of the
 * round-17 key tiles: the thing's icon in a small tile first, its value · unit · arrow in its
 * quality's colour when no other head says it (rule 03), then the chart's own tiles (its lines,
 * its sentence, its level, its reading) as children. No state: each chart keeps its own taps.
 */
import type { ReactNode } from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export type ChartHeadValue = {
  value: string;
  unit?: string;
  arrow?: "up" | "down";
  /** Its quality: the value and its arrow in that colour. */
  tone?: "good" | "warn" | "bad";
};

export function ChartHead({
  glyph,
  head,
  children,
  hidden = false,
}: {
  glyph: GlyphOf;
  head?: ChartHeadValue | null | undefined;
  children?: ReactNode;
  /** Under a chart's own tap target (Andamento): read by its label, not twice. */
  hidden?: boolean;
}) {
  return (
    <div className="k-chead" {...(hidden ? { "aria-hidden": true } : { role: "group" })}>
      <span className="k-chead-icon">
        <Glyph of={glyph} size="s" />
      </span>
      {head && (
        <span className={"k-chead-val" + (head.tone ? " " + head.tone : "")}>
          <b>{head.value}</b>
          {head.unit && <span>{F.unit(head.unit)}</span>}
          {head.arrow && (
            <i aria-label={head.arrow === "up" ? "in salita" : "in discesa"}>
              {head.arrow === "up" ? "↗" : "↘"}
            </i>
          )}
        </span>
      )}
      {children}
    </div>
  );
}
