/**
 * What the signs of the days and of the day's small facts say when they are tapped (PAT-115, W-219): a
 * day's count against its goal, a night against the usual bed and wake, its hours against their band.
 * The numbers each drawing was given in, one sentence out; late (`inside.ts`). A planned day's is
 * `rowSaid`, a `Trend`'s its own. Pure.
 */
import { F } from "./format";
import { valueSaid, type SignSaid } from "./sign-says";
import { SIGNS } from "./sign-words";
import type { FactDraw, SmallFactData } from "./SmallFact";
import type { TimeCount } from "./time-days";
import type { TrendData } from "./Trend";

const S = SIGNS.night;

/** A day's bar and the line across it: how many, of how many. `going`: that day is not over. */
export const countSaid = ({ v, goal, unit }: TimeCount, going: boolean): SignSaid =>
  valueSaid({
    unit,
    parts: [{ state: "done", v }],
    against: [{ by: "goal", v: goal, gap: v - goal }],
    going,
  });

/** A band's two ends, never one on each of two lines. */
const whole = (band: string) => band.replace("–", "–\u2060");

const DAY = 1440;
const round = (m: number) => ((m % DAY) + DAY) % DAY;

/** A clock minute against a band of them, which may go past midnight: told by its nearer end. */
function against(m: number, [lo, hi]: readonly [number, number]): string {
  const band = lo === hi ? F.time(lo) : whole(F.time(lo) + "–" + F.time(hi));
  if (round(m - lo) <= round(hi - lo)) return S.asUsual(band);
  const late = round(m - hi);
  const early = round(lo - m);
  return S.fromUsual(F.hm(Math.min(late, early)), late < early, band);
}

/** The night on its dial, each end against its band; null with no band drawn. */
function dialSaid(s: Extract<FactDraw, { kind: "dial" }>): SignSaid | null {
  const each = [
    s.usualBed && S.bed + " " + against(s.bed, s.usualBed),
    s.usualWake && S.wake + " " + against(s.wake, s.usualWake),
  ].filter(Boolean);
  if (!each.length) return null;
  return {
    title: S.name + " " + F.time(s.bed) + "–" + F.time(s.wake),
    text: each.join(", ") + ".",
  };
}

/** A shut chart of hours: its last one against its band, written as its tile writes it. */
function hoursOf(d: TrendData): SignSaid | null {
  const l = d.lines[0];
  const v = l?.values.at(-1) ?? null;
  if (!l?.band || !l.sign?.band || v === null) return null;
  const [lo, hi] = l.band;
  const gap = v < lo ? v - lo : v > hi ? v - hi : 0;
  const min = (h: number) => F.hm(Math.round(h * 60));
  return {
    title: (l.sign.name ?? l.name) + " " + min(v),
    text:
      (gap ? SIGNS.gap(min(Math.abs(gap)), gap > 0) : SIGNS.inside) +
      ` ${l.sign.band.name ?? SIGNS.against[l.sign.band.by]}, ${whole(F.range(lo, hi, "h"))}.`,
  };
}

/** What a shut fact's sign says: its chart's band, or its dial's two where that is what it draws. */
export function factSaid(f: SmallFactData): SignSaid | null {
  if (f.spark) return hoursOf(f.spark);
  return f.draw.kind === "dial" ? dialSaid(f.draw) : null;
}
