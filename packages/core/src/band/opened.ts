/**
 * core/band/opened.ts — what the opened row of a thing the band wrote draws beside its number
 * (BD-40, BD-44): a day's steps by the hour, a night's minutes awake, deep, light and REM. Read
 * from the row's own text (`said.ts`), never from another read. Pure, Node-free.
 *
 * Totals = parts: what is handed over adds up to the number its row shows, or is not handed over.
 *   steps  they are the band's row's alone, beside the band's own count. A count the user typed is
 *          another row with its own number, which these hours do not make: it gets none, whichever
 *          of the two the day reads (`stepsRead`).
 *   sleep  the band may say less than the whole night (`unsaid`: a piece the user typed, minutes
 *          with no phase); never more: a night cut shorter by the user's hand has no phases.
 */
import type { DayItem } from "../day/timeline";
import { hoursIn, NIGHT_MINUTES, nightIn, SEAL, type NightMinutes } from "./said";

type Row = Pick<DayItem, "values">;

export type OpenedSteps = {
  of: "steps";
  /** The day's start, the hours are counted from it, and the moment the band knows up to (seconds). */
  from: number;
  to: number;
  /**
   * The steps of each hour from `from`, up to `to`: the last may be a part of an hour, a day of a
   * clock change has 23 or 25. null: nothing is known of that hour, which is not 0.
   */
  hours: (number | null)[];
  /** Counted and in no hour, and the stretch they may be in: hours + lost = the row's count. */
  lost?: { steps: number; from: number; to: number } | undefined;
};

export type OpenedNight = {
  of: "sleep";
  /** Each only when the band gave it. */
  minutes: NightMinutes;
  /** The shown minutes the band gives no phase for: minutes + unsaid = the row's hours. */
  unsaid: number;
};

export type Opened = OpenedSteps | OpenedNight;

/** A day's steps by the hour; null: no band's hours here, or not those of the count shown. */
export function openedSteps({ values }: Row): OpenedSteps | null {
  const h = hoursIn(values[SEAL]);
  if (!h || h.hours.every((n) => n === null)) return null;
  const { from, to, hours, lost } = h;
  const sum = hours.reduce<number>((a, n) => a + (n ?? 0), lost?.steps ?? 0);
  if (sum !== Number(values["steps"])) return null;
  return { of: "steps", from, to, hours, ...(lost ? { lost } : {}) };
}

/** The four phases are each rounded to a minute: together they may pass the night by as many. */
const ROUNDING_MIN = NIGHT_MINUTES.length;

/** A night's minutes: `rows` its pieces that are read, `shownMin` the minutes its row shows. */
export function openedNight(rows: readonly Row[], shownMin: number): OpenedNight | null {
  const said = rows.map((r) => nightIn(r.values[SEAL]));
  const minutes: NightMinutes = {};
  let sum = 0;
  for (const k of NIGHT_MINUTES) {
    const given = said.flatMap((m) => m[k] ?? []);
    if (given.length === 0) continue;
    minutes[k] = given.reduce((a, n) => a + n, 0);
    sum += minutes[k];
  }
  const unsaid = Math.round(shownMin) - sum;
  if (sum === 0 || unsaid < -ROUNDING_MIN) return null;
  return { of: "sleep", minutes, unsaid: Math.max(0, unsaid) };
}
