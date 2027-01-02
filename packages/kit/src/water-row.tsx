/**
 * The water's row under the day's hours, drawn (W-269 (1), Q-698): late with what only a tap draws, since
 * the hours are shut at rest (`inside.ts`; W-237's weights).
 */
import type { ReactNode } from "react";
import type { WaterLane } from "./DayHours";
import { valueAt, waterAt } from "./day-hours";
import { F } from "./format";

/** How far the water had by now is from what is due by now, as the balance above it. */
export const waterGap = (w: WaterLane, now: number) =>
  F.signed(waterAt(w, now).had - valueAt(w.due, now), "l");

/** The water's row: had from food and drunk, the planned hatched over them, on the band of what is due. */
export function waterRow(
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
