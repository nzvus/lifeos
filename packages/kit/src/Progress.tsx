"use client";
/**
 * Progress (proposals of 24 Nov, his §258–§259; Q-38; VIS-70, VIS-102, VIS-111): a thing followed
 * in time as ONE tile whose surface is the instrument, with levels like an OLAP cube — each level
 * the same measure cut another way (the period, by week, by weekday, by source). A tap goes to the
 * next level, the dots say where, the level is remembered per piece (`useLevel`).
 *
 * A level is a list of panels, each one primitive drawn by tokens:
 * - grounds, filling the tile behind its words: `ground` (a smoothed line, a goal a line with its
 *   flag, a norm a band, the usual dots, the
 *   future a fan), `tank` (filled to a level, a wave on top, the days' levels inside), `glasses`
 *   (a week of glasses filled to each day's need), `threads` (each night from bed to wake);
 * - under the words: `bars` (columns against a band or a line, or around zero), `strip` (a
 *   calendar of days, each cell its state), `facts` (tiles of a number and its word — derived
 *   aggregates, never prose).
 * The words are the caller's: its number and the one line its rule picked as notable. They sit
 * in the time charts' one head (ChartHead, his Q-250 (a)) over the instrument: the icon, the
 * number, the line in a tile of two lines at most, the level's dots.
 *
 * No word on a mark: the same tap explains those of the level it opens (PAT-115,
 * `charts-says.ts`); with one level, a second tap shuts that.
 */
import type { CSSProperties } from "react";
import { ChartHead, type ChartHeadValue } from "./ChartHead";
import { curve } from "./curve";
import { F } from "./format";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import type { ChartRef } from "./charts-says";
import { Flag } from "./Flag";
import { useGrown } from "./grown";
import { nextLevel, useLevel } from "./levels";
import { cssShare } from "./numbers";

type Tone = "good" | "warn" | "bad";
export type ProgressPanel =
  | {
      p: "ground";
      smooth: number[];
      lo: number;
      hi: number;
      goal?: number;
      /** What a tap says (PAT-115): its unit, what its line is of, whose the goal line is, and when
       * the fan ends («Tra una settimana»). */
      says?: { unit: string; name: string; goal?: ChartRef; ahead?: string };
      fan?: { steps: number; to: number; spread: number };
      /** A second measure on its own scale, thin (the waist beside the weight, his 2 Dec
       * Q-241 (a)): one value per point of `smooth`, null where not measured. */
      second?: { values: (number | null)[]; label: string };
    }
  | { p: "tank"; level: number; history: number[]; fullLabel: string }
  | {
      p: "glasses";
      /** Each day filled to its share of the need; today marked, with what is due by now
       * (`plan`, a line: what is due by now, his §290). */
      days: { d: string; share: number; today?: boolean; plan?: number }[];
      /** The usual share (the mean of the days before), a faint line across. */
      usual?: number;
      /** What a tap says (PAT-115): the marked day's name, the line's, the usual's. */
      says?: { name: string; plan: string; usual: string };
    }
  | {
      p: "threads";
      /** Hours from the window's start (its first label). */
      nights: { bed: number; wake: number }[];
      usual: { bed: number; wake: number; spread: number };
      /** The window in hours, fitted to the nights (his 2 Dec «solo da 21 fino a 10»); 18 if
       * not given. */
      span?: number;
      /** A label every 3 hours from the window's start. */
      axis: string[];
      /** What a tap says (PAT-115): the last night's name, what the usual is the mean of; null:
       * no usual yet. */
      says?: { name: string; usual: string | null };
    }
  | {
      p: "bars";
      cap: string;
      values: number[];
      labels?: string[];
      /** The band of enough (in range = the family's colour, outside = warn). */
      band?: [number, number];
      /** A level drawn as a line across (an expenditure, a target). */
      line?: { v: number; label: string };
      /** Around zero (a weekday's effect): up and down from the middle. */
      diverge?: boolean;
      lo?: number;
      hi?: number;
    }
  | { p: "strip"; cap: string; cells: (Tone | "none")[]; legend?: string }
  | { p: "facts"; facts: { v: string; w: string; tone?: Tone }[] };

