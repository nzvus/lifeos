"use client";
/**
 * DayHours — the energy bars tapped grow into the day's hours (W-47 rounds 5–6; VIS-64, VIS-103,
 * MOD-65): cells — icon tiles at the left, the hours a thin tile on top, one tile with the eaten
 * above the axis and the use's pieces stacked below it in the bar's own colours and order (the
 * bar's parts unrolled into the hours), then the lanes (sleep, movimento, caffè). The corner is a
 * button between two readings: «ritmo» (what goes out each hour, the meals as dots on the axis)
 * and «saldo» (the same day as running totals: the eaten in steps, the use a line and
 * its ±; the gap between them is the balance through the day), morphed in 0,5 s (VIS-90). On a
 * day still going the use stops at «now», its ± fans on to the day's end, and the balance by
 * now is written there.
 */
import { useState, type ReactNode } from "react";
import { ChartHead } from "./ChartHead";
import { Glyph } from "./Glyph";
import { useGrown } from "./grown";
import type { GlyphOf } from "./glyph";
import { useMorph } from "./morph";
import { useWidth } from "./width";
import { balanceTone, pieceBg, dimmed, signed, type EnergyData } from "./energy";
import {
  byNow,
  eatenLayers,
  rates,
  samples,
  stacked,
  valueAt,
  waterAt,
  type Meal,
} from "./day-hours";
import { F } from "./format";
import { useShutParts } from "./levels";
import { ten } from "./numbers";
import { WORDS } from "./words";

/** The day's water (W-269 (1)), litres: running totals by minute, a step as two points of one minute. */
export type WaterLane = {
  /** The minute; had from food, drunk; planned over them, from food, to drink. */
  pts: [number, number, number, number, number][];
  /** What is due by each hour, and how sure it is at the day's end. */
  due: [number, number][];
  sd: number;
};

export type DayLane = {
  key: string;
  /** What its key shuts, said. */
  name: string;
  glyph: GlyphOf;
  /** Twice as high, and as the eaten above it: done, planned hatched, now, what it is held against. */
  water?: WaterLane;
  /** Spans on the lane, each in its family's colour (`fam-*`). */
  spans?: { from: number; to: number; fam: string }[];
  /** A level through the day (caffeine's mg): an area up to now, then dashed; to `mark` a band: the
   * norm it is to stay in. */
  level?: {
    pts: [number, number][];
    mark: number;
    fam: string;
    /** Its words when tapped (PAT-115): its unit, what it is now and at the day's end, its line. */
    says?: { unit: string; now: string; end: string; mark: string };
  };
};

export type DayHoursData = {
  from: number;
  to: number;
  /** The clock's minute on a day still going, else null. */
  now: number | null;
  meals: Meal[];
  /** The use's pieces, in the bar's order: each its running total by minute. */
  /** `planned`: a session still to do, hatched (VIS-22, his Q-248 (a)). */
  pieces: {
    key: string;
    fam: string;
    glyph: GlyphOf;
    pts: [number, number][];
    planned?: boolean;
  }[];
  lanes: DayLane[];
};

const MAIN = 92;
const AX = 54;
const LANE = 22;
const GAP = 4;
/** The water's row: two and the gap between them. */
const TALL = 2 * LANE + GAP;
const BH = 12;
const HOURS = [6, 9, 12, 15, 18, 21, 24].map((h) => h * 60);

