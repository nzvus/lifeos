"use client";
/**
 * Trend (VIS-115; his Q-169, Q-171…Q-175, the look of round 17): a thing's lines over time
 * together — for an esercizio Forza, Volume and Voto — each in its colour on its own range, on a
 * ground of weekly lines with the months named. At its left 7 · 30 · 90 as a column spanning its
 * height; 7 days draws the week's sessions as points with their dates.
 * Its head (his Q-250 (a) and his 2 Dec «in alto a sinistra metti l'icona… in una tile piccola»):
 * one row of the round-17 key tiles over the chart — the thing's icon in a small tile at the left,
 * its value · unit · arrow in its quality's colour when no other head says it, then a tile per line
 * only when there are two or more (a tap keeps that line alone, a second brings the rest). One
 * line and no value: its own tile, so the row is always there, every chart one look. 64 px high
 * (his §8: thinner), the window numbers turned in a narrow column. The kit knows no type (PAT-81): the
 * lines, their names, the icon and the words come from the caller.
 */
import { useState, type ReactNode } from "react";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useWidth } from "./width";

export type TrendData = {
  /** One ISO day per point, oldest first. */
  days: string[];
  /** In the order of their colours; null: no value that time. */
  lines: {
    key: string;
    name: string;
    values: (number | null)[];
    dashed?: boolean;
    /** Its target range [lo, hi], drawn behind it and inside its scale (the passi's
     * 7.000–10.000, Q-183 (a)). */
    band?: [number, number];
  }[];
  /** The windows in days, the last the widest (the one shown first). */
  windows: number[];
  /** For a screen reader: «ultimi {n} giorni» ({n} the window), the chart's name. Strings
   * only: a server page passes them to this client piece. */
  words: { window: string; chart: string };
  /** The thing's icon, top left in a small tile: everything has one (his 2 Dec). */
  glyph: GlyphOf;
  /** Its value at the head, when no other head says it (rule 03). */
  head?: {
    value: string;
    unit?: string;
    arrow?: "up" | "down";
    /** Its quality: the value and its arrow in that colour. */
    tone?: "good" | "warn";
  };
};

const DAY = 864e5;
const H = 64;
const f2 = (x: number) => x.toFixed(2);
const MONTHS = [
  "gen",
  "feb",
  "mar",
  "apr",
  "mag",
  "giu",
  "lug",
  "ago",
  "set",
  "ott",
  "nov",
  "dic",
];

