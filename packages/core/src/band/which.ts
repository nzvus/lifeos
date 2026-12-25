/**
 * core/band/which.ts — typed against band (W-233, BD-40, BD-44; Q-657 (a)): what a day reads when
 * both are there. Nothing is written: what is not read stays stored and shown as the user's. Each
 * reader of steps or nights goes through here; with no row of the band's it answers the rows it
 * was given, as they are. A row is the band's when it holds the band's text (`said.ts`).
 *
 * **Steps** (`stepsRead`). A correction of the user's wins:
 *   1. a typed count with no hour is the day's total, alone, where the typed ones by themselves
 *      read it (`totalByDay`: it holds more than the last typed at an hour);
 *   2. a typed count with an hour sets the count at that moment, and what the band counts later
 *      goes on from it. The band keeps its count by the hour, so inside the hour of the typed
 *      one its own count is the nearest to the typed one that hour allows: a count typed off the
 *      wrist changes nothing;
 *   3. no typed one: the band's, a reading at the end of each hour that moved or came before one
 *      that did, and one at the moment the band knows up to. Steps with no known hour count from
 *      the end of the stretch they may be in; none after it: the day's total, with no hour.
 *
 * **Night** (`nightsRead`, `sleepRead`). Typed pieces joined as everywhere (`sleepPeriods`: gaps
 * to 2 h), against each night of the band's:
 *   1. only one of the two → that one;
 *   2. the two meet, and both ends are within 30 minutes → the band's times and minutes, the
 *      user's quality; theirs stays. A nap (under 3 h) typed so near the night that the two join
 *      is left out of the comparison, and read;
 *   3. they meet and an end is further apart, or the typed night is several of the band's →
 *      the typed one, and the night says the two `differ`. The user settles it by binning one: a
 *      binned night of the band never comes back (`plan.ts`);
 *   4. a night the band has not ended yet never stands before a typed one.
 * 30 minutes: the band `engines/sleep` calls regular, so the pick alone never costs regularity.
 */
import { totalByDay } from "../engines/signals";
import { sleepPeriods } from "../engines/sleep";
import { hoursIn, saidIn, type Hours } from "./said";

export const SAME_NIGHT_MIN = 30;

type Reading = { at: Date | null; steps: number };
/** A row of steps as a reader has it: `band` its text of the band's, when it holds one. */
export type StepsRow = {
  day: string;
  at: Date | null;
  steps: number | null;
  band?: string | null | undefined;
};

/**
 * The rows a day's steps are read from: a day with a row of the band's gets its readings
 * (`reading`: one as the caller's row), and a row whose count is not read keeps its other values
 * with `steps` null (hours on feet are the user's either way). The other days as they were.
 */
export function stepsRead<R extends StepsRow>(
  rows: readonly R[],
  reading: (row: R, r: Reading) => R = (row, r) => ({ ...row, ...r }),
): readonly R[] {
  const days = new Set(rows.flatMap((r) => (r.band ? [r.day] : [])));
  if (days.size === 0) return rows;
  const out: R[] = [];
  const read = new Set<string>();
  for (const { day } of rows) {
    if (read.has(day)) continue;
    read.add(day);
    const own = rows.filter((r) => r.day === day);
    if (!days.has(day)) {
      out.push(...own);
      continue;
    }
    const typed = own.filter((r) => !r.band && r.steps !== null);
    // the typed ones alone, read as on a day with no band: is it the one with no hour?
    const counts = typed.map((r) => ({ day, n: r.steps!, at: r.at?.getTime() ?? null }));
    const total = typed.length > 0 && totalByDay(counts)[0]!.at === null;
    // two bands on one day are never added: the one that counted more
    const band = own.reduce<R | null>(
      (a, r) => (r.band && (r.steps ?? 0) > (a?.steps ?? -1) ? r : a),
      null,
    );
    for (const r of own)
      out.push(r.band || (total && r.at !== null) ? { ...r, steps: null } : r);
    if (total || !band) continue;
    const hours = hoursIn(band.band);
    const placed = typed.filter((r) => r.at !== null);
    const more = hours
      ? readingsOf(hours, band.steps!, placed as Reading[])
      : placed.length
        ? []
        : [{ at: null, steps: band.steps! }];
    out.push(...more.map((r) => reading(band, r)));
  }
  return out;
}

type Counted = {
  day: string;
  n: number;
  at?: number | null | undefined;
  band?: string | null | undefined;
};
/**
 * A running total's readings with a device's day read as `stepsRead` says: a period's readers,
 * by their count `n`, `at` in milliseconds.
 */
export function countsRead<R extends Counted>(
  rows: readonly R[],
): { day: string; n: number; at: number | null }[] {
  const all = rows.map(({ day, n, at, band }) => ({
    day,
    steps: n as number | null,
    at: at == null ? null : new Date(at),
    band,
  }));
  return stepsRead(all).flatMap((r) =>
    r.steps === null ? [] : [{ day: r.day, n: r.steps, at: r.at?.getTime() ?? null }],
  );
}

