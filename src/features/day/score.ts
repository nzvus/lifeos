/**
 * features/day/score.ts — the scores of the day's boxes (E7), the parts in
 * the boards' words with their weights, for the skyline and the open parts:
 * - a meal (core/food `foodParts`; dossiers/meal-score.md): none without the
 *   day's targets (no references to judge against) or under 5 kcal;
 * - a weigh-in, a night's sleep and the day's water (engines body, sleep,
 *   hydration), from the day and the few rows `ScoreContext` brings.
 * A weigh-in's reliability here leaves out yesterday's carbs and salt
 * against the usual: reading 15 days of food for one clue is not worth it.
 */
import { criterionPart } from "@/i18n/judgements";
import { F, type AndamentoData, type BoxEntry } from "@lifeos/kit";
import { dayMinute, type DayItem, type FoodTargets } from "@/core/day";
import { lineEstimates } from "@/core/food/kinds";
import {
  readWeighIn,
  implausibleWeighIns,
  weighingParts,
  type Pace,
} from "@/core/engines/body";
import {
  dailyNeed,
  dueByNow,
  sweatL,
  waterParts,
  type Session,
  type Sex,
} from "@/core/engines/hydration";
import {
  SLEEP,
  WATER,
  WEIGHING,
  score,
  usualBand,
  type ScoringModel,
} from "@/core/engines/judgements";
import {
  NEED_H,
  sleepOn,
  sleepParts,
  type Piece,
  type SleepDay,
} from "@/core/engines/sleep";
import type { MicroTarget } from "@/core/engines/targets";
import { addDays, localParts, type DayClock, type IsoDate } from "@/core/engines/time";
import { foodParts, type MealWhen } from "@/core/food/score";
import type { WeightBook } from "@/core/account/weights";
import { dailyRefs, linesScore } from "@/features/food/lines-score";
import { lineTotals } from "@/core/food/totals";
import { weightProgress } from "@/core/goals";

/**
 * When a meal is eaten, for its «momento» (E7 FOOD v2): within 2 h after a
 * session done that day, within 2 h before bedtime (the evening's sleep
 * start, else 23:30), with the person's weight for the protein.
 */
export function mealWhen(
  meal: DayItem,
  items: readonly DayItem[],
  weightKg: number | null,
): MealWhen | null {
  if (meal.minute === null) return null;
  const at = meal.minute;
  const afterTraining = items.some(
    (i) =>
      i.kind.key === "session" &&
      i.status === "done" &&
      i.minute !== null &&
      at - (i.minute + (Number(i.values["durationMin"]) || 60)) >= -15 &&
      at - (i.minute + (Number(i.values["durationMin"]) || 60)) <= 120,
  );
  const bedAt =
    items.find((i) => i.kind.key === "sleep" && i.start && (i.minute ?? 0) >= 18 * 60)
      ?.minute ?? 23 * 60 + 30;
  const nearBed = at >= bedAt - 120 && at <= bedAt;
  return afterTraining || nearBed ? { afterTraining, nearBed, weightKg } : null;
}

export function mealScore(
  meal: DayItem,
  targets: FoodTargets | null,
  estimates: ReadonlyMap<string, Record<string, string>>,
  microTargets: readonly MicroTarget[] | null,
  /** How its block's meals fit the block (features/day/slots), null without one. */
  fit: number | null = null,
  /** When it is eaten (`mealWhen`), for «momento». */
  when: MealWhen | null = null,
  weights?: WeightBook,
  /** «Valore per euro»'s full value (`valueRefOf`, his Q-55 (a)); none: left out. */
  valueRef?: number,
): BoxEntry["score"] | undefined {
  if (meal.kind.key !== "meal") return undefined;
  return linesScore(
    meal.lines.map((l) => ({
      key: l.id,
      quantity: l.quantity,
      values: l.values,
      estimates: lineEstimates(l, estimates),
    })),
    typeof meal.values["servings"] === "string" ? meal.values["servings"] : null,
    targets,
    microTargets,
    fit,
    when,
    weights?.["food"],
    valueRef,
  );
}