export type ProgressData = {
  /** Its family's class sets the hue (`fam-body`, `fam-drink`…). */
  fam: string;
  /** Its icon in the head's small tile (Q-250 (a)); its family's when not given. */
  glyph?: GlyphOf;
  name: string;
  value: string;
  unit?: string;
  /** The one notable line (its rule's pick). */
  say: string;
  /** Drawn in place of the line: what its value is made of, a number each with its icon, in its
   * unit (said once, by the value); the line is then what the chart's label says to a screen reader. */
  marks?: { glyph: GlyphOf; value: string; fam?: string; planned?: boolean }[];
  tone?: Tone;
  /** The level its value is of (0–1): the value's tile is its bar (W-120). */
  fill?: number;
  /** Its value in parts, each changed by a tap (a night's bed and wake, Q-387 (a)). */
  parts?: ChartHeadValue["parts"];
  /** Level 0 first; each a cut of the same measure. None: only its head, nothing grows (W-120:
   *  creatine's stores, «togliamo completamente quella grossa»). */
  levels: { name: string; panels: ProgressPanel[] }[];
};

const GROUNDS = new Set(["ground", "tank", "glasses", "threads"]);

export function Progress({
  d,
  wide = false,
  className = "",
}: {
  d: ProgressData;
  wide?: boolean;
  /** Where it sits (`k-dose`: a dose's tile grown in its box, §273). */
  className?: string;
}) {
  const max = d.levels.length - 1;
  const [level, next] = useLevel("andamento." + d.name, Math.max(max, 0), 0);
  // which level's signs are said
  const grown = useGrown();
  const head = {
    value: d.value,
    ...(d.unit ? { unit: d.unit } : {}),
    ...(d.tone ? { tone: d.tone } : {}),
    ...(d.fill !== undefined ? { fill: d.fill } : {}),
    ...(d.parts ? { parts: d.parts } : {}),
  };
  // a part changed by a tap is read and reached, not hidden under the chart's own target
  const tapped = !!d.parts?.some((p) => p.onTap);
  const lv = d.levels[Math.min(level, max)];
  // no level: its head alone, read as it is (no tap grows it)
  if (!lv)
    return (
      <div className={"k-atw " + d.fam + (wide ? " wide" : "")}>
        <ChartHead glyph={d.glyph ?? { fam: d.fam.replace(/^fam-/, "") }} head={head}>
          {d.say && (
            <span className={"k-chead-say" + (d.tone ? " " + d.tone : "")}>
              <span>{d.say}</span>
            </span>
          )}
        </ChartHead>
      </div>
    );
  const ground = lv.panels.find((x) => GROUNDS.has(x.p));
  const under = lv.panels.filter((x) => !GROUNDS.has(x.p));
  const wideAt = wide || level > 0;
  const said =
    grown.key === String(level) ? grown.inside?.progressSaid(d, level) : undefined;
  return (
    // the time charts' one head over its tile, as Trend's (his Q-250 (a)): the icon, the number,
    // the notable line as a tile of two lines at most, the level's dots
    <div className={"k-atw " + d.fam + (wideAt ? " wide" : "")}>
      <ChartHead
        hidden={!tapped}
        glyph={d.glyph ?? { fam: d.fam.replace(/^fam-/, "") }}
        head={head}
      >
        {d.marks
          ? d.marks.map((m, i) => (
              <span
                key={"m" + i}
                className={
                  "k-chead-val" +
                  (m.fam ? " k-mark fam-" + m.fam : "") +
                  (m.planned ? " planned" : "")
                }
              >
                <Glyph of={m.glyph} size="xs" />
                <b>{m.value}</b>
              </span>
            ))
          : d.say && (
              <span className={"k-chead-say" + (d.tone ? " " + d.tone : "")}>
                <span>{d.say}</span>
              </span>
            )}
        {max > 0 && (
          <span className="k-chead-lv k-lv">
            {level > 0 && <span className="lvname">{lv.name}</span>}
            {d.levels.map((_, i) => (
              <i key={"lv" + i} className={i <= level ? "on" : ""} />
            ))}
          </span>
        )}
      </ChartHead>
      <div
        {...grown.tile(String(level))}
        className={
          "k-at " +
          d.fam +
          (said ? " k-grown" : "") +
          (ground ? " g-" + ground.p : " bare") +
          (wideAt ? " wide" : "") +
          (className ? " " + className : "")
        }
      >
        <button
          type="button"
          className="k-at-hit"
          aria-expanded={!!said}
          onClick={() => {
            next();
            grown.toggle(String(nextLevel(level, max)));
          }}
          aria-label={
            d.name +
            ": " +
            d.value +
            (d.unit ? " " + F.unit(d.unit) : "") +
            ", " +
            d.say +
            ". " +
            lv.name +
            (max > 0 ? ": tocca per " + d.levels[(level + 1) % (max + 1)]!.name : "")
          }
        />
        {ground && <Ground key={"g" + level} g={ground} />}
        {under.length > 0 && (
          <span className="k-at-under" key={"u" + level} aria-hidden="true">
            {under.map((x, i) => (
              <Panel key={x.p + i} x={x} />
            ))}
          </span>
        )}
      </div>
      {said && grown.inside && (
        <grown.inside.SignPart key={grown.key} grown={grown} said={said} />
      )}
    </div>
  );
}

