/**
 * day/water.ts — the day's water as its box (litres drunk of the need, the fill, the voto) and as
 * its instrument (the week's glasses), with the day's sleep it reads for the waking hours. Moved
 * here from the web shell's `features/day/score.ts` (Q-589 (a), DT-66) so the device can compute
 * the box beside its store; the web shell imports it from here: nothing computed twice. The
 * words and the score's tiles are the caller's (`WaterSay`): UI strings stay in the shell (PAT-81).
 */
import { isState } from "@lifeos/core/kinds/traits";
import type { BoxEntry, ProgressData } from "@lifeos/kit";
import { F } from "@lifeos/kit";
import { dayMinute, type DayItem } from "@lifeos/core/day";
import {
  dailyNeed,
  dueByNow,
  sweatL,
  waterParts,
  type Session,
  type Sex,
} from "@lifeos/core/engines/hydration";
import { sleepOn, type Piece, type SleepDay } from "@lifeos/core/engines/sleep";
import { addDays, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import type { WeightBook } from "@lifeos/core/account/weights";
import { partOf } from "@lifeos/core/kinds/signals";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
export const sessionPart = partOf("sessions_done");
const nightPart = partOf("night_sleep");
const waterPart = partOf("water_day");

/** What the water and sleep read beyond the day (the shell's `ScoreContext` adds the weigh-ins). */
export type WaterContext = {
  date: IsoDate;
  clock: DayClock;
  /** The sleep and nap pieces from the 8 days before to the day after (a night is rebuilt from them). */
  nights: readonly { day: IsoDate; start: Date; end: Date }[] | null;
  sex: Sex | null;
  /** The minute of the day now, when the day is today. */
  now: number | null;
  /** The person's weights for the scores (V-16), by model; missing: the defaults. */
  weights?: WeightBook;
};

/** The words of the water's box, and its score's tiles, from the caller's catalogue (PAT-81). */
export type WaterSay = {
  title: string;
  /** The litres added for training and its minutes, as one line. */
  trained: (litres: number, minutes: number) => string;
  /** Before the gauge's «drunk of need». */
  drunk: string;
  left: string;
  past: string;
  week: string;
  usual: string;
  /** The week's initials, Monday first (the glasses' labels). */
  initials: readonly string[];
  /** The water's parts as the box's score (the model's words and his weights). */
  score: (
    parts: Readonly<Record<string, number | null>>,
    weights?: WeightBook,
  ) => BoxEntry["score"] | undefined;
};

export const num = (v: unknown) => (typeof v === "string" && v !== "" ? Number(v) : null);
export const done = (i: DayItem) => i.status === "done";

export const isSleep = (i: DayItem) => isState(i.kind) && done(i) && !!i.start && !!i.end;

/** Every sleep and nap piece the context and the day know of (sleep.md §5: by instants). */
export function piecesOf(items: readonly DayItem[], ctx: WaterContext | null): Piece[] {
  return [
    ...(ctx?.nights ?? []).map((n) => ({ start: n.start, end: n.end })),
    ...items.filter(isSleep).map((i) => ({ start: i.start!, end: i.end! })),
  ];
}

/** The day's sleep: the night (its pieces joined), the naps, all the minutes. */
export function sleepOfDay(items: readonly DayItem[], ctx: WaterContext): SleepDay {
  return sleepOn(piecesOf(items, ctx), ctx.date, ctx.clock.timeZone);
}

const WAKE = 7 * 60;
const BED = 23 * 60 + 30;
/** A session's intensity when it says none: the developer's gym hours. */
const USUAL_INTENSITY: Session["intensity"] = "moderate";

/** The day's water: litres drunk, the day's need (null without the sex), and its box. */
export function waterOf(
  items: readonly DayItem[],
  ctx: WaterContext,
  say: WaterSay,
): {
  drunk: number;
  need: number | null;
  box: BoxEntry;
  /** Litres added for training today, and its minutes (0 without). */
  extra?: { litres: number; minutes: number };
  /** Litres due by now: the need over the waking hours gone (the «previsto», §290). */
  due?: number;
} {
  const drinks = items
    .filter((i) => waterPart(i) && done(i) && i.minute !== null)
    .map((i) => ({ minute: i.minute!, litres: (num(i.values["ml"]) ?? 0) / 1000 }));
  const drunk = items
    .filter((i) => waterPart(i) && done(i))
    .reduce((l, i) => l + (num(i.values["ml"]) ?? 0) / 1000, 0);
  const sessions = items
    .filter((i) => sessionPart(i) && done(i))
    .map((i) => {
      const span =
        i.start && i.end ? (i.end.getTime() - i.start.getTime()) / 60_000 : null;
      const minutes = num(i.values["durationMin"]) ?? span ?? 0;
      const intensity = i.values["intensity"];
      return {
        item: i,
        s: {
          minutes,
          intensity:
            intensity === "low" || intensity === "high" ? intensity : USUAL_INTENSITY,
          apparentC: null,
        } as Session,
      };
    })
    .filter((x) => x.s.minutes > 0);
  const base: BoxEntry = {
    fam: "drink",
    sub: "water",
    of: { kind: "water" },
    title: say.title,
    value: F.num(drunk, "l"),
  };
  if (ctx.sex === null) return { drunk, need: null, box: base };
  const need = dailyNeed({
    sex: ctx.sex,
    sessions: sessions.map((x) => x.s),
    maxApparentC: null,
  });
  const night = sleepOfDay(items, ctx).night;
  const bedAt = items.find((i) => nightPart(i));
  const wake = night ? dayMinute(night.wake, ctx.date, ctx.clock) : WAKE;
  const bed = bedAt?.start ? dayMinute(bedAt.start, ctx.date, ctx.clock) : BED;
  const last = sessions.filter((x) => x.item.end).at(-1);
  const parts = waterParts({
    drinks,
    needL: need.drinks,
    wake,
    bed,
    now: ctx.now ?? bed,
    session: last
      ? {
          endMinute: dayMinute(last.item.end!, ctx.date, ctx.clock),
          sweatL: sweatL(last.s),
        }
      : undefined,
  });
  const trained = need.reasons.filter((r) => r.type === "training");
  const extra = trained.reduce((l, r) => l + r.litres, 0);
  const minutes = trained.reduce(
    (m, r) => m + (r.type === "training" ? r.minutes : 0),
    0,
  );
  const s = say.score(parts, ctx.weights);
  const box: BoxEntry = {
    ...base,
    value: F.of(drunk, need.drinks, "l"),
    strip: [
      {
        w: Math.min(100, Math.round((drunk / Math.max(need.drinks, 0.1)) * 100)),
        c: "var(--macro-fat)",
      },
    ],
    ...(extra > 0
      ? {
          pills: [
            {
              t: say.trained(extra, minutes),
              of: { fam: "train" },
            },
          ],
        }
      : {}),
    ...(s ? { score: s } : {}),
  };
  const due = dueByNow({ needL: need.drinks, wake, bed, now: ctx.now ?? bed });
  return { drunk, need: need.drinks, box, extra: { litres: extra, minutes }, due };
}

/**
 * The day's water as its instrument (his §272–§275; target §8.4 (2), ATT-15, VIS-111): shut, the
 * value's tile filled to drunk ÷ need; open, the fill grown below as the week's glasses, each day
 * filled to its own need, and what is left today. The strip and the training pill go into it
 * (each fact once). Null without the need (no sex): the box stays as it was.
 */
export function waterGrown(
  week: readonly { day: IsoDate; items: readonly DayItem[] }[],
  ctx: WaterContext,
  say: WaterSay,
): { gauge: NonNullable<BoxEntry["gauge"]>; at: ProgressData } | null {
  const today = week.find((d) => d.day === ctx.date);
  const w = waterOf(today?.items ?? [], ctx, say);
  if (w.need === null) return null;
  const share = w.drunk / Math.max(w.need, 0.1);
  const left = Math.max(0, w.need - w.drunk);
  const monday = addDays(
    ctx.date,
    -((new Date(ctx.date + "T12:00:00Z").getUTCDay() + 6) % 7),
  );
  const days = say.initials.map((d, k) => {
    const day = addDays(monday, k);
    if (day > ctx.date) return { d, share: 0 };
    const x =
      day === ctx.date
        ? w
        : waterOf(
            week.find((y) => y.day === day)?.items ?? [],
            { ...ctx, date: day, now: null },
            say,
          );
    return {
      d,
      share: x.need ? x.drunk / x.need : 0,
      ...(day === ctx.date ? { today: true } : {}),
      // today, what is due by now (dashed): the «previsto» beside the «fatto» (his §290)
      ...(day === ctx.date && x.need && x.due !== undefined && x.due < x.need
        ? { plan: x.due / x.need }
        : {}),
    };
  });
  // the usual: the mean of the week's days before today that hold a drink (a faint line)
  const before = days.filter((x, k) => addDays(monday, k) < ctx.date && x.share > 0);
  const usual = before.length
    ? before.reduce((a, x) => a + x.share, 0) / before.length
    : null;
  const extra = w.extra && w.extra.litres > 0 ? w.extra : null;
  return {
    gauge: { share, label: say.drunk + F.of(w.drunk, w.need, "l") },
    at: {
      fam: "fam-drink",
      // what is left, or how far past the need: never the litres the head already says
      name: left > 0 ? say.left : say.past,
      value: left > 0 ? F.num(left) : F.signed(w.drunk - w.need),
      unit: "l",
      say: extra ? say.trained(extra.litres, extra.minutes) : "",
      levels: [
        {
          name: say.week,
          panels: [
            {
              p: "glasses",
              days,
              ...(usual !== null ? { usual, usualWord: say.usual } : {}),
            },
          ],
        },
      ],
    },
  };
}