/**
 * A food's score (Libreria; meal-score.md §8 «Open», decided 2026-10-24): E7's
 * model is «per 100 kcal», so a food is scored on the amount that brings 100
 * kcal — a fair portion for light and dense foods alike. None under 5 kcal
 * per 100 (water, coffee), and none for herbs and spices: eaten by the gram,
 * 100 kcal of basil (435 g) would score a portion nobody eats — the known
 * weakness of per-energy density scores (Drewnowski 2009).
 */
const UNSCORED_GROUPS = new Set(["herbs"]);
export function foodScore(
  per100: Record<string, string>,
  estimates: Record<string, string> | undefined,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
  group?: string,
  weights?: WeightBook,
  /** «Valore per euro»'s full value (his Q-55 (a)). */
  valueRef?: number,
): BoxEntry["score"] | undefined {
  const kcal = Number(per100["kcal"] ?? 0);
  if (!(kcal >= 5) || (group && UNSCORED_GROUPS.has(group))) return undefined;
  return linesScore(
    [{ quantity: String(10_000 / kcal), values: per100, estimates }],
    null,
    targets,
    microTargets,
    null,
    null,
    weights?.["food"],
    valueRef,
  );
}

/**
 * A cibo's density nutrients per euro, raw (his Q-55 (a)): what its 100 kcal bring of the day's
 * needs, per euro they cost — for the reference, the 80th percentile of his priced cibi.
 */
export function foodPerEuro(
  per100: Record<string, string>,
  estimates: Record<string, string> | undefined,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
): number | undefined {
  const kcal = Number(per100["kcal"] ?? 0);
  if (!(kcal >= 5) || targets === null) return undefined;
  return foodParts(
    [
      {
        quantity: String(10_000 / kcal),
        values: per100,
        ...(estimates ? { estimates } : {}),
      },
    ],
    null,
    dailyRefs(targets, microTargets),
  )?.detail.perEuro;
}

/**
 * «Valore per euro»'s full value (his Q-55 (a)): the 80th percentile of his priced cibi's
 * `foodPerEuro`, each with its estimates (a marca's own over its cibo's); none under 5 priced.
 * One reference for every place a voto is read — the Elenco, Oggi, a cibo's page (§325).
 */
