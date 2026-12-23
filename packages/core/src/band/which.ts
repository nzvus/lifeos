/**
 * core/band/which.ts — typed against band (W-233, BD-40, BD-44): which rows a day reads when both
 * are there. Nothing is written: what is not read stays stored and shown as his.
 *
 * **Steps.** A day with one reading of the band or more reads the band's alone; his typed counts
 * of that day stay, not read. (Hours on feet are his either way: another field.)
 *
 * **Night.** His pieces joined as everywhere (`sleepPeriods`: gaps to 2 h), against each night
 * the band ended:
 *   1. only one of the two → that one;
 *   2. the two meet, and both ends are within 30 minutes → the band's times and minutes, his
 *      quality; his stays;
 *   3. they meet and an end is further apart, or his night covers several of the band's → his
 *      own, and the night says the two differ. He settles it by binning one: a binned night of
 *      the band never comes back (`plan.ts`);
 *   4. a night the band has not ended yet never stands before a typed one.
 * 30 minutes: the band `engines/sleep` calls regular, so the pick alone never costs regularity.
 */
import { sleepPeriods } from "../engines/sleep";
import { DEVICE } from "./plan";

export const SAME_NIGHT_MIN = 30;

/** The rows a day's steps are read from. */
export function stepsRead<R extends { source: string }>(rows: readonly R[]): R[] {
  const band = rows.filter((r) => r.source === DEVICE);
  return band.length ? band : [...rows];
}

export type NightRow = {
  id: string;
  source: string;
  start: Date;
  end: Date;
  /** False: the band had not ended this night yet (its seal says so). */
  whole?: boolean;
};
export type NightRead<R> = {
  from: "band" | "typed";
  /** The rows read. */
  read: R[];
  /** The rows of the other hand on the same night: kept, not read. */
  kept: R[];
  /** The two are not the same night by more than half an hour: his to settle. */
  differ: boolean;
};

const apart = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60_000;

/** The nights read, oldest first; a piece `sleepPeriods` leaves out (over 14 h) is in none. */
export function nightsRead<R extends NightRow>(rows: readonly R[]): NightRead<R>[] {
  const band = rows.filter((r) => r.source === DEVICE);
  const his = rows.filter((r) => r.source !== DEVICE);
  const typed = sleepPeriods(his).map((p) => ({
    bed: p.bed,
    wake: p.wake,
    rows: his.filter((r) => r.start >= p.bed && r.end <= p.wake),
  }));
  const meets = (r: R) => typed.filter((p) => r.start < p.wake && r.end > p.bed);
  const out: NightRead<R>[] = band
    .filter((r) => !meets(r).length)
    .map((r) => ({ from: "band", read: [r], kept: [], differ: false }));
  for (const p of typed) {
    const met = band.filter((r) => meets(r).includes(p));
    const [one] = met;
    const same =
      met.length === 1 &&
      meets(one!).length === 1 &&
      apart(one!.start, p.bed) <= SAME_NIGHT_MIN &&
      apart(one!.end, p.wake) <= SAME_NIGHT_MIN;
    out.push(
      same && one!.whole !== false
        ? { from: "band", read: met, kept: p.rows, differ: false }
        : { from: "typed", read: p.rows, kept: met, differ: met.length > 0 && !same },
    );
  }
  return out.sort((a, b) => a.read[0]!.start.getTime() - b.read[0]!.start.getTime());
}