/** The band's readings of its day, going on from the typed ones. */
function readingsOf(h: Hours, total: number, typed: readonly Reading[]): Reading[] {
  const set = typed
    .map((r) => ({ at: r.at!.getTime() / 1000, steps: r.steps }))
    .sort((a, b) => a.at - b.at);
  /** What a typed count adds to, or takes from, the band's from its moment on. */
  const shiftAt = (t: number) => {
    const last = set.findLast((x) => x.at <= t);
    if (!last) return 0;
    const [low, high] = countAt(h, last.at);
    return last.steps - Math.min(high, Math.max(low, last.steps));
  };
  const ends = h.hours.flatMap((n, i) => {
    const end = Math.min(h.from + (i + 1) * 3600, h.to);
    const cut = h.lost && end > h.lost.from && end < h.lost.to;
    const moves = n || h.hours[i + 1] || end === h.to;
    return n === null || cut || !moves ? [] : [end];
  });
  const out: Reading[] = ends
    .filter((t) => !set.some((x) => x.at === t))
    .map((t) => ({ at: new Date(t * 1000), steps: countAt(h, t)[0] + shiftAt(t) }));
  const day = total + shiftAt(Infinity);
  const last = Math.max(ends.at(-1) ?? -Infinity, set.at(-1)?.at ?? -Infinity);
  const read = set.at(-1)?.at === last ? set.at(-1)!.steps : (out.at(-1)?.steps ?? 0);
  return day > read ? [...out, { at: null, steps: day }] : out;
}

/** The band's count at an instant: the least and the most its hours allow. */
function countAt(h: Hours, t: number): [number, number] {
  let [low, high] = [0, 0];
  for (const [i, n] of h.hours.entries()) {
    const start = h.from + i * 3600;
    if (start >= t) break;
    high += n ?? 0;
    if (Math.min(start + 3600, h.to) <= t) low += n ?? 0;
  }
  if (h.lost && t > h.lost.from) high += h.lost.steps;
  if (h.lost && t >= h.lost.to) low += h.lost.steps;
  return [low, Math.max(low, high)];
}

export type NightRow = {
  start: Date;
  end: Date;
  /** Its text of the band's, when it holds one. */
  band?: string | null | undefined;
};
export type NightRead<R> = {
  from: "band" | "typed";
  /** The rows read. */
  read: R[];
  /** The rows of the other hand on the same night: kept, not read. */
  kept: R[];
  /** The two are not the same night by more than half an hour: the user's to settle. */
  differ: boolean;
};

/** Under this a typed piece outside the band's night is a nap, not half of a night it missed. */
export const NAP_UNDER_MS = 3 * 3_600_000;

/**
 * The typed pieces that are naps beside the band's night, when the others are that same night
 * (both ends within half an hour); null when no run of them is.
 */
function napsBeside<R extends NightRow>(band: R, typed: readonly R[]): R[] | null {
  const rows = [...typed].sort((a, b) => a.start.getTime() - b.start.getTime());
  for (let length = rows.length; length > 0; length--)
    for (let i = 0; i + length <= rows.length; i++) {
      const run = rows.slice(i, i + length);
      const wake = new Date(Math.max(...run.map((r) => r.end.getTime())));
      const others = rows.filter((r) => !run.includes(r));
      if (
        apart(band.start, run[0]!.start) <= SAME_NIGHT_MIN &&
        apart(band.end, wake) <= SAME_NIGHT_MIN &&
        others.every(
          (r) =>
            r.end.getTime() - r.start.getTime() < NAP_UNDER_MS &&
            (r.end <= band.start || r.start >= band.end),
        )
      )
        return others;
    }
  return null;
}

const apart = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60_000;

/** The nights read, oldest first; a piece `sleepPeriods` leaves out (over 14 h) is in none. */
export function nightsRead<R extends NightRow>(rows: readonly R[]): NightRead<R>[] {
  const band = rows.filter((r) => r.band);
  const theirs = rows.filter((r) => !r.band);
  const typed = sleepPeriods(theirs).map((p) => ({
    bed: p.bed,
    wake: p.wake,
    rows: theirs.filter((r) => r.start >= p.bed && r.end <= p.wake),
  }));
  const meets = (r: R) => typed.filter((p) => r.start < p.wake && r.end > p.bed);
  const out: NightRead<R>[] = band
    .filter((r) => !meets(r).length)
    .map((r) => ({ from: "band", read: [r], kept: [], differ: false }));
  for (const p of typed) {
    const met = band.filter((r) => meets(r).includes(p));
    const [one] = met;
    const naps =
      met.length === 1 && meets(one!).length === 1 ? napsBeside(one!, p.rows) : null;
    out.push(
      naps && saidIn(one!.band)?.whole !== false
        ? {
            from: "band",
            read: [...met, ...naps],
            kept: p.rows.filter((r) => !naps.includes(r)),
            differ: false,
          }
        : { from: "typed", read: p.rows, kept: met, differ: met.length > 0 && !naps },
    );
  }
  return out.sort((a, b) => a.read[0]!.start.getTime() - b.read[0]!.start.getTime());
}

/** The sleep pieces read, in the order given: all but those the other hand's night stands for. */
export function sleepRead<R extends NightRow>(rows: readonly R[]): readonly R[] {
  if (!rows.some((r) => r.band)) return rows;
  const kept = new Set(nightsRead(rows).flatMap((n) => n.kept));
  return rows.filter((r) => !kept.has(r));
}
