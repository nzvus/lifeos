/**
 * The rows under the day's hours, drawn (VIS-64; the water's, W-269 (1), Q-698): late with what only a tap draws, since
 * the hours are shut at rest (`inside.ts`; W-237's weights).
 */
import type { ReactNode } from "react";
import type { DayLane, WaterLane } from "./DayHours";
import { valueAt, waterAt } from "./day-hours";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { SIGNS } from "./sign-words";

/** A span's own height in its row. */
const BH = 12;

/** How far the water had by now is from what is due by now, as the balance above it. */
export const waterGap = (w: WaterLane, now: number) =>
  F.signed(waterAt(w, now).had - valueAt(w.due, now), "l");

/** The water's row: had from food and drunk, the planned hatched over them, on the band of what is due. */
function waterRow(
  w: WaterLane,
  y: number,
  height: number,
  X: (m: number) => number,
  now: number | null,
): ReactNode {
  const last = w.due.at(-1)![1];
  const top = Math.max(last + w.sd, ...w.pts.map((p) => p[1] + p[2] + p[3] + p[4]));
  const Y = (v: number) => y + height - 2 - (v / top) * (height - 4);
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
        <line x1={X(now)} x2={X(now)} y1={y} y2={y + height} className="now" />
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

/** One row: its spans, its level through the day, or the water. */
export function LaneRow({
  l,
  y,
  height,
  X,
  W,
  now,
}: {
  l: DayLane;
  y: number;
  height: number;
  X: (m: number) => number;
  W: number;
  now: number | null;
}) {
  const spans = (l.spans ?? []).map((s, j) => (
    <rect
      key={j}
      x={X(s.from)}
      y={y + (height - BH) / 2}
      width={Math.max(3, X(s.to) - X(s.from))}
      height={BH}
      rx="4"
      className={"span fam-" + s.fam}
    />
  ));
  if (l.water) return waterRow(l.water, y, height, X, now);
  if (!l.level) return spans;
  const { pts, mark, fam } = l.level;
  const hi = Math.max(mark * 2.2, Math.max(0, ...pts.map(([, v]) => v)) * 1.1);
  const y0 = y + height - 3;
  const Yc = (v: number) => y0 - (Math.min(v, hi) / hi) * (height - 6);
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

/** The rows' keys, each its icon: it shuts the row, or opens it again from the line of the shut ones. */
export function LaneKeys({
  of,
  heightOf,
  open = false,
  onTurn,
}: {
  of: readonly DayLane[];
  heightOf: (l: DayLane) => number;
  open?: boolean;
  onTurn: (key: string) => void;
}) {
  return of.map((l) => (
    <button
      key={l.key}
      type="button"
      className="k-hours-ic"
      style={{ height: heightOf(l) }}
      aria-expanded={open}
      aria-label={open ? SIGNS.lane.shut(l.name) : SIGNS.lane.open(l.name)}
      onClick={() => onTurn(l.key)}
    >
      <Glyph of={l.glyph} size="xs" />
    </button>
  ));
}