export function valueRefOf(
  foods: readonly {
    foodId: string | null;
    productId: string | null;
    per100: Record<string, string>;
  }[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
): number | undefined {
  const xs = foods
    .filter((f) => f.per100["cents"] !== undefined)
    .flatMap((f) => {
      const own = f.productId ? estimates.get(f.productId) : undefined;
      const base = f.foodId ? estimates.get(f.foodId) : undefined;
      const est = own || base ? { ...base, ...own } : undefined;
      const x = foodPerEuro(f.per100, est, targets, microTargets);
      return x !== undefined && x > 0 ? [x] : [];
    })
    .sort((a, b) => a - b);
  return xs.length >= 5 ? xs[Math.floor(0.8 * (xs.length - 1))] : undefined;
}

/** What the weigh-in, sleep and water scores read beyond the day: null when not read. */
export type ScoreContext = {
  date: IsoDate;
  clock: DayClock;
  /** Weigh-ins of the 28 days up to the day, oldest first. */
  weighings: readonly { day: IsoDate; kg: number }[] | null;
  weightGoal: { value: number; since: IsoDate; by: IsoDate | null } | null;
  /** The sleep and nap pieces from the 8 days before to the day after (a night is rebuilt from them). */
  nights: readonly { day: IsoDate; start: Date; end: Date }[] | null;
  sex: Sex | null;
  /** The minute of the day now, when the day is today. */
  now: number | null;
  /** The person's weights for the scores (V-16), by model; missing: the defaults. */
  weights?: WeightBook;
};

const WEIGH_WORDS: Record<string, string> = {
  reliable: "pesata affidabile",
  pace: "ritmo vs obiettivo",
  consistency: "costanza delle pesate",
};
const SLEEP_WORDS: Record<string, string> = {
  duration: "durata vs bisogno",
  regularity: "regolarità",
  continuity: "notte senza risvegli",
  feel: "come ti senti",
};
const WATER_WORDS: Record<string, string> = {
  expected: "bevuta vs attesa a quest’ora",
  afterTraining: "dopo l’allenamento",
  spread: "distribuita nel giorno",
};
/** Each criterion's short name, for its tile (his §189–§192, F13): one or two words. */
const SHORT: Record<string, string> = {
  reliable: "affidabile",
  pace: "ritmo",
  consistency: "costanza",
  duration: "durata",
  regularity: "regolarità",
  continuity: "continuità",
  feel: "come stai",
  expected: "a quest’ora",
  afterTraining: "allenamento",
  spread: "distribuzione",
};

function boxScore(
  model: ScoringModel,
  parts: Readonly<Record<string, number | null>>,
  words: Record<string, string>,
  weights?: WeightBook,
  /** Per criterion, his usual range of its score (a history reference's bracket, MOD-43). */
  bands?: Readonly<Record<string, [number, number] | null>>,
): BoxEntry["score"] | undefined {
  const s = score(model, parts, weights?.[model.id]);
  if (s.value === null) return undefined;
  return {
    value: s.value,
    parts: s.parts.map((p) => {
      const band = bands?.[p.key];
      return {
        ...criterionPart(
          s.model,
          p,
          words[p.key] ?? p.key,
          SHORT[p.key] ?? words[p.key] ?? p.key,
        ),
        ...(band ? { refBand: band } : {}),
      };
    }),
    // a tile's name is short, the missing one's too (his §289: the tiles in one row)
    missing: s.missing.map((k) => (SHORT[k] ?? words[k] ?? k) + " (mancano i dati)"),
    how: "/oggi/andamento/come-valutiamo?modello=" + model.id,
  };
}

const num = (v: unknown) => (typeof v === "string" && v !== "" ? Number(v) : null);
const yes = (v: unknown) =>
  v === true || v === "true" ? true : v === false || v === "false" ? false : null;
const done = (i: DayItem) => i.status === "done";
const servingsOf = (i: DayItem) =>
  typeof i.values["servings"] === "string" ? i.values["servings"] : null;

const isSleep = (i: DayItem) =>
  (i.kind.key === "sleep" || i.kind.key === "nap") && done(i) && !!i.start && !!i.end;

/** Every sleep and nap piece the context and the day know of (sleep.md §5: by instants). */
function piecesOf(items: readonly DayItem[], ctx: ScoreContext | null): Piece[] {
  return [
    ...(ctx?.nights ?? []).map((n) => ({ start: n.start, end: n.end })),
    ...items.filter(isSleep).map((i) => ({ start: i.start!, end: i.end! })),
  ];
}

/** The day's sleep: the night (its pieces joined), the naps, all the minutes. */
export function sleepOfDay(items: readonly DayItem[], ctx: ScoreContext): SleepDay {
  return sleepOn(piecesOf(items, ctx), ctx.date, ctx.clock.timeZone);
}

/**
 * What the night's box says when the night came in pieces (sleep.md §6): the hours slept, bed and
 * wake, the time awake. Only on the piece that carries the night's score; null otherwise.
 */
export function nightWordsOf(
  i: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): { value: string; meta: string } | null {
  const n = sleepOfDay(items, ctx).night;
  if (!n || n.pieces < 2 || nightOf(items, ctx) !== i) return null;
  const at = (d: Date) => F.time(localParts(d, ctx.clock.timeZone).minute);
  return {
    value: F.hm(n.asleepMin),
    meta:
      "a letto " +
      at(n.bed) +
      " · sveglia " +
      at(n.wake) +
      " · sveglio " +
      F.hm(n.awakeMin) +
      " (" +
      F.plural(n.awakenings, "volta", "volte") +
      ")",
  };
}

/** A piece of this day's night, the last one logged here; null when the day has no night. */
export function nightOf(items: readonly DayItem[], ctx: ScoreContext): DayItem | null {
  const n = sleepOfDay(items, ctx).night;
  if (!n) return null;
  return (
    items
      .filter((i) => isSleep(i) && i.start! >= n.bed && i.end! <= n.wake)
      .sort((a, b) => b.end!.getTime() - a.end!.getTime())[0] ?? null
  );
}

export function weighScore(
  w: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): BoxEntry["score"] | undefined {
  const kg = num(w.values["weightKg"]);
  if (w.kind.key !== "weigh_in" || !done(w) || kg === null || !ctx.weighings) return;
  const at = w.minute;
  const before = (i: DayItem) => at !== null && i.minute !== null && i.minute < at;
  const series = ctx.weighings;
  const flags = implausibleWeighIns(series);
  const mine = series.findIndex((p) => p.day === ctx.date && p.kg === kg);
  const night = sleepOfDay(items, ctx).night;
  const { reliability } = readWeighIn({
    said: {
      fasted: yes(w.values["fasted"]),
      afterToilet: yes(w.values["afterToilet"]),
      afterTraining: yes(w.values["afterTraining"]),
    },
    hour: at !== null && at >= 0 && at < 1440 ? Math.floor(at / 60) : null,
    ateBeforeKcal: items
      .filter((i) => i.kind.key === "meal" && done(i) && before(i))
      .reduce((a, i) => a + Number(lineTotals(i.lines, servingsOf(i))["kcal"] ?? 0), 0),
    trainedBefore: items.some((i) => i.kind.key === "session" && done(i) && before(i)),
    yesterday: null,
    usual: null,
    sleptHours: night ? night.asleepMin / 60 : null,
    implausible: mine >= 0 && flags[mine] === true,
  });
  const progress = ctx.weightGoal
    ? weightProgress(series, ctx.weightGoal, ctx.date)
    : null;
  const pace: Pace | null = progress
    ? {
        nowKg: progress.now,
        actual: progress.pace,
        needed: progress.needed,
        target: progress.target,
      }
    : null;
  const p = weighingParts({ reliability, pace, series, today: ctx.date });
  return boxScore(
    WEIGHING,
    { reliable: p.reliable, pace: p.pace, consistency: p.consistency },
    WEIGH_WORDS,
    ctx.weights,
  );
}

/**
 * The day's night when `s` is its own piece (the last one logged, nightOf): the score and the
 * instrument sit there; a nap or another piece is described, not scored. Null otherwise.
 */
function ownNight(s: DayItem, items: readonly DayItem[], ctx: ScoreContext) {
  if (!isSleep(s)) return null;
  const pieces = piecesOf(items, ctx);
  const day = sleepOn(pieces, ctx.date, ctx.clock.timeZone);
  const n = day.night;
  if (!n || nightOf(items, ctx) !== s) return null;
  return { pieces, day, n };
}

export function sleepScore(
  s: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): BoxEntry["score"] | undefined {
  const own = ownNight(s, items, ctx);
  if (!own) return;
  const { pieces, day, n } = own;
  const minute = (at: Date, d: IsoDate) => dayMinute(at, d, ctx.clock);
  const before = Array.from({ length: 7 }, (_, i) => addDays(ctx.date, i - 7)).flatMap(
    (d) => {
      const b = sleepOn(pieces, d, ctx.clock.timeZone).night;
      return b ? [{ bed: minute(b.bed, d), wake: minute(b.wake, d) }] : [];
    },
  );
  const quality = items
    .filter((i) => isSleep(i) && i.start! >= n.bed && i.end! <= n.wake)
    .map((i) => num(i.values["quality"]))
    .filter((q): q is number => q !== null);
  const checkin = items.find(
    (i) => i.kind.key === "checkin" && done(i) && i.values["moment"] !== "evening",
  );
  const p = sleepParts({
    night: { bed: minute(n.bed, ctx.date), wake: minute(n.wake, ctx.date) },
    asleepMin: day.totalMin,
    awakeMin: n.pieces > 1 ? n.awakeMin : null,
    before,
    quality: quality.length ? quality.reduce((a, q) => a + q, 0) / quality.length : null,
    energy: checkin ? num(checkin.values["energy"]) : null,
  });
  // His usual regularity: the same part on each of the 7 nights before, each against its own week
  // (R-298 (3)); drawn as a bracket over the bar only from four nights up (PRD-22).
  const past = Array.from({ length: 7 }, (_, i) => addDays(ctx.date, i - 7)).map((d) => {
    const on = sleepOn(pieces, d, ctx.clock.timeZone);
    if (!on.night) return null;
    const prior = Array.from({ length: 7 }, (_, k) => addDays(d, k - 7)).flatMap((e) => {
      const b = sleepOn(pieces, e, ctx.clock.timeZone).night;
      return b ? [{ bed: minute(b.bed, e), wake: minute(b.wake, e) }] : [];
    });
    return sleepParts({
      night: { bed: minute(on.night.bed, d), wake: minute(on.night.wake, d) },
      before: prior,
      quality: null,
      energy: null,
    }).regularity;
  });
  const box = boxScore(
    SLEEP,
    {
      duration: p.duration,
      regularity: p.regularity,
      continuity: p.continuity,
      feel: p.feel,
    },
    SLEEP_WORDS,
    ctx.weights,
    { regularity: usualBand(past) },
  );
  // No sentence under the voto (his 25 Nov: «non voglio che mi dia info così stupide»; VIS-111):
  // the hours' tile already shows how far the night came to the need.
  return box;
}

const WAKE = 7 * 60;
const BED = 23 * 60 + 30;
/** A session's intensity when it says none: the developer's gym hours. */
const USUAL_INTENSITY: Session["intensity"] = "moderate";

/** The day's water as the boards' box: drunk of the need, the score, the reason for more. */
export function waterBox(items: readonly DayItem[], ctx: ScoreContext): BoxEntry {
  return waterOf(items, ctx).box;
}

/** The day's water: litres drunk, the day's need (null without the sex), and its box. */
export function waterOf(
  items: readonly DayItem[],
  ctx: ScoreContext,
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
    .filter((i) => i.kind.key === "water" && done(i) && i.minute !== null)
    .map((i) => ({ minute: i.minute!, litres: (num(i.values["ml"]) ?? 0) / 1000 }));
  const drunk = items
    .filter((i) => i.kind.key === "water" && done(i))
    .reduce((l, i) => l + (num(i.values["ml"]) ?? 0) / 1000, 0);
  const sessions = items
    .filter((i) => i.kind.key === "session" && done(i))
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
    title: "Acqua",
    value: F.num(drunk, "l"),
  };
  if (ctx.sex === null) return { drunk, need: null, box: base };
  const need = dailyNeed({
    sex: ctx.sex,
    sessions: sessions.map((x) => x.s),
    maxApparentC: null,
  });
  const night = sleepOfDay(items, ctx).night;
  const bedAt = items.find(
    (i) => i.kind.key === "sleep" && i.start && (i.minute ?? 0) >= 18 * 60,
  );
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
  const s = boxScore(WATER, parts, WATER_WORDS, ctx.weights);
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
              t: F.signed(extra, "l") + " per " + F.hm(minutes) + " di allenamento",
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

/** The week's initials, Monday first (the glasses' labels). */
const WEEK_INITIALS = ["L", "M", "M", "G", "V", "S", "D"];

/**
 * The day's water as its instrument (his §272–§275; target §8.4 (2), ATT-15, VIS-111): shut, the
 * value's tile filled to drunk ÷ need; open, the fill grown below as the week's glasses, each day
 * filled to its own need, and what is left today. The strip and the training pill go into it
 * (each fact once). Null without the need (no sex): the box stays as it was.
 */
export function waterGrown(
  week: readonly { day: IsoDate; items: readonly DayItem[] }[],
  ctx: ScoreContext,
): { gauge: NonNullable<BoxEntry["gauge"]>; at: AndamentoData } | null {
  const today = week.find((d) => d.day === ctx.date);
  const w = waterOf(today?.items ?? [], ctx);
  if (w.need === null) return null;
  const share = w.drunk / Math.max(w.need, 0.1);
  const left = Math.max(0, w.need - w.drunk);
  const monday = addDays(
    ctx.date,
    -((new Date(ctx.date + "T12:00:00Z").getUTCDay() + 6) % 7),
  );
  const days = WEEK_INITIALS.map((d, k) => {
    const day = addDays(monday, k);
    if (day > ctx.date) return { d, share: 0 };
    const x =
      day === ctx.date
        ? w
        : waterOf(week.find((y) => y.day === day)?.items ?? [], {
            ...ctx,
            date: day,
            now: null,
          });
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
    gauge: { share, label: "bevuti " + F.of(w.drunk, w.need, "l") },
    at: {
      fam: "fam-drink",
      // what is left, or how far past the need: never the litres the head already says
      name: left > 0 ? "Ne mancano" : "Oltre il bisogno",
      value: left > 0 ? F.num(left) : F.signed(w.drunk - w.need),
      unit: "l",
      say: extra
        ? F.signed(extra.litres, "l") + " per " + F.hm(extra.minutes) + " di allenamento"
        : "",
      levels: [
        {
          name: "la settimana",
          panels: [
            {
              p: "glasses",
              days,
              ...(usual !== null ? { usual, usualWord: "media" } : {}),
            },
          ],
        },
      ],
    },
  };
}

/**
 * A weigh-in as its instrument (his §272–§277; target §8.4 (3), ATT-28/29, VIS-111): shut, the
 * kg's tile filled to the way from the goal's start to its target, the trend's arrow good when it
 * goes towards it; open, the fill grown below as the 28 days' line (each point the mean of the
 * week before it), the goal a band, a week ahead a fan, under «Trend» and its pace. Null without
 * a goal or its start (the box stays as it was).
 */
export function weighGrown(
  w: DayItem,
  ctx: ScoreContext,
): { gauge: NonNullable<BoxEntry["gauge"]>; at: AndamentoData } | null {
  // a weigh-in is the voce that carries a weight (its misura, ATT-28): no type-key compare
  if (num(w.values["weightKg"]) === null || !done(w) || !ctx.weighings || !ctx.weightGoal)
    return null;
  const p = weightProgress(ctx.weighings, ctx.weightGoal, ctx.date);
  if (!p || p.done === null) return null;
  const series = ctx.weighings.filter(
    (x) => x.day > addDays(ctx.date, -28) && x.day <= ctx.date,
  );
  const smooth = series.map((x) => {
    const wk = series.filter((y) => y.day > addDays(x.day, -7) && y.day <= x.day);
    return wk.reduce((a, y) => a + y.kg, 0) / wk.length;
  });
  const towards =
    p.pace !== null && Math.abs(p.pace) >= 0.05
      ? Math.sign(p.pace) === Math.sign(p.target - p.now)
      : null;
  const ahead = p.now + (p.pace ?? 0);
  const all = [...smooth, p.target, ahead];
  return {
    gauge: {
      share: p.done,
      label:
        "verso " + F.num(p.target, "kg") + ": " + F.num(Math.round(p.done * 100), "%"),
      ...(p.pace !== null && Math.abs(p.pace) >= 0.05
        ? { trend: p.pace < 0 ? ("down" as const) : ("up" as const) }
        : {}),
      ...(towards !== null
        ? { trendTone: towards ? ("good" as const) : ("warn" as const) }
        : {}),
    },
    at: {
      fam: "fam-body",
      name: "Trend",
      value: F.num(p.now),
      unit: "kg",
      // the unit once: «vai a +0,13 · ne servono −0,61 kg/sett.»
      say: [
        p.pace !== null ? "vai a " + F.signed(p.pace) : null,
        p.needed !== null ? "ne servono " + F.signed(p.needed) : null,
      ]
        .filter(Boolean)
        .join(" · ")
        .concat(p.pace !== null || p.needed !== null ? " kg/sett." : ""),
      ...(p.onTrack === false ? { tone: "warn" as const } : {}),
      levels: [
        {
          name: "28 giorni",
          panels:
            smooth.length > 1
              ? [
                  {
                    p: "ground",
                    smooth,
                    lo: Math.min(...all) - 0.4,
                    hi: Math.max(...all) + 0.4,
                    goal: p.target,
                    goalLabel: F.num(p.target, "kg"),
                    ...(p.pace !== null
                      ? {
                          fan: {
                            steps: Math.max(1, Math.round(smooth.length / 4)),
                            to: ahead,
                            spread: 0.4,
                          },
                        }
                      : {}),
                  },
                ]
              : [],
        },
      ],
    },
  };
}

/**
 * A night as its instrument (his §272–§279; target §8.4 (4), ATT-31…33, VIS-111): shut, the hours'
 * tile filled to the need's low edge (7 h); open, the fill grown below as the threads of this
 * night and the 7 before it, bed to wake, the usual times a band. The window is 18 hours, moved
 * to hold every night shown. Null on any piece but the night's own (a nap stays a plain box).
 */
export function sleepGrown(
  s: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): { gauge: NonNullable<BoxEntry["gauge"]>; at: AndamentoData } | null {
  const own = ownNight(s, items, ctx);
  if (!own) return null;
  const { pieces, day, n } = own;
  // hours since 18:00 of the evening before the day
  const h = (at: Date, d: IsoDate) => (dayMinute(at, d, ctx.clock) + 360) / 60;
  const before = Array.from({ length: 7 }, (_, k) => addDays(ctx.date, k - 7)).flatMap(
    (d) => {
      const b = sleepOn(pieces, d, ctx.clock.timeZone).night;
      return b ? [{ bed: h(b.bed, d), wake: h(b.wake, d) }] : [];
    },
  );
  const nights = [...before, { bed: h(n.bed, ctx.date), wake: h(n.wake, ctx.date) }];
  const mean = (xs: number[]) => xs.reduce((a, x) => a + x, 0) / xs.length;
  const usual =
    before.length >= 3
      ? { bed: mean(before.map((x) => x.bed)), wake: mean(before.map((x) => x.wake)) }
      : null;
  // an 18-hour window that holds every night: from an hour before the earliest bed
  const from = Math.max(
    Math.min(Math.floor(Math.min(...nights.map((x) => x.bed))) - 1, 0),
    Math.ceil(Math.max(...nights.map((x) => x.wake))) - 18,
  );
  const clock = (hrs: number) =>
    F.time(Math.round((((hrs * 60 + 1080) % 1440) + 1440) % 1440));
  const at = (d: Date) => F.time(localParts(d, ctx.clock.timeZone).minute);
  const awake = n.pieces > 1 ? F.hm(n.awakeMin) + " sveglio" : null;
  return {
    gauge: {
      share: day.totalMin / (NEED_H.low * 60),
      label: "dormito " + F.hm(day.totalMin) + " di " + F.num(NEED_H.low, "h"),
      ...(day.totalMin < (NEED_H.low - 1) * 60 ? { tone: "warn" as const } : {}),
    },
    at: {
      fam: "fam-sleep",
      name: "Notte",
      value: at(n.bed) + "–" + at(n.wake),
      say: [
        usual ? "di solito " + clock(usual.bed) + "–" + clock(usual.wake) : null,
        awake,
      ]
        .filter(Boolean)
        .join(" · "),
      levels: [
        {
          name: "8 notti",
          panels: [
            {
              p: "threads",
              nights: nights.map((x) => ({ bed: x.bed - from, wake: x.wake - from })),
              usual: {
                bed: (usual ?? nights.at(-1)!).bed - from,
                wake: (usual ?? nights.at(-1)!).wake - from,
                spread: usual ? 0.5 : 0,
              },
              axis: [0, 3, 6, 9, 12, 15, 18].map((k) => clock(from + k).slice(0, 2)),
            },
          ],
        },
      ],
    },
  };
}
