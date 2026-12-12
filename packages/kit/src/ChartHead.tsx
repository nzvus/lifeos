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
  /**
   * A level (0–1) the value is of (creatina's stores): the tile is its bar, the day card's
   * liquid on its floor (`SmallFact`, his 2 Dec «deve solo dimostrare un riempimento»; W-120).
   */
  fill?: number;
  /**
   * The value in parts, each changed by its own tap (a night's «00:43–08:44», Q-387 (a)); a part
   * with no tap is read only. With a tap, each part is its own cell with the corner, no «–»
   * (Q-494 (B)); `open` while what its tap opened shows (its edge, `aria-expanded`).
   */
  parts?: { text: string; label: string; onTap?: () => void; open?: boolean }[];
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
  // a value in parts he can change: each its own cell (Q-494 (B))
  const ends = !!head?.parts?.some((p) => p.onTap);
  return (
    <div className="k-chead" {...(hidden ? { "aria-hidden": true } : { role: "group" })}>
      <span className="k-chead-icon">
        <Glyph of={glyph} size="s" />
      </span>
      {head && (
        <span
          className={
            "k-chead-val" +
            (head.tone ? " " + head.tone : "") +
            (head.fill !== undefined ? " fill" : "") +
            (ends ? " ends" : "")
          }
        >
          <b>
            {head.parts
              ? head.parts.map((p, i) => (
                  <span key={p.label}>
                    {i > 0 && !ends && "–"}
                    {p.onTap ? (
                      <button
                        type="button"
                        className="k-misnum"
                        aria-label={p.label + " " + p.text}
                        aria-expanded={!!p.open}
                        onClick={p.onTap}
                      >
                        {p.text}
                      </button>
                    ) : (
                      p.text
                    )}
                  </span>
                ))
              : head.value}
          </b>
          {head.unit && <span>{F.unit(head.unit)}</span>}
          {head.arrow && (
            <i aria-label={head.arrow === "up" ? "in salita" : "in discesa"}>
              {head.arrow === "up" ? "↗" : "↘"}
            </i>
          )}
          {head.fill !== undefined && (
            <span
              className="k-sfact-liquid"
              style={{
                width: Math.round(Math.max(0, Math.min(1, head.fill)) * 100) + "%",
              }}
              aria-hidden="true"
            />
          )}
        </span>
      )}
      {children}
    </div>
  );
}
