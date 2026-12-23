/**
 * Calendar dates as `YYYY-MM-DD` strings (v1's convention: a date has no
 * time and no zone). Arithmetic goes through UTC midnight, so a daylight
 * saving change can never shift a date.
 */

export type IsoDate = string;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a date, rejecting impossible ones (2026-02-30). */
export function parseDate(d: IsoDate): Date {
  const m = ISO.exec(d);
  if (!m) throw new RangeError(`not a YYYY-MM-DD date: ${d}`);
  const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (t.getUTCMonth() !== Number(m[2]) - 1) throw new RangeError(`no such date: ${d}`);
  return t;
}

export function formatDate(t: Date): IsoDate {
  return t.toISOString().slice(0, 10);
}

/** The dates made last, by their midnight. */
const dates = new Map<number, IsoDate>();
export function addDays(d: IsoDate, n: number): IsoDate {
  if (Number.isInteger(n)) {
    // a day of UTC is always so long
    const ms = midnight(d) + n * 864e5;
    let to = dates.get(ms);
    if (to === undefined) {
      to = formatDate(new Date(ms));
      if (dates.size >= 2_000) dates.clear();
      dates.set(ms, to);
    }
    return to;
  }
  const t = parseDate(d);
  t.setUTCDate(t.getUTCDate() + n);
  return formatDate(t);
}

/** The dates read last, each with its midnight: one drawn day asks the same few thousands of times. */
const midnights = new Map<IsoDate, number>();
function midnight(d: IsoDate): number {
  let ms = midnights.get(d);
  if (ms === undefined) {
    ms = parseDate(d).getTime();
    if (midnights.size >= 2_000) midnights.clear();
    midnights.set(d, ms);
  }
  return ms;
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((midnight(b) - midnight(a)) / 864e5);
}

/** ISO weekday: Monday 1 … Sunday 7. */
export function isoWeekday(d: IsoDate): number {
  return ((new Date(midnight(d)).getUTCDay() + 6) % 7) + 1;
}