function Panel({ x }: { x: ProgressPanel }) {
  if (x.p === "facts")
    return (
      <span className="k-at-facts">
        {x.facts.map((f) => (
          <span key={f.w} className={"f" + (f.tone ? " " + f.tone : "")}>
            <b>{f.v}</b>
            <span>{f.w}</span>
          </span>
        ))}
      </span>
    );
  if (x.p === "strip")
    return (
      <span className="k-at-strip">
        <span className="k-cap">{x.cap}</span>
        <span className="cells">
          {x.cells.map((c, i) => (
            <i key={"c" + i} className={c} style={{ "--i": i } as CSSProperties} />
          ))}
        </span>
        {x.legend && <span className="lg">{x.legend}</span>}
      </span>
    );
  if (x.p === "bars") {
    const lo = x.lo ?? (x.diverge ? -Math.max(...x.values.map(Math.abs)) : 0);
    const hi = x.hi ?? Math.max(...x.values, x.band?.[1] ?? 0, x.line?.v ?? 0);
    const y = (v: number) => (v - lo) / (hi - lo);
    const zero = x.diverge ? y(0) : 0;
    return (
      <span className="k-at-bars">
        <span className="k-cap">{x.cap}</span>
        <span className="plot">
          {x.band && (
            <span
              className="band"
              style={{
                bottom: cssShare(y(x.band[0])),
                height: cssShare(y(x.band[1]) - y(x.band[0])),
              }}
            />
          )}
          {x.values.map((v, i) => {
            const out = x.band ? v < x.band[0] || v > x.band[1] : false;
            const a = Math.min(y(v), zero);
            const h = Math.abs(y(v) - zero);
            return (
              <span key={"b" + i} className="col">
                <span
                  className={
                    "bar" +
                    (out ? " out" : "") +
                    (i === x.values.length - 1 ? " last" : "")
                  }
                  style={
                    {
                      bottom: cssShare(a),
                      height: cssShare(Math.max(h, 0.02)),
                      "--i": i,
                    } as CSSProperties
                  }
                />
                {x.labels && <span className="lb">{x.labels[i]}</span>}
              </span>
            );
          })}
          {x.line && (
            <span className="line" style={{ bottom: cssShare(y(x.line.v)) }}>
              <span>{x.line.label}</span>
            </span>
          )}
          {x.diverge && <span className="zero" style={{ bottom: cssShare(zero) }} />}
        </span>
      </span>
    );
  }
  return null;
}

/** A second measure's line on its own scale (its min to max, in the panel's middle 60 %), through
 * its measured points only. */
function secondPath(vs: (number | null)[], x: (i: number) => number): string {
  const got = vs.flatMap((v, i) => (v === null ? [] : [[i, v] as const]));
  if (got.length < 2) return "";
  const lo = Math.min(...got.map(([, v]) => v));
  const hi = Math.max(...got.map(([, v]) => v));
  const y = (v: number) => 80 - ((v - lo) / (hi - lo || 1)) * 60;
  return curve(got.map(([i, v]) => [x(i), y(v)]));
}

