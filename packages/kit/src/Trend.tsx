"use client";
/**
 * Trend (VIS-115; his Q-169, Q-171…Q-175, the look of round 17): a thing's lines over time
 * together — for an exercise Strength, Volume and Score — each in its colour on its own range, on a
 * ground of weekly lines with the months named. At its left 7 · 30 · 90 as a column spanning its
 * height; 7 days draws the week's sessions as points with their dates.
 * Its head (his Q-250 (a) and his 2 Dec «in alto a sinistra metti l'icona… in una tile piccola»):
 * one row of the round-17 key tiles over the chart — the thing's icon in a small tile at the left,
 * its value · unit · arrow in its quality's colour when no other head says it, then a tile per line
 * only when there are two or more (a tap keeps that line alone, a second brings the rest). One
 * line and no value: its own tile, so the row is always there, every chart one look. 64 px high
 * (his §8: thinner), the window numbers turned in a narrow column. The kit knows no type (PAT-81): the
 * lines, their names, the icon and the words come from the caller.
 * Where the lines say their days (`says`; W-218, Q-580 (a)), a tap on the chart picks the nearest
 * day: each line's tile says it in the place of its name, no tile or row moving; a day that says
 * something and has no value is a hollow mark in the line's gap, the line still broken there.
 */
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AboutTile } from "./About";
import { ChartHead, type ChartHeadValue } from "./ChartHead";
import { F } from "./format";
import type { GlyphOf } from "./glyph";
import { useShutOutside } from "./shut-outside";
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
    /** Its target range [lo, hi], drawn behind it and inside its scale (the steps's
     * 7.000–10.000, Q-183 (a)). */
    band?: [number, number];
    /** Its «cos'è» (`AboutWords`' key): shown under the head while the line is alone (PAT-112,
     * Q-375 (a)) — the same tap that shows it alone says what it is. */
    about?: string;
    /** What each day says when picked, and beside it the time before, faint; null: nothing. A
     * day with words and no value is drawn hollow. */
    says?: ({ text: string; was?: string } | null)[];
  }[];
  /** The windows in days, the last the widest (the one shown first). */
  windows: number[];
  /** For a screen reader: «ultimi {n} giorni» ({n} the window), the chart's name. Strings
   * only: a server page passes them to this client piece. */
  words: { window: string; chart: string };
  /** The thing's icon, top left in a small tile: everything has one (his 2 Dec). */
  glyph: GlyphOf;
  /** Its value at the head, when no other head says it (rule 03). */
  head?: ChartHeadValue;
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

/** The height of a day with no value (Q-580 (a)): on the way between the values around it, or the
 * nearest one's at an end; null when the line has none. A place to stand, never a value. */
export function gapValue(
  days: readonly string[],
  values: readonly (number | null)[],
  i: number,
): number | null {
  const has = (v: number | null) => v !== null;
  const a = values.slice(0, i).findLastIndex(has);
  const after = values.slice(i + 1).findIndex(has);
  const b = after < 0 ? -1 : i + 1 + after;
  if (a < 0 || b < 0) return values[Math.max(a, b)] ?? null;
  const [ta, t, tb] = [a, i, b].map((k) => Date.parse(days[k]!)) as [
    number,
    number,
    number,
  ];
  const [va, vb] = [values[a]!, values[b]!];
  return tb > ta ? va + ((vb - va) * (t - ta)) / (tb - ta) : va;
}

