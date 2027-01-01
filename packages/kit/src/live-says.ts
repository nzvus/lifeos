/**
 * What a live activity's card says of the sign touched on it (PAT-115; W-211): a set's bar with the
 * wait before it, today's column, a muscle's week, an exercise's tonnes, one left out today; and the head's strip, how
 * far all of it is and the time left. Its
 * numbers are the drawing's own (`LiveRun.tsx`, `LiveCard.tsx`). Late, with what only a tap draws. Pure.
 */
import { bandSaid, said, setOf } from "./cube-says";
import { F } from "./format";
import type { LiveLeft, LivePart, LiveStripData } from "./Live";
import type { BandRow, PairTile, StackCol } from "./LiveCard";
import type { LiveBar, LiveMark } from "./LiveRun";
import { valueSaid, type SignSaid } from "./sign-says";
import { LIVE_SIGNS as L, SIGNS } from "./sign-words";

const S = SIGNS.cube;

/** The star: a set done that reached the most reps at its load, or the next one that would. */
function starSaid({ of, reached, reach }: LiveBar): string | null {
  if (!of?.best || of.s.reps == null || !(reached || reach)) return null;
  const at = of.s.load ? of.s.load + "\u00a0kg" : null;
  return (reached ? L.record : L.reach)(at, of.s.reps - of.best, of.best);
}

/** The block before a bar: the wait, against the one planned and the last time's. */
const gapSaid = ({ gap }: LiveBar): string | null =>
  gap ? L.gap(gap.shown, gap.done, gap.plan, gap.was) : null;

/** A bar of the lit exercise, all that is drawn on it. */
export function barSaid(b: LiveBar): SignSaid | null {
  if (!b.of) return null;
  const { s, plan, last, day } = b.of;
  const mine = setOf(s);
  const [sx, dx] = s.sides ?? [];
  const on = day ? F.date(day) : null;
  return said((s.warmup ? S.warmup : b.done ? S.done : S.toDo) + " " + mine, [
    s.sides && (dx == null ? L.sideLeft : sx !== dx ? L.sides(sx, dx) : null),
    plan?.label &&
      (setOf(plan) === mine ? b.done && S.asPlanned : S.planned(setOf(plan))),
    last?.label &&
      (setOf(last) === mine ? S.asLast : S.last(setOf(last))) + (on ? L.on(on) : ""),
    starSaid(b),
    s.warmup && S.notCounted,
    gapSaid(b),
  ]);
}

/** Tonnes as the card writes them. */
const tons = (t: number) => Math.round(t * 10) / 10;

/** Today's column, against the one before it. */
export function colsSaid(cols: readonly StackCol[]): SignSaid | null {
  const at = cols.findIndex((c) => c.now);
  const now = cols[at]?.tons;
  if (now === undefined) return null;
  const before = cols[at - 1]?.tons;
  if (!tons(now))
    return said(L.nothingYet, [
      before === undefined ? L.noBefore : L.before + " " + F.num(tons(before), "t"),
    ]);
  const one = valueSaid({
    unit: "t",
    done: L.session,
    parts: [{ state: "done", v: tons(now) }],
    against:
      before === undefined
        ? []
        : [
            {
              by: "line",
              name: L.before,
              v: tons(before),
              gap: tons(tons(now) - tons(before)),
            },
          ],
  });
  return before === undefined ? { ...one, text: L.noBefore + "." } : one;
}

/** A muscle's week: its range, and where today's sets still to do bring it. */
export function weekSaid(r: BandRow): SignSaid {
  const week = bandSaid({ name: r.name, sets: r.value, band: r.band });
  if (r.plan <= 0) return week;
  const then = r.value + r.plan;
  const [low, high] = r.band;
  const off = then < low ? then - low : then > high ? then - high : 0;
  return {
    ...week,
    text:
      week.text +
      " " +
      L.then(
        F.n(r.plan),
        F.n(then),
        off ? SIGNS.gap(F.n(Math.abs(off)), off > 0) : SIGNS.inside,
      ),
  };
}

/** An exercise's tonnes today: what is still to do, and the last time's. */
export function pairSaid(t: PairTile): SignSaid {
  const [done, plan, was] = [tons(t.done), tons(t.plan), tons(t.was)];
  const num = (v: number) => F.num(v, "t");
  const gap = tons(done - was);
  return said(t.name + (done ? " " + num(done) : ""), [
    t.off && L.off,
    !done && !plan && !was && S.noLoad,
    plan > done && L.toDo(num(plan)),
    was > 0 &&
      (!done
        ? S.last(num(was))
        : gap
          ? SIGNS.gap(num(Math.abs(gap)), gap > 0) + " " + S.run.last + ", " + num(was)
          : S.asLast),
  ]);
}

/** An exercise left out today, over its verbs. */
export const offSaid = (marks: readonly LiveMark[]): SignSaid =>
  said(L.leftOut, [L.offSets(marks.filter((m) => !m.warmup).length)]);

/** The time left in its parts, whole minutes: the longest takes what rounding leaves, so they sum up. */
function leftParts(of: LiveLeft): number[] {
  const s = [of.workS, of.restS, of.changeS];
  const all = Math.round((s[0]! + s[1]! + s[2]!) / 60);
  const min = s.map((v) => Math.round(v / 60));
  const top = s.indexOf(Math.max(...s));
  min[top] = all - min.reduce((a, v, i) => (i === top ? a : a + v), 0);
  return min;
}

/** The head's strip: the time left and what it is made of, the sets done, the part of now. */
export function stripSaid({ parts, note }: LiveStripData): SignSaid {
  const live = parts.filter((p) => !p.off);
  const sum = (of: readonly LivePart[], v: (p: LivePart) => number) =>
    Math.round(of.reduce((n, p) => n + v(p), 0));
  const made = sum(live, (p) => p.size * p.done);
  const now = live.find((p) => p.now);
  const left = note?.of;
  const [work, rest, change] = left ? leftParts(left) : [];
  const off = parts.length - live.length;
  return said(left?.sets ? L.left(F.num(work! + rest! + change!, "min")) : L.noLeft, [
    !!left?.sets &&
      L.leftOf(
        left.sets,
        [
          L.work(work!, left.pace === undefined ? null : F.n(left.pace, 1)),
          rest! > 0 && L.waits(rest!),
          change! > 0 && L.changes(change!),
        ].filter((x) => x !== false),
      ),
    L.made(
      made,
      sum(live, (p) => p.size),
    ),
    now &&
      note &&
      L.nowOn(
        note.name,
        sum([now], (p) => p.size * p.done),
        now.size,
      ),
    off > 0 && L.outOf(off),
    !!left?.sets && L.noWarmups,
  ]);
}