export function Trend({ d }: { d: TrendData }) {
  const [win, setWin] = useState(d.windows.at(-1) ?? 90);
  const [alone, setAlone] = useState<string | null>(null);
  const [ref, W] = useWidth(238);
  const lastT = Date.parse(d.days.at(-1) ?? "");
  const keep = d.days.flatMap((day, i) =>
    Date.parse(day) > lastT - win * DAY ? [i] : [],
  );
  const days = keep.map((i) => d.days[i]!);
  const CW = Math.max(W, 60);
  const t0 = Date.parse(days[0] ?? "");
  const span = Math.max(lastT - t0, DAY);
  const x = (t: number) => 4 + ((t - t0) / span) * (CW - 8);
  const top = 6;
  const bottom = H - 18;
  const short = win <= 45;
  // the ground: a faint line each Monday (its date when the window is short), a stronger one
  // and its name at each month's start
  // a date or a month near the right edge is written leftwards from it, never cut
  const label = (key: string, xx: number, text: string | number, mid = false) => {
    const end = xx > CW - 16;
    const at = end ? CW - 1 : mid ? Math.max(xx, 6) : xx + 2;
    return (
      <text
        key={key}
        x={f2(at)}
        y={H - 4}
        className={"lb" + (end ? " end" : mid ? " mid" : "")}
      >
        {text}
      </text>
    );
  };
  const ground: ReactNode[] = [];
  const s0 = new Date(t0);
  for (
    let w = new Date(
      s0.getFullYear(),
      s0.getMonth(),
      s0.getDate() + ((8 - s0.getDay()) % 7),
    );
    w.getTime() <= lastT;
    w = new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7)
  ) {
    const xx = x(w.getTime());
    ground.push(
      <g key={"w" + w.getTime()}>
        <line x1={f2(xx)} x2={f2(xx)} y1={top} y2={bottom} className="wk" />
        {short && win > 7 && label("t", xx, w.getDate())}
      </g>,
    );
  }
  if (!short)
    for (
      let m = new Date(s0.getFullYear(), s0.getMonth() + 1, 1);
      m.getTime() <= lastT;
      m = new Date(m.getFullYear(), m.getMonth() + 1, 1)
    ) {
      const xx = x(m.getTime());
      ground.push(
        <g key={"m" + m.getTime()}>
          <line x1={f2(xx)} x2={f2(xx)} y1={top} y2={bottom} className="mo" />
          {label("t", xx, MONTHS[m.getMonth()]!)}
        </g>,
      );
    }
  const lines = d.lines.map((l, n) => {
    const vs = keep.map((i) => l.values[i] ?? null);
    // its range over all its times, not the window's: a short window zooms the time, never the
    // slope (two points scaled alone are always a full diagonal, one over the other)
    const real = [
      ...l.values.filter((v): v is number => v !== null),
      // its band inside its scale: a target is always seen, never off the chart
      ...(l.band ?? []),
    ];
    const lo = Math.min(...real);
    const hi = Math.max(...real);
    const y = (v: number) =>
      hi - lo < 1e-9
        ? top + (bottom - top) * (0.3 + 0.2 * n) // a flat line keeps a height of its own
        : bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    // a gap where a time has no value: the line breaks, never drawn through it
    let path = "";
    let pen = false;
    vs.forEach((v, k) => {
      if (v === null) {
        pen = false;
        return;
      }
      path += (pen ? "L" : "M") + f2(x(Date.parse(days[k]!))) + " " + f2(y(v)) + " ";
      pen = true;
    });
    const lastK = vs.findLastIndex((v) => v !== null);
    const band = l.band ? { top: y(l.band[1]), bottom: y(l.band[0]) } : null;
    return { l, n, vs, y, path, lastK, band };
  });
  const many = d.lines.length > 1;
  const only = d.lines[0];
  return (
    <div className="k-trend">
      {/* always the row, every chart one look (his 2 Dec «vanno uniformate») */}
      <div className="k-trendhead" role="group">
        <span className="k-trendicon">
          <Glyph of={d.glyph} size="s" />
        </span>
        {d.head && (
          <span className={"k-trendval" + (d.head.tone ? " " + d.head.tone : "")}>
            <b>{d.head.value}</b>
            {d.head.unit && <span>{d.head.unit}</span>}
            {d.head.arrow && (
              <i aria-label={d.head.arrow === "up" ? "in salita" : "in discesa"}>
                {d.head.arrow === "up" ? "↗" : "↘"}
              </i>
            )}
          </span>
        )}
        {many &&
          d.lines.map((l, n) => (
            <button
              key={l.key}
              type="button"
              className={"k-trendline l" + n + (l.dashed ? " dashed" : "")}
              aria-pressed={alone === l.key}
              onClick={() => setAlone((a) => (a === l.key ? null : l.key))}
            >
              <i aria-hidden="true" />
              {l.name}
            </button>
          ))}
        {/* one line and no value: its own tile, the row never only an icon */}
        {!many && !d.head && only && (
          <span className={"k-trendline l0" + (only.dashed ? " dashed" : "")}>
            <i aria-hidden="true" />
            {only.name}
          </span>
        )}
      </div>
      <div className="k-trendwins" role="group">
        {d.windows.map((n) => (
          <button
            key={n}
            type="button"
            className="k-chip"
            aria-pressed={win === n}
            aria-label={d.words.window.replace("{n}", String(n))}
            onClick={() => setWin(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div ref={ref} className="k-trendbox">
        <svg
          width={CW}
          height={H}
          viewBox={`0 0 ${CW} ${H}`}
          role="img"
          aria-label={d.words.chart}
        >
          {[0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((g) => (
            <line
              key={g}
              x1="0"
              x2={CW}
              y1={f2(top + (bottom - top) * g)}
              y2={f2(top + (bottom - top) * g)}
              className="gr"
            />
          ))}
          {ground}
          {lines.map(({ l, n, band }) =>
            band ? (
              <rect
                key={"band" + l.key}
                className={"band l" + n + (alone && alone !== l.key ? " dim" : "")}
                x="0"
                width={CW}
                y={f2(band.top)}
                height={f2(Math.max(band.bottom - band.top, 1))}
              />
            ) : null,
          )}
          {lines.map(({ l, n, vs, y, path, lastK }) => (
            <g key={l.key} className={"l" + n + (alone && alone !== l.key ? " dim" : "")}>
              <path d={path} className={"ln" + (l.dashed ? " dashed" : "")} />
              {/* a short window: every session a point; else today's alone */}
              {vs.map((v, k) =>
                v !== null && (win <= 7 || k === lastK) ? (
                  <circle
                    key={k}
                    cx={f2(x(Date.parse(days[k]!)))}
                    cy={f2(y(v))}
                    r={k === lastK ? 3.5 : 2.5}
                  />
                ) : null,
              )}
            </g>
          ))}
          {win <= 7 &&
            days.map((day) => label(day, x(Date.parse(day)), Number(day.slice(8)), true))}
        </svg>
      </div>
    </div>
  );
}