export function Trend({ d }: { d: TrendData }) {
  const [win, setWin] = useState(d.windows.at(-1) ?? 90);
  const [alone, setAlone] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [ref, W] = useWidth(238);
  const lastT = Date.parse(d.days.at(-1) ?? "");
  const keep = d.days.flatMap((day, i) =>
    Date.parse(day) > lastT - win * DAY ? [i] : [],
  );
  const days = keep.map((i) => d.days[i]!);
  const says = d.lines.some((l) => l.says);
  const at = picked === null ? -1 : days.indexOf(picked);
  // a tap outside the chart lets the day go, as a «cos'è» (Q-472 (b))
  useShutOutside(root, at >= 0 ? { run: () => setPicked(null) } : undefined);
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
    const left = Math.max(6, String(text).length * 3);
    const lx = end ? CW - 1 : mid ? Math.max(xx, left) : xx + 2;
    return (
      <text
        key={key}
        x={f2(lx)}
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
        {at < 0 && short && win > 7 && label("t", xx, w.getDate())}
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
          {at < 0 && label("t", xx, MONTHS[m.getMonth()]!)}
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
    // a day that says something and has no value: hollow, on the line's way through the gap,
    // else on its floor
    const hollow = keep.flatMap((i, k) => {
      if (vs[k] !== null || !l.says?.[i]) return [];
      const v = gapValue(d.days, l.values, i);
      return [{ k, cy: v === null ? bottom : y(v) }];
    });
    const band = l.band ? { top: y(l.band[1]), bottom: y(l.band[0]) } : null;
    return { l, n, vs, y, path, lastK, band, hollow };
  });
  const said = (l: TrendData["lines"][number]) =>
    at < 0 ? null : (l.says?.[keep[at]!] ?? null);
  const step = (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const to = at < 0 ? days.length - 1 : at + by;
    setPicked(days[Math.min(Math.max(to, 0), days.length - 1)] ?? null);
  };
  const pickAt = (px: number) => {
    const far = (day: string) => Math.abs(x(Date.parse(day)) - px);
    const near = days.reduce((a, b) => (far(b) < far(a) ? b : a));
    setPicked((p) => (p === near ? null : near));
  };
  const many = d.lines.length > 1;
  const lone = d.lines.find((l) => l.key === alone);
  const only = d.lines[0];
  return (
    <div className="k-trend" ref={root}>
      {/* always the row, every chart one look (his 2 Dec «vanno uniformate») */}
      <ChartHead glyph={d.glyph} head={d.head}>
        {many &&
          d.lines.map((l, n) => (
            <button
              key={l.key}
              type="button"
              className={
                "k-chead-line l" +
                n +
                (l.dashed ? " dashed" : "") +
                (said(l) ? " said" : "")
              }
              aria-pressed={alone === l.key}
              onClick={() => setAlone((a) => (a === l.key ? null : l.key))}
            >
              <i aria-hidden="true" />
              {said(l) ? <span className="nm">{l.name}</span> : l.name}
              {said(l) && (
                <span className="dy">
                  {said(l)!.text}
                  {said(l)!.was && <i className="was">{said(l)!.was}</i>}
                </span>
              )}
            </button>
          ))}
        {/* one line and no value: its own tile, the row never only an icon */}
        {!many && !d.head && only && (
          <span className={"k-chead-line l0" + (only.dashed ? " dashed" : "")}>
            <i aria-hidden="true" />
            {only.name}
          </span>
        )}
      </ChartHead>
      {lone?.about && (
        <div className="k-trendabout">
          <AboutTile of={lone.about} title={lone.name} />
        </div>
      )}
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
          {at >= 0 && (
            <line
              x1={f2(x(Date.parse(days[at]!)))}
              x2={f2(x(Date.parse(days[at]!)))}
              y1={top}
              y2={bottom}
              className="mo"
            />
          )}
          {lines.map(({ l, n, vs, y, path, lastK, hollow }) => (
            <g key={l.key} className={"l" + n + (alone && alone !== l.key ? " dim" : "")}>
              <path d={path} className={"ln" + (l.dashed ? " dashed" : "")} />
              {/* a short window: every session a point; else today's alone */}
              {vs.map((v, k) =>
                v !== null && (win <= 7 || k === lastK || k === at) ? (
                  <circle
                    key={k}
                    cx={f2(x(Date.parse(days[k]!)))}
                    cy={f2(y(v))}
                    r={k === lastK || k === at ? 3.5 : 2.5}
                  />
                ) : null,
              )}
              {hollow.map(({ k, cy }) => (
                <circle
                  key={k}
                  className="none"
                  cx={f2(x(Date.parse(days[k]!)))}
                  cy={f2(cy)}
                  // the picked one wide enough to show around another line's point
                  r={k === at ? 5 : 2.5}
                />
              ))}
            </g>
          ))}
          {at >= 0 && label("day", x(Date.parse(days[at]!)), F.date(days[at]!), true)}
          {at < 0 &&
            win <= 7 &&
            days.map((day) => label(day, x(Date.parse(day)), Number(day.slice(8)), true))}
        </svg>
        {says && (
          <button
            type="button"
            className="k-trendpick"
            aria-label={[
              d.words.chart,
              ...(at < 0 ? [] : [F.date(days[at]!)]),
              ...d.lines.flatMap((l) => {
                const s = said(l);
                return s ? [l.name + " " + s.text] : [];
              }),
            ].join(", ")}
            onKeyDown={step}
            onClick={(e) => {
              // a key's click has no place: the arrows walk the days
              if (e.detail === 0) return;
              pickAt(e.clientX - e.currentTarget.getBoundingClientRect().left - 6);
            }}
          />
        )}
      </div>
    </div>
  );
}
