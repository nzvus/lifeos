"use client";
/**
 * Trend (VIS-115; his Q-169, Q-171…Q-175, the look of round 17): a thing's lines over time
 * together — for an exercise Strength, Volume and Score — each in its colour on its own range, on a
 * ground of weekly lines with the months named. Under it 7 · 30 · 90, a row of pills (fleet P-120,
 * the drawing of Passi); 7 days draws the week's sessions as points with their dates. A lone line
 * is in its thing's colour; a day's count stands on zero, its foot, filled under (`zero`).
 * Its head (his Q-250 (a) and his 2 Dec «in alto a sinistra metti l'icona… in una tile piccola»):
 * one row of the round-17 key tiles over the chart — the thing's icon in a small tile at the left,
 * its value · unit · arrow in its quality's colour when no other head says it, then a tile per line
 * only when there are two or more (a tap keeps that line alone, a second brings the rest). One
 * line and no value: no row, its icon is the box's own; a tap says the line (PAT-115). 56 px high
 * (his §8: thinner). The kit knows no type (PAT-81): the
 * lines, their names, the icon and the words come from the caller.
 * Where the lines say their days (`says`; W-218, Q-580 (a)), a tap on the chart picks the nearest
 * day: each line's tile says it in the place of its name, no tile or row moving; a day that says
 * something and has no value is a hollow mark in the line's gap, the line still broken there.
 * The same tap explains the marks (PAT-115, `charts-says.ts`): those of the day picked, or of each
 * line's last point where the lines do not say their days.
 */
import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AboutTile } from "./About";
import { ChartHead, type ChartHeadValue } from "./ChartHead";
import { Flag } from "./Flag";
import { F, MONTHS } from "./format";
import type { GlyphOf } from "./glyph";
import type { ChartRef } from "./charts-says";
import { useGrown } from "./grown";
import { useShutOutside } from "./shut-outside";
import { useWidth } from "./width";
import { f2 } from "./numbers";