function Ground({ g }: { g: ProgressPanel }) {
  if (g.p === "ground") {
    const n = g.smooth.length;
    const all = n - 1 + (g.fan?.steps ?? 0);
    const x = (i: number) => (i / all) * 100;
    const y = (v: number) => 100 - ((v - g.lo) / (g.hi - g.lo)) * 100;
    const pts = g.smooth.map((v, i) => [x(i), y(v)] as [number, number]);
    const path = curve(pts);
    const lx = x(n - 1);
    const ly = y(g.smooth[n - 1]!);
    const by = g.says?.goal?.by;
    const id = "at-" + g.lo + "-" + g.hi + "-" + n;
    return (
      <span className="k-at-ground" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop className="s0" offset="0" />
              <stop className="s1" offset="1" />
            </linearGradient>
            <linearGradient id={id + "f"} x1="0" y1="0" x2="1" y2="0">
              <stop className="f0" offset="0" />
              <stop className="f1" offset="1" />
            </linearGradient>
          </defs>
          {g.goal === undefined ? null : by === "norm" ? (
            // a norm to stay under: all that is under it
            <rect className="norm" width="100" y={y(g.goal)} height={100 - y(g.goal)} />
          ) : (
            <line
              className={by === "mean" || by === "usual" ? "dots" : "goal"}
              x2="100"
              y1={y(g.goal)}
              y2={y(g.goal)}
            />
          )}
          <path className="area" d={`${path} L${lx},100 L0,100 Z`} fill={`url(#${id})`} />
          <path className="line" d={path} />
          {g.second && <path className="second" d={secondPath(g.second.values, x)} />}
          {g.fan && (
            <>
              <polygon
                className="fan"
                fill={`url(#${id}f)`}
                points={`${lx},${ly} 100,${y(g.fan.to - g.fan.spread)} 100,${y(g.fan.to + g.fan.spread)}`}
              />
              <line className="ahead" x1={lx} y1={ly} x2="100" y2={y(g.fan.to)} />
            </>
          )}
        </svg>
        <span
          className="now"
          style={{ left: cssShare(lx / 100), top: cssShare(ly / 100) }}
        />
        {g.goal !== undefined && (by === "goal" || by === "worked") && (
          <Flag
            own={by === "goal"}
            style={{ right: 0, top: `max(0px, ${cssShare(y(g.goal) / 100)} - 11px)` }}
          />
        )}
        {g.second && <span className="secondlb">{g.second.label}</span>}
      </span>
    );
  }
  if (g.p === "tank") {
    const h = g.history;
    const line = curve(h.map((v, i) => [(i / (h.length - 1)) * 100, 100 - v * 100]));
    return (
      <span className="k-at-ground" aria-hidden="true">
        <span className="liquid" style={{ height: cssShare(g.level) }}>
          {["wave back", "wave"].map((c) => (
            <svg key={c} className={c} viewBox="0 0 200 10" preserveAspectRatio="none">
              <path d="M0 5 Q 12.5 0 25 5 T 50 5 T 75 5 T 100 5 T 125 5 T 150 5 T 175 5 T 200 5 V10 H0 Z" />
            </svg>
          ))}
          <span className="bubbles">
            <i />
            <i />
            <i />
          </span>
        </span>
        <svg className="memory" viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d={line} />
        </svg>
        <span className="full">{g.fullLabel}</span>
      </span>
    );
  }
  if (g.p === "glasses")
    return (
      <span className="k-at-ground" aria-hidden="true">
        <span className="glasses">
          {g.days.map((x, i) => (
            <span
              key={"g" + i}
              // today by its day; without one marked, the last (as before §290)
              className={
                "glass" +
                ((g.days.some((y) => y.today) ? x.today : i === g.days.length - 1)
                  ? " today"
                  : "")
              }
            >
              <span className="in" style={{ height: cssShare(Math.min(x.share, 1)) }} />
              {x.plan !== undefined && (
                <span
                  className="plan"
                  style={{ bottom: cssShare(Math.min(x.plan, 1)) }}
                />
              )}
              {x.share > 1 && <span className="over" />}
              <span className="lb">{x.d}</span>
            </span>
          ))}
          {g.usual !== undefined && (
            <span className="mean" style={{ bottom: cssShare(Math.min(g.usual, 1)) }} />
          )}
        </span>
      </span>
    );
  if (g.p === "threads") {
    const X = (h: number) => cssShare(h / (g.span ?? 18));
    return (
      <span className="k-at-ground" aria-hidden="true">
        <span
          className="usual"
          style={{ left: X(g.usual.bed - g.usual.spread), width: X(2 * g.usual.spread) }}
        />
        <span
          className="usual"
          style={{ left: X(g.usual.wake - g.usual.spread), width: X(2 * g.usual.spread) }}
        />
        <span className="threads">
          {g.nights.map((n, i) => (
            <span
              key={"t" + i}
              className={"t" + (i === g.nights.length - 1 ? " last" : "")}
              style={
                { left: X(n.bed), width: X(n.wake - n.bed), "--i": i } as CSSProperties
              }
            />
          ))}
        </span>
        <span className="axis">
          {g.axis.map((a, k) => (
            <span
              key={"a" + a}
              className={3 * k >= (g.span ?? 18) ? "end" : undefined}
              style={3 * k >= (g.span ?? 18) ? { right: 0 } : { left: X(3 * k) }}
            >
              {a}
            </span>
          ))}
        </span>
      </span>
    );
  }
  return null;
}