export function DayHours({
  d,
  e,
  macro = null,
  shut,
  onShut,
}: {
  /** Shut to its head (the day's card at rest, Q-479 (b)); with `onShut` the «stima» tile is its key. */
  shut?: boolean;
  onShut?: (shut: boolean) => void;
  d: DayHoursData;
  /** The energy element's data: the ±, the eaten's tone, the goal's range. */
  e: EnergyData;
  macro?: string | null;
}) {
  const [ref, W] = useWidth(276);
  const [balance, setBalance] = useState(false);
  const t = useMorph(balance);
  // touched, its signs say themselves (PAT-115): a lane with a level its own, else the hours
  const grown = useGrown();
  const { inside } = grown;
  // a row's own key shuts it; the keys of the shut ones stand in one line under the rows, to open
  // them again (Q-698). Kept on this browser, for every day
  const [shutLanes, turn] = useShutParts("giorno.ore");
  const lanes = d.lanes.filter((l) => !shutLanes.includes(l.key));
  const away = d.lanes.filter((l) => shutLanes.includes(l.key));
  const { from, to } = d;
  const X = (m: number) => ((m - from) / (to - from)) * W;
  const M = samples(from, to);
  const end = d.now ?? to;
  // the use: each piece's running total and rate; their sum the total
  const pc = d.pieces.map((p) => M.map((m) => valueAt(p.pts, m)));
  const outC = M.map((_, i) => pc.reduce((a, c) => a + c[i]!, 0));
  const outR = stacked(pc.map((c) => rates(c, M)));
  const layers = eatenLayers(d.meals, M, macro);
  const inS = stacked(layers.map((l) => l.c2));
  // «ritmo»: the eaten's rates above the axis (kcal/h), stacked as their totals are
  const inR = stacked(layers.map((l) => rates(l.c2, M)));
  const endIn = inS.at(-1)?.hi.at(-1) ?? 0;
  const endOut = outC.at(-1) ?? 0;
  const sd = e.spend?.sd ?? 0;
  const maxR = Math.max(...(outR.at(-1)?.hi ?? [0]), ...(inR.at(-1)?.hi ?? [0]), 1);
  const Yr = (v: number) => AX - (v / maxR) * (AX - 6);
  const maxC = Math.max(endIn, endOut + sd, 1) * 1.04;
  const Yd = (v: number) => AX + (v / maxR) * (MAIN - AX - 6);
  const Ys = (v: number) => MAIN - 4 - (v / maxC) * (MAIN - 10);
  const lerp = (a: number, b: number) => a + (b - a) * t;
  const pts = (ys: number[], idx: number[] = M.map((_, i) => i)) =>
    idx.map((i) => X(M[i]!).toFixed(1) + "," + ys[i]!.toFixed(1));
  const band = (lo: number[], hi: number[], idx?: number[]) =>
    "M" + pts(hi, idx).join(" L") + " L" + pts(lo, idx).reverse().join(" L") + " Z";
  const done = M.flatMap((m, i) => (m <= end ? [i] : []));
  const ahead = M.flatMap((m, i) => (m >= end ? [i] : []));
  // the ± fans from nothing at «now» to the whole ± at the day's end
  const fan = (i: number) =>
    d.now === null
      ? (sd * outC[i]!) / (endOut || 1)
      : (sd * (M[i]! - end)) / (to - end || 1);
  const fanIdx = d.now === null ? M.map((_, i) => i) : ahead;
  const laneH = (l: DayLane) => (l.water ? TALL : LANE);
  const laneY = (j: number) =>
    MAIN + GAP + lanes.slice(0, j).reduce((a, l) => a + laneH(l) + GAP, 0);
  const H = laneY(lanes.length) - GAP;
  const wet = lanes.findIndex((l) => l.water);
  const ticks = HOURS.filter((m) => m > from && m < to);
  const balNow = byNow(d, end).gap;
  const laneAt = (y: number) =>
    lanes.find(
      (l, j) => (l.level?.says || l.water) && y >= laneY(j) && y < laneY(j) + laneH(l),
    )?.key;
  const touched = lanes.find((l) => l.key === grown.key);
  const said =
    grown.key !== null && inside
      ? touched?.water
        ? inside.waterSaid(touched.water, d)
        : ((touched?.level && inside.levelSaid(touched.level, d)) ??
          inside.hoursSaid(d, e))
      : null;
  return (
    <div className={"k-hours" + (shut ? " shut" : "")}>
      {/* the time charts' one head (Q-250 (a)): its icon, then its reading as a tile to tap and
          the curves' «stima»; no value, the bars above say the day's ± (rule 03) */}
      <ChartHead glyph={{ nutrient: "kcal" }}>
        <button
          type="button"
          className="k-chead-line k-hours-mode"
          aria-pressed={balance}
          aria-label={balance ? "Saldo: tocca per il ritmo" : "Ritmo: tocca per il saldo"}
          onClick={() => setBalance((x) => !x)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {balance ? (
              <>
                <path d="M2 13 L7 8 L10 9 L14 3" className="in" />
                <path d="M2 13 L14 6" className="out" />
              </>
            ) : (
              <>
                <path d="M2 8 C4 2, 6 2, 8 8 S 12 14, 14 8" className="in" />
                <path d="M2 8 H14" className="out" />
              </>
            )}
          </svg>
          {balance ? "saldo" : "ritmo"}
        </button>
        {/* the eating curves are a sketch until the absorption model (proposal §3 fault 4) */}
        {onShut ? (
          <button
            type="button"
            className="k-chead-say k-hours-key"
            aria-expanded={!shut}
            aria-label={shut ? "Le ore: apri" : "Le ore: chiudi"}
            onClick={() => onShut(!shut)}
          >
            <span>stima</span>
          </button>
        ) : (
          <span className="k-chead-say">
            <span>stima</span>
          </span>
        )}
      </ChartHead>
      {!shut && (
        <>
          {/* the hours' own line, its icon at its left as every lane's */}
          <span className="k-hours-ic" aria-hidden="true">
            <Glyph of={{ ui: "time" }} size="xs" />
          </span>
          <span className="k-hours-clock" aria-hidden="true">
            {ticks
              .filter((m) => m % 360 === 0)
              .map((m) => (
                <span key={m} style={{ left: X(m) }}>
                  {String((m / 60) % 24).padStart(2, "0")}
                </span>
              ))}
          </span>
          <div className="k-hours-icons">
            <span
              className="k-hours-ic"
              aria-hidden="true"
              style={{ height: AX - GAP / 2 }}
            >
              <Glyph of={{ fam: "food" }} size="xs" />
            </span>
            <span
              className="k-hours-ic"
              aria-hidden="true"
              style={{ height: MAIN - AX - GAP / 2 }}
            >
              <Glyph of={{ nutrient: "kcal" }} size="xs" />
            </span>
            {lanes.map((l) => (
              <LaneKey key={l.key} l={l} height={laneH(l)} onTurn={turn} open />
            ))}
          </div>
          <div ref={ref} className="k-hours-grid" style={{ height: H }}>
            <button
              type="button"
              className={"k-dc-hit k-hours-say" + (said ? " k-grown" : "")}
              aria-label="Le ore: tocca per leggerle"
              aria-expanded={!!said}
              {...grown.tile(grown.key ?? "hours")}
              onClick={(ev) => {
                const top = ev.currentTarget.getBoundingClientRect().top;
                // by the keyboard there is no place touched: the hours
                grown.toggle((ev.detail && laneAt(ev.clientY - top)) || "hours");
              }}
            >
              <svg width={W} height={H} aria-hidden="true">
                {ticks.map((m) => (
                  <line key={m} x1={X(m)} x2={X(m)} y1="0" y2={H} className="grid" />
                ))}
                {lanes.map((l, j) => (
                  <rect
                    key={l.key}
                    x="0"
                    y={laneY(j)}
                    width={W}
                    height={laneH(l)}
                    rx="6"
                    className="lane"
                  />
                ))}
                <defs>
                  <pattern
                    id="k-hours-hatch"
                    width="4"
                    height="4"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(135)"
                  >
                    <rect width="2" height="4" className="hatch" />
                  </pattern>
                </defs>
                {/* the eaten: its rates above the axis in «ritmo», its running totals in «saldo»;
              a meal still to eat hatched (VIS-22) */}
                {inS.map((s, j) => {
                  const shape = band(
                    inR[j]!.lo.map((v, i) => lerp(Yr(v), Ys(s.lo[i]!))),
                    inR[j]!.hi.map((v, i) => lerp(Yr(v), Ys(s.hi[i]!))),
                  );
                  const l = layers[j]!;
                  return (
                    <g key={l.key}>
                      <path
                        d={shape}
                        fill={l.dim ? dimmed(l.c, 35) : l.planned ? dimmed(l.c, 45) : l.c}
                      />
                      {l.planned && <path d={shape} fill="url(#k-hours-hatch)" />}
                    </g>
                  );
                })}
                <g opacity={1 - t}>
                  {outR.map((s, j) => (
                    <path
                      key={d.pieces[j]!.key}
                      d={band(s.lo.map(Yd), s.hi.map(Yd), done)}
                      fill={pieceBg(d.pieces[j]!.fam)}
                    />
                  ))}
                  {d.now !== null &&
                    outR.map((s, j) => (
                      <path
                        key={"f" + d.pieces[j]!.key}
                        d={band(s.lo.map(Yd), s.hi.map(Yd), ahead)}
                        fill={pieceBg(d.pieces[j]!.fam)}
                        className="ahead"
                      />
                    ))}
                  {/* a session still to do: its rate hatched over its colour (Q-248 (a)) */}
                  {outR.map(
                    (s, j) =>
                      d.pieces[j]!.planned && (
                        <path
                          key={"h" + d.pieces[j]!.key}
                          d={band(s.lo.map(Yd), s.hi.map(Yd))}
                          fill="url(#k-hours-hatch)"
                        />
                      ),
                  )}
                  <line x1="0" x2={W} y1={AX} y2={AX} className="axis" />
                  {d.meals.map((q, j) => (
                    <circle
                      key={j}
                      cx={X(q.m)}
                      cy={AX}
                      r="2.5"
                      fill={q.c}
                      className="meal"
                    />
                  ))}
                </g>
                <g opacity={t}>
                  <path
                    d={band(
                      M.map((_, i) => Ys(Math.max(0, outC[i]! - fan(i)))),
                      M.map((_, i) => Ys(outC[i]! + fan(i))),
                      fanIdx,
                    )}
                    className="sd"
                  />
                  <path d={"M" + pts(outC.map(Ys), done).join(" L")} className="spent" />
                  {d.now === null && !e.said && (
                    <line
                      x1={W - 1.5}
                      x2={W - 1.5}
                      y1={Ys(endIn)}
                      y2={Ys(endOut)}
                      stroke={balanceTone(e, ten(endIn - endOut))}
                      className="gapl"
                    />
                  )}
                </g>
                {d.now !== null && (
                  <line x1={X(end)} x2={X(end)} y1="0" y2={MAIN} className="now" />
                )}
                {lanes.map((l, j) => (
                  <g key={l.key}>{lane(l, laneY(j), X, W, d.now)}</g>
                ))}
              </svg>
              {/* said roughly (BD-46): the hours of the rest were never said, so no balance by them */}
              {d.now !== null && !e.said && (
                <b className="k-hours-bal" style={{ left: X(end) }}>
                  adesso {signed(balNow)}
                </b>
              )}
              {d.now !== null && wet >= 0 && (
                <b className="k-hours-bal" style={{ left: X(end), top: laneY(wet) + 2 }}>
                  {waterGap(lanes[wet]!.water!, d.now)}
                </b>
              )}
            </button>
          </div>
          {away.length > 0 && (
            <div className="k-hours-away">
              {away.map((l) => (
                <LaneKey key={l.key} l={l} height={LANE} onTurn={turn} />
              ))}
            </div>
          )}
          {said && inside && (
            <inside.SignPart key={grown.key} grown={grown} said={said} />
          )}
        </>
      )}
    </div>
  );
}

/** A row's key: its icon, which shuts the row, or opens it again from the line of the shut ones. */
function LaneKey({
  l,
  height,
  open = false,
  onTurn,
}: {
  l: DayLane;
  height: number;
  open?: boolean;
  onTurn: (key: string) => void;
}) {
  return (
    <button
      type="button"
      className="k-hours-ic"
      style={{ height }}
      aria-expanded={open}
      aria-label={open ? WORDS.lane.shut(l.name) : WORDS.lane.open(l.name)}
      onClick={() => onTurn(l.key)}
    >
      <Glyph of={l.glyph} size="xs" />
    </button>
  );
}

/** How far the water had by now is from what is due by now, as the balance above it. */
const waterGap = (w: WaterLane, now: number) =>
  F.signed(waterAt(w, now).had - valueAt(w.due, now), "l");

/** The water's row: had from food and drunk, the planned hatched over them, on the band of what is due. */
function waterLane(
  w: WaterLane,
  y: number,
  X: (m: number) => number,
  now: number | null,
): ReactNode {
  const last = w.due.at(-1)![1];
  const top = Math.max(last + w.sd, ...w.pts.map((p) => p[1] + p[2] + p[3] + p[4]));
  const Y = (v: number) => y + TALL - 2 - (v / top) * (TALL - 4);
  const at = (m: number, v: number) => X(m).toFixed(1) + "," + Y(v).toFixed(1);
  const sum = (p: WaterLane["pts"][number], k: number) =>
    p.slice(1, k + 1).reduce((a, v) => a + v, 0);
  // the part `k` lies between the sum of those under it and its own
  const part = (k: number) =>
    "M" +
    w.pts.map((p) => at(p[0], sum(p, k))).join(" L") +
    " L" +
    [...w.pts]
      .reverse()
      .map((p) => at(p[0], sum(p, k - 1)))
      .join(" L") +
    " Z";
  // the need is as sure as it is at the day's end: its width grows with it
  const band = (s: 1 | -1) => w.due.map(([m, v]) => at(m, v * (1 + (s * w.sd) / last)));
  const some = (k: number) => w.pts.some((p) => p[k]! > 0);
  return (
    <>
      <path
        d={"M" + band(1).join(" L") + " L" + band(-1).reverse().join(" L") + " Z"}
        className="sd"
      />
      {some(1) && <path d={part(1)} className="wet fam-food" />}
      {some(2) && <path d={part(2)} className="wet fam-drink" />}
      {[3, 4].map(
        (k) =>
          some(k) && (
            <g key={k}>
              <path
                d={part(k)}
                className={"wet plan fam-" + (k === 3 ? "food" : "drink")}
              />
              <path d={part(k)} fill="url(#k-hours-hatch)" />
            </g>
          ),
      )}
      <path
        d={
          "M" +
          w.pts
            .filter((p) => now === null || p[0] <= now)
            .map((p) => at(p[0], sum(p, 2)))
            .join(" L")
        }
        className="spent"
      />
      {now !== null && (
        <line x1={X(now)} x2={X(now)} y1={y} y2={y + TALL} className="now" />
      )}
    </>
  );
}

/** A line's points up to a minute and from it on, the point at that minute in both. */
export function cutAt(
  pts: readonly (readonly [number, number])[],
  at: number,
): [[number, number][], [number, number][]] {
  const been = pts.filter(([m]) => m <= at).map(([m, v]) => [m, v] as [number, number]);
  const toCome = pts.filter(([m]) => m > at).map(([m, v]) => [m, v] as [number, number]);
  const a = been.at(-1);
  const b = toCome[0];
  if (a && b) {
    const v = a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0]);
    if (a[0] < at) been.push([at, v]);
    toCome.unshift([at, v]);
  }
  return [been, toCome];
}

