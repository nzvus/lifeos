/**
 * day/water.ts — the day's water as its box (litres drunk of the need, the fill, the voto) and as
 * its instrument (the week's glasses), with the day's sleep it reads for the waking hours. Moved
 * here from the web shell's `features/day/score.ts` (Q-589 (a), DT-66) so the device can compute
 * the box beside its store; the web shell imports it from here: nothing computed twice. The
 * words are the caller's (`WaterSay`): UI strings stay in the shell (PAT-81); they are data, so
 * the page hands them to the device's worker as they are (slice 8), and the worker draws the box
 * (`waterView`) with the same words as the server's page.
 */
import { sleepRows, withoutKept, type SleepRows } from "@lifeos/core/band/items";
import { WATER } from "@lifeos/core/engines/judgements";
import { isState } from "@lifeos/core/kinds/traits";
import type { BoxEntry, ProgressData } from "@lifeos/kit";
import { F } from "@lifeos/kit";
import { dayMinute, type DayItem } from "@lifeos/core/day";
import {
  awakeBy,
  dailyNeed,
  dueByNow,
  foodCount,
  waterParts,
  type Session,
  type Sex,
} from "@lifeos/core/engines/hydration";
import { sleepOn, type SleepDay } from "@lifeos/core/engines/sleep";
import { addDays, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import type { WeightBook } from "@lifeos/core/account/weights";
import { foodWater } from "@lifeos/core/food/water";
import { entriesOf, partOf } from "@lifeos/core/kinds/signals";
import type { KindRegistry } from "@lifeos/core/kinds";
import { scoreBox, type ScoreWords } from "./score-box";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
export const sessionPart = partOf("sessions_done");
const nightPart = partOf("night_sleep");
export const waterPart = partOf("water_day");
export const eatenPart = partOf("kcal_eaten");

/**
 * The types the box draws (Q-613 (a)): its four signals' entries and every state of his
 * registry (`isSleep`'s pieces). The device's worker reads only these (`device/asks.ts`).
 */
export const waterTypes = (registry: KindRegistry): readonly string[] => [
  ...new Set([
    ...["water_day", "kcal_eaten", "sessions_done", "night_sleep"].flatMap((s) =>
      entriesOf(s),
    ),
    ...registry.all.filter((k) => isState(k)).map((k) => k.key),
  ]),
];

/** What the water and sleep read beyond the day (the shell's `ScoreContext` adds the weigh-ins). */
export type WaterContext = {
  date: IsoDate;
  clock: DayClock;
  /** The sleep and nap pieces from the 8 days before to the day after (a night is rebuilt from them). */
  nights: readonly { day: IsoDate; start: Date; end: Date; band?: string }[] | null;
  sex: Sex | null;
  /** The values of the foods on the days read, by food and marca (`readFoodWater`, or the page's
   * `readFoodEstimates`): the water in what was eaten. */
  foods: ReadonlyMap<string, Record<string, string>>;
  /** The minute of the day now, when the day is today. */
  now: number | null;
  /** The person's weights for the scores (V-16), by model; missing: the defaults. */
  weights?: WeightBook;
};

/** The words of the water's box and of its score, from the caller's catalogue (PAT-81): data. */
export type WaterSay = {
  title: string;
  /** The litres added for training and its minutes, as one line: «+1 L» `per` «58 min» `of`. */
  trained: { per: string; of: string };
  /** Before the gauge's «drunk and eaten of need». */
  had: string;
  /** Before the litres drunk; before the food's, and before them when guessed. */
  drunk: string;
  food: string;
  guessed: string;
  /** Before the litres planned. */
  ahead: string;
  /** Between the food's litres that count and those it holds, when it holds more (`foodCount`). */
  counted: string;
  /** Before the litres added for training, among what the need is made of. */
  sweat: string;
  /** After how many foods have no value: one, more. */
  missing: { one: string; many: string };
  left: string;
  past: string;
  week: string;
  /** What a tap on the glasses says (PAT-115): the day's, the dashed line's, the usual's names. */
  glass: { name: string; plan: string; usual: string };
  /** The week's initials, Monday first (the glasses' labels). */
  initials: readonly string[];
  /** The water model's words, for the box's score (`scoreBox`). */
  score: ScoreWords;
};

const trainedLine = (say: WaterSay, litres: number, minutes: number) =>
  F.signed(litres, "l") + say.trained.per + F.hm(minutes) + say.trained.of;

export const num = (v: unknown) => (typeof v === "string" && v !== "" ? Number(v) : null);
/** A litre as it is written. */
const tenth = (l: number) => Math.round(l * 10) / 10;
export const done = (i: DayItem) => i.status === "done";
/** Still to come, as the eaten's (`core/food/day.ts`): a plan left out of the day is none. */
export const planned = (i: DayItem) =>
  i.status === "planned" && i.values["leftOut"] !== true;

export const isSleep = (i: DayItem) => isState(i.kind) && done(i) && !!i.start && !!i.end;

/**
 * Every sleep and nap piece the context and the day know of (sleep.md §5: by instants), a night
 * both typed and the band's one of the two (Q-657 (a)); which of the day's voci are read, which
 * are kept beside them, and which of those tell another night (`differ`: whoever draws the night
 * may say so).
 */
export const sleepRowsOf = (
  items: readonly DayItem[],
  ctx: WaterContext | null,
): SleepRows<DayItem> => sleepRows(items, ctx?.nights ?? []);

/** The day's sleep: the night (its pieces joined), the naps, all the minutes. */
export function sleepOfDay(items: readonly DayItem[], ctx: WaterContext): SleepDay {
  return sleepOn(sleepRowsOf(items, ctx).pieces, ctx.date, ctx.clock.timeZone);
}

const WAKE = 7 * 60;
const BED = 23 * 60 + 30;
/** A session's intensity when it says none: weights in a gym. */
const USUAL_INTENSITY: Session["intensity"] = "lifting";

/** The day's sessions that sweat, as the need reads them. */
export function sessionsOf(
  items: readonly DayItem[],
  which: (i: DayItem) => boolean,
): Session[] {
  return items
    .filter((i) => sessionPart(i) && which(i))
    .map((i): Session => {
      const span =
        i.start && i.end ? (i.end.getTime() - i.start.getTime()) / 60_000 : null;
      const intensity = i.values["intensity"];
      return {
        minutes: num(i.values["durationMin"]) ?? span ?? 0,
        intensity:
          intensity === "low" || intensity === "moderate" || intensity === "high"
            ? intensity
            : USUAL_INTENSITY,
        apparentC: null,
      };
    })
    .filter((s) => s.minutes > 0);
}

/** The need at the day's end: a session still to do is in it while the day goes on. */
export const needAtEnd = (
  items: readonly DayItem[],
  ctx: { sex: Sex; now: number | null },
) =>
  dailyNeed({
    sex: ctx.sex,
    sessions: sessionsOf(items, (i) => done(i) || (ctx.now !== null && planned(i))),
    maxApparentC: null,
  });

/** The day's waking hours, logged or usual, and the minute its water is read at. */
export function wakingHours(items: readonly DayItem[], ctx: WaterContext) {
  const night = sleepOfDay(items, ctx).night;
  const bedAt = withoutKept(items).find((i) => nightPart(i));
  const wake = night ? dayMinute(night.wake, ctx.date, ctx.clock) : WAKE;
  const bed = bedAt?.start ? dayMinute(bedAt.start, ctx.date, ctx.clock) : BED;
  return { wake, bed, now: ctx.now ?? bed };
}

/** The day's water: litres drunk and eaten, the day's need (null without the sex), its box. */
export function waterOf(
  items: readonly DayItem[],
  ctx: WaterContext,
  say: WaterSay,
): {
  drunk: number;
  /** Litres that count against the need: drunk, and the food's (`foodCount`). */
  had: number;
  /** The need at the day's end (`needAtEnd`), as the row under the hours has it. */
  need: number | null;
  /** What is planned over what was had, litres: food's that counts, to drink (as the row's). */
  plan?: { food: number; drink: number };
  box: BoxEntry;
  /** The water in the food: its litres, those counted, whether guessed, the foods with no value. */
  food?: ReturnType<typeof foodCount> & { missing: readonly string[] };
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
  const base: BoxEntry = {
    fam: "drink",
    sub: "water",
    of: { kind: "water" },
    title: say.title,
    value: F.num(drunk, "l"),
  };
  if (ctx.sex === null) return { drunk, had: drunk, need: null, box: base };
  const sex = ctx.sex;
  // the voto and what is due by now: the sessions done alone
  const byNow = dailyNeed({
    sex,
    sessions: sessionsOf(items, done),
    maxApparentC: null,
  }).total;
  const need = needAtEnd(items, { sex, now: ctx.now });
  const hours = wakingHours(items, ctx);
  // the food's water of the whole day for the box, up to now for the voto: as the drinks
  const eaten = items.filter((i) => eatenPart(i) && done(i));
  const waterIn = (rows: readonly DayItem[]) => {
    const f = foodWater(rows, ctx.foods);
    const count = foodCount({ sex, eatenL: f.litres, awake: awakeBy(hours) });
    return { ...count, missing: f.missing };
  };
  const food = waterIn(eaten);
  const parts = waterParts({
    drinks,
    foodL: waterIn(eaten.filter((i) => (i.minute ?? 0) <= hours.now)).counted,
    needL: byNow,
    ...hours,
  });
  const had = drunk + food.counted;
  const toCome = items.filter((i) => planned(i) && i.minute !== null);
  const plan = {
    food:
      waterIn([
        ...eaten,
        ...toCome.filter(eatenPart).map((i) => ({ ...i, status: "done" as const })),
      ]).counted - food.counted,
    drink: toCome
      .filter(waterPart)
      .reduce((l, i) => l + (num(i.values["ml"]) ?? 0) / 1000, 0),
  };
  const trained = need.reasons.filter((r) => r.type === "training");
  const extra = trained.reduce((l, r) => l + r.litres, 0);
  const minutes = trained.reduce(
    (m, r) => m + (r.type === "training" ? r.minutes : 0),
    0,
  );
  // its «?» explains this day, not the latest one
  const words = { ...say.score, how: say.score.how + "&giorno=" + ctx.date };
  const s = scoreBox(WATER, parts, words, ctx.weights);
  const box: BoxEntry = {
    ...base,
    value: F.of(had, need.total, "l"),
    strip: [
      {
        w: Math.min(100, Math.round((had / need.total) * 100)),
        c: "var(--macro-fat)",
      },
    ],
    ...(extra > 0
      ? {
          pills: [
            {
              t: trainedLine(say, extra, minutes),
              of: { fam: "train" },
            },
          ],
        }
      : {}),
    ...(s ? { score: s } : {}),
  };
  return {
    drunk,
    had,
    need: need.total,
    plan,
    box,
    food,
    extra: { litres: extra, minutes },
    due: dueByNow({ needL: byNow, ...hours }),
  };
}

/**
 * What the litres are made of as two numbers, drunk and from the food (the user, 25 Dec: no
 * written line); together they are the head's. «≥» while a food has no value, «≈» when guessed.
 */
function marksOf(w: ReturnType<typeof waterOf>): NonNullable<ProgressData["marks"]> {
  const { counted, guessed, missing } = w.food!;
  const sign = missing.length > 0 ? "≥\u00a0" : guessed ? "≈\u00a0" : "";
  const ahead = w.plan!.food + w.plan!.drink;
  return [
    {
      glyph: { fam: "drink", sub: "water" },
      fam: "k-chead-val k-wetof fam-drink",
      value: F.num(w.drunk),
    },
    {
      glyph: { fam: "food" },
      fam: "k-chead-val k-wetof fam-food",
      value: sign + F.num(counted),
    },
    ...(tenth(ahead) > 0
      ? [
          {
            glyph: { fam: "drink", sub: "water" },
            fam: "k-chead-val k-wetof fam-drink planned",
            value: F.num(ahead),
          },
        ]
      : []),
  ];
}

/** The same in words, for «?» and a screen reader: more than counts and the unknown said too. */
export function madeOf(w: ReturnType<typeof waterOf>, say: WaterSay): string[] {
  if (!w.food) return [];
  const { litres, counted, guessed, missing } = w.food;
  const n = missing.length;
  return [
    say.drunk + F.num(w.drunk, "l"),
    (guessed ? say.guessed : say.food) +
      (F.num(litres) === F.num(counted) ? "" : F.num(counted) + say.counted) +
      F.num(litres, "l"),
    ...(w.plan && tenth(w.plan.food + w.plan.drink) > 0
      ? [say.ahead + F.num(w.plan.food + w.plan.drink, "l")]
      : []),
    ...(n > 0 ? [n + (n === 1 ? say.missing.one : say.missing.many)] : []),
  ];
}

/** Whether a day holds a drink or a food: a past one with neither is an empty glass, no guess. */
const logged = (w: ReturnType<typeof waterOf>) =>
  w.drunk > 0 || (!!w.food && (!w.food.guessed || w.food.missing.length > 0));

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
  const share = w.had / w.need;
  // by the two numbers the head writes: 3,3 less 0,8 is 2,5, never the 2,6 of what they round
  const left = Math.max(0, tenth(w.need) - tenth(w.had));
  const need = w.need;
  const parts = (
    [
      ["fam-food", w.food!.counted],
      ["fam-drink", w.drunk],
      ["fam-food plan", w.plan!.food],
      ["fam-drink plan", w.plan!.drink],
    ] as const
  ).flatMap(([fam, l]) => (l > 0 ? [{ fam, share: l / need }] : []));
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
      share: x.need && (day === ctx.date || logged(x)) ? x.had / x.need : 0,
      ...(day === ctx.date ? { today: true } : {}),
      // today, what is due by now (dashed): the «previsto» beside the «fatto» (his §290)
      ...(day === ctx.date && x.need && x.due !== undefined && x.due < x.need
        ? { plan: x.due / x.need }
        : {}),
      ...(day === ctx.date && x.need && x.plan && x.plan.food + x.plan.drink > 0
        ? { ahead: (x.plan.food + x.plan.drink) / x.need }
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
    gauge: { share, parts, counts: true, label: say.had + F.of(w.had, w.need, "l") },
    at: {
      fam: "fam-drink",
      // what is left, or how far past the need: never the litres the head already says
      name: left > 0 ? say.left : say.past,
      value: left > 0 ? F.num(left) : F.signed(w.had - w.need),
      unit: "l",
      ...(w.food ? { marks: marksOf(w) } : {}),
      say: [
        ...madeOf(w, say),
        ...(extra ? [say.sweat + F.signed(extra.litres, "l")] : []),
      ].join(" · "),
      levels: [
        {
          name: say.week,
          panels: [
            {
              p: "glasses",
              days,
              ...(usual !== null ? { usual } : {}),
              says: say.glass,
            },
          ],
        },
      ],
    },
  };
}

