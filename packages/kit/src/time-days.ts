/**
 * The days of one thing, worked out (W-219; calendar.md): which days the row draws and which it
 * folds, how a day is said. Pure: `Time` draws it.
 */
import { addDays } from "./calendar";
import { F } from "./format";
import { monthSaid } from "./Months";
import { WORDS } from "./words";

/** The piece's own words: here, not in `WORDS`, which every page loads. */
export const TIME_WORDS = {
  row: "I giorni: scorri per vedere prima e dopo",
  month: "Il mese: scorri per quello prima o dopo",
  toMonth: "Tocca per aprire il mese",
  toRow: "Tocca per tornare alla riga",
  /** Over the number of empty days folded in one tile. */
  days: "giorni",
  today: "oggi",
  /** A weekday on which it comes back, in the month's head. */
  again: "Si ripete",
  times: (n: number) => (n === 1 ? "fatto" : `fatto ${n} volte`),
  more: {
    before: (n: number) => `Mostra di più, prima: altri ${n}`,
    after: (n: number) => `Mostra di più, dopo: altri ${n}`,
  },
};

export type TimeCount = { v: number; goal: number; unit: string };

/** What stands on a day; a day with nothing has none. */
export type TimeDay = {
  /** How many times it was done; more than one, its mark is fuller. */
  times?: number;
  /** Planned, by hand or by what repeats. With `times` the done one is drawn. */
  planned?: boolean;
  /** A count against its goal: a bar in place of a mark (the steps), said in the day opened. */
  count?: TimeCount;
  /** What it was, in the caller's words («7.400 passi»), said in place of «fatto». */
  said?: string;
};
export type TimeDays = Readonly<Record<string, TimeDay>>;

/** Up to this many empty past days are drawn, one by one. */
const FOLD = 3;

export type RowTile = {
  /** The day, or the last of the days folded. */
  day: string;
  /** How many empty days this tile stands for; 0: it is a day. */
  folded: number;
  /** Its month over it in place of its weekday: a month's first, a use after a fold. */
  month: boolean;
};

const empty = (d: TimeDay | undefined) => !d || (!d.times && !d.planned && !d.count);

/**
 * The row's tiles, `from` to `to`: more than three empty past days in a row are one tile. The day
 * opened is never folded away; a count's days never are, each has its bar.
 */
export function rowTiles(
  days: TimeDays,
  span: { from: string; to: string; today: string; open: string | null },
): RowTile[] {
  const out: RowTile[] = [];
  const counts = Object.values(days).some((d) => d.count);
  let run: string[] = [];
  const one = (day: string) => {
    const use = !empty(days[day]) && day !== span.today;
    const month = day.endsWith("-01") || (use && !!out.at(-1)?.folded);
    out.push({ day, folded: 0, month });
  };
  const flush = () => {
    if (run.length > FOLD)
      out.push({ day: run.at(-1)!, folded: run.length, month: false });
    else run.forEach(one);
    run = [];
  };
  for (let day = span.from; day <= span.to; day = addDays(day, 1)) {
    if (!counts && day < span.today && day !== span.open && empty(days[day]))
      run.push(day);
    else {
      flush();
      one(day);
    }
  }
  flush();
  return out;
}

/** A day and its state in words: «venerdì 18 dicembre, previsto». */
export function daySaid(day: string, d: TimeDay | undefined, today: string): string {
  const W = TIME_WORDS;
  const done = d?.said ?? (d?.times ? W.times(d.times) : "");
  return [
    F.day(day) + " " + monthSaid(day, today),
    day === today ? W.today : "",
    done,
    d?.planned ? WORDS.status.planned : "",
  ]
    .filter(Boolean)
    .join(", ");
}