export type TrendData = {
  /** One ISO day per point, oldest first. */
  days: string[];
  /** In the order of their colours; null: no value that time. */
  lines: {
    key: string;
    name: string;
    values: (number | null)[];
    /** Drawn thin: beside the one that counts. */
    thin?: boolean;
    /** A count that starts each day at nothing: its foot is 0. Never a weight. */
    zero?: true;
    /** Its target range [lo, hi], drawn behind it and inside its scale (the steps's
     * 7.000–10.000, Q-183 (a)). */
    band?: [number, number];
    /** Its «cos'è» (`AboutWords`' key): shown under the head while the line is alone (PAT-112,
     * Q-375 (a)) — the same tap that shows it alone says what it is. */
    about?: string;
    /** What each day says when picked, and beside it the time before, faint; null: nothing. A
     * day with words and no value is drawn hollow. */
    says?: ({ text: string; was?: string } | null)[];
    /** What a tap says of it (PAT-115): its unit, its name in a sentence, whose its band is;
     * `step`: what its head rounds to. */
    sign?: { unit: string; name?: string; step?: number; band?: ChartRef };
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
const H = 56;
/** The key of the signs said where no day is picked. */
const LAST = "last";
/** A flag's box, px, and its chart's own padding. */
const FLAG = 11;
const PAD = { x: 6, y: 4 };

/** Where a goal's flag stands on its line at `y`: over it, or under it where there is no room; at
 * the right end, or at the left where it would cover the last point (`last`, its height). */
export function flagAt(y: number, last: number | null, width: number) {
  const top = y < FLAG ? y : y - FLAG;
  const hides = last !== null && last > top - 4 && last < top + FLAG + 4;
  return { left: PAD.x + (hides ? 0 : width - FLAG), top: PAD.y + top };
}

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

export function Trend({
  d,
  explained = false,
}: {
  d: TrendData;
  /** Its signs said from the start: the tap that opened it was on one (PAT-115). */
  explained?: boolean;
}) {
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
  // which day's signs are said; LAST: each line's last point
  const grown = useGrown(explained ? LAST : null);
  const said =
    grown.key !== null && days[0]
      ? grown.inside?.trendSaid(d, days[0], grown.key === LAST ? null : grown.key)
      : undefined;
  // a tap outside the chart lets the day go, as a «cos'è» (Q-472 (b))
  useShutOutside(root, at >= 0 ? { run: () => setPicked(null) } : undefined);
  const CW = Math.max(W, 60);
  const t0 = Date.parse(days[0] ?? "");
  const span = Math.max(lastT - t0, DAY);
  const x = (t: number) => 4 + ((t - t0) / span) * (CW - 8);
  const top = 6;
  const bottom = H - 14;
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
        y={H - 2}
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
          {at < 0 && label("t", xx, MONTHS[m.getMonth()]!.slice(0, 3))}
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
      ...(l.zero ? [0] : []),
    ];
    const lo = Math.min(...real);
    const hi = Math.max(...real);
    const y = (v: number) =>
      hi - lo < 1e-9
        ? top + (bottom - top) * (0.3 + 0.2 * n) // a flat line keeps a height of its own
        : bottom - ((v - lo) / (hi - lo)) * (bottom - top);
    // a gap where a time has no value: the line breaks, never drawn through it
    const runs: string[][] = [[]];
    vs.forEach((v, k) => {
      if (v === null) return void runs.push([]);
      runs.at(-1)!.push(f2(x(Date.parse(days[k]!))) + " " + f2(y(v)));
    });
    const drawn = runs.filter((r) => r.length > 0);
    const path = drawn.map((r) => "M" + r.join(" L") + " ").join("");
    // what is under a count, down to its zero
    const foot = (p: string) => p.split(" ")[0] + " " + bottom;
    const under = l.zero
      ? drawn.map((r) => `M${foot(r[0]!)} L${r.join(" L")} L${foot(r.at(-1)!)}Z`).join("")
      : "";
    const lastK = vs.findLastIndex((v) => v !== null);
    // a day that says something and has no value: hollow, on the line's way through the gap,
    // else on its floor
    const hollow = keep.flatMap((i, k) => {
      if (vs[k] !== null || !l.says?.[i]) return [];
      const v = gapValue(d.days, l.values, i);
      return [{ k, cy: v === null ? bottom : y(v) }];
    });
    const band = l.band ? { top: y(l.band[1]), bottom: y(l.band[0]) } : null;
    return { l, n, vs, y, path, under, lastK, band, hollow };
  });
  const sayOf = (l: TrendData["lines"][number]) =>
    at < 0 ? null : (l.says?.[keep[at]!] ?? null);
  const step = (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const to = at < 0 ? days.length - 1 : at + by;
    const day = days[Math.min(Math.max(to, 0), days.length - 1)];
    if (!day) return;
    setPicked(day);
    // its signs follow the day where they are said
    if (said && day !== grown.key) grow(day);
  };
  /** The chart grows, its box the tile: that element has its width's `ref` too. Set as it is drawn:
   * one said from the start has its part at once. */
  const grow = grown.toggle;
  const { at: tile } = grown;
  const box = useCallback(
    (e: HTMLDivElement | null) => {
      ref.current = e;
      tile.current = e;
    },
    [ref, tile],
  );
  /** A day tapped: picked, and its signs said. */
  const tap = (day: string) => {
    // a second tap on the day lets it go with its signs; where only the day stands (its part shut
    // by another key) the signs come back
    setPicked(picked === day && (said || !grown.inside) ? null : day);
    grow(day);
  };
  const pickAt = (px: number) => {
    const far = (day: string) => Math.abs(x(Date.parse(day)) - px);
    tap(days.reduce((a, b) => (far(b) < far(a) ? b : a)));
  };
  const many = d.lines.length > 1;
  const lone = d.lines.find((l) => l.key === alone);
  return (
    <div className={"k-trend" + (many ? "" : " one")} ref={root}>
      {(many || d.head) && (
        <ChartHead glyph={d.glyph} head={d.head}>
          {many &&
            d.lines.map((l, n) => (
              <button
                key={l.key}
                type="button"
                className={
                  "k-chead-line l" +
                  n +
                  (l.thin ? " thin" : "") +
                  (sayOf(l) ? " said" : "")
                }
                aria-pressed={alone === l.key}
                onClick={() => setAlone((a) => (a === l.key ? null : l.key))}
              >
                <i aria-hidden="true" />
                {sayOf(l) ? <span className="nm">{l.name}</span> : l.name}
                {sayOf(l) && (
                  <span className="dy">
                    {sayOf(l)!.text}
                    {sayOf(l)!.was && <i className="was">{sayOf(l)!.was}</i>}
                  </span>
                )}
              </button>
            ))}
        </ChartHead>
      )}
      {lone?.about && (
        <div className="k-trendabout">
          <AboutTile of={lone.about} title={lone.name} />
        </div>
      )}
      <div
        ref={box}
        className={"k-trendbox" + (said ? " k-grown" : "")}
        {...(said ? { onKeyDown: grown.onKeyDown } : {})}
      >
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
            band && l.sign?.band?.by === "mean" ? (
              <path
                key={"band" + l.key}
                className="dots"
                d={`M0 ${f2(band.top)}H${CW}`}
              />
            ) : band ? (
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
          {lines.map(({ l, n, vs, y, path, under, lastK, hollow }) => (
            <g key={l.key} className={"l" + n + (alone && alone !== l.key ? " dim" : "")}>
              {under && <path d={under} className="under" />}
              <path d={path} className={"ln" + (l.thin ? " thin" : "")} />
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
        {lines.map(({ l, vs, y, band, lastK }) => {
          const by = l.sign?.band?.by;
          return band &&
            (by === "goal" || by === "worked") &&
            (alone ?? l.key) === l.key ? (
            <Flag
              key={l.key}
              own={by === "goal"}
              style={flagAt(band.top, lastK < 0 ? null : y(vs[lastK]!), CW)}
            />
          ) : null;
        })}
        <button
          type="button"
          className="k-trendpick"
          aria-expanded={!!said}
          aria-label={[
            d.words.chart,
            ...(at < 0 ? [] : [F.date(days[at]!)]),
            ...d.lines.flatMap((l) => {
              const s = sayOf(l);
              return s ? [l.name + " " + s.text] : [];
            }),
          ].join(", ")}
          onKeyDown={says ? step : undefined}
          onClick={(e) => {
            if (!says) return grow(LAST);
            // a key's click has no place: the arrows walk the days, it says the one they are at
            if (e.detail === 0) return tap(days[at] ?? days.at(-1)!);
            pickAt(e.clientX - e.currentTarget.getBoundingClientRect().left - 6);
          }}
        />
      </div>
      {said && grown.inside && (
        <div className="k-trendabout">
          <grown.inside.SignPart key={grown.key} grown={grown} said={said} />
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
    </div>
  );
}