/**
 * The water box as Oggi draws it (FD-72, FD-73; his §272–§276): its entry — open, the gauge in
 * place of the strip and the training pill (each fact once) —, the week's glasses, the minute it
 * sits at (the last drink, else now, else noon), each drink, and the litres the dock reads. One
 * function for the server's page and the device's worker (slice 8, Q-588 (a)): `week` is the
 * week's days up to the day, as `readWaterWeek` reads them.
 */
export function waterView(
  week: readonly {
    day: IsoDate;
    timed: readonly DayItem[];
    untimed: readonly DayItem[];
  }[],
  ctx: WaterContext,
  say: WaterSay,
) {
  const of = (d: (typeof week)[number]) => [...d.timed, ...d.untimed];
  const today = week.find((d) => d.day === ctx.date);
  const items = today ? of(today) : [];
  const at = waterGrown(
    week.map((d) => ({ day: d.day, items: of(d) })),
    ctx,
    say,
  );
  const now = waterOf(items, ctx, say);
  const drinks = items.filter((i) => waterPart(i) && done(i));
  const last = Math.max(-1, ...drinks.map((i) => i.minute ?? -1));
  return {
    drunk: now.drunk,
    had: now.had,
    need: now.need,
    entry: at
      ? (({ strip: _s, pills: _p, ...e }) => ({ ...e, gauge: at.gauge }))(now.box)
      : now.box,
    grown: at?.at ?? null,
    minute: last >= 0 ? last : (ctx.now ?? 12 * 60),
    drinks: drinks.map((i) => ({
      id: i.id,
      time: i.minute !== null ? F.time(i.minute) : "—",
      ml: Math.round(Number(i.values["ml"] ?? 0)),
    })),
  };
}

/** What `waterView` answers: the box's data the page draws. */
export type WaterView = ReturnType<typeof waterView>;