function lane(
  l: DayLane,
  y: number,
  X: (m: number) => number,
  W: number,
  now: number | null,
): ReactNode {
  const spans = (l.spans ?? []).map((s, j) => (
    <rect
      key={j}
      x={X(s.from)}
      y={y + (LANE - BH) / 2}
      width={Math.max(3, X(s.to) - X(s.from))}
      height={BH}
      rx="4"
      className={"span fam-" + s.fam}
    />
  ));
  if (l.water) return waterLane(l.water, y, X, now);
  if (!l.level) return spans;
  const { pts, mark, fam } = l.level;
  const hi = Math.max(mark * 2.2, Math.max(0, ...pts.map(([, v]) => v)) * 1.1);
  const y0 = y + LANE - 3;
  const Yc = (v: number) => y0 - (Math.min(v, hi) / hi) * (LANE - 6);
  const line = (of: readonly (readonly [number, number])[]) =>
    of.map(([m, v]) => X(m).toFixed(1) + "," + Yc(v).toFixed(1)).join(" L");
  const [been, toCome] = now === null ? [pts, []] : cutAt(pts, now);
  const ends = now === null ? W : X(now);
  return (
    <>
      {spans}
      <rect x={0} y={Yc(mark)} width={W} height={y0 - Yc(mark)} className="mark" />
      {been.length > 0 && (
        <path
          d={`M0,${y0} L${line(been)} L${ends},${y0} Z`}
          className={"level fam-" + fam}
        />
      )}
      {/* after now it is what is expected, dashed as the use above it (PAT-115) */}
      {toCome.length > 1 && (
        <path d={"M" + line(toCome)} className={"ahead fam-" + fam} />
      )}
    </>
  );
}
