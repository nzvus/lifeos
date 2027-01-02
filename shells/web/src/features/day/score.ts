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
import { hasField } from "@lifeos/core/kinds/traits";
import { criterionNote } from "@/i18n/judgements";
import { F, type ProgressData, type BoxEntry } from "@lifeos/kit";
import { weightTrend } from "./weight-trend";
import { dayMinute, type DayItem, type FoodTargets } from "@lifeos/core/day";
import { lineEstimates } from "@lifeos/core/food/kinds";
import {
  readWeighIn,
  implausibleWeighIns,
  weighingParts,
  type Pace,
} from "@lifeos/core/engines/body";
import {
  SLEEP,
  WATER,
  WEIGHING,
  usualBand,
  type ScoringModel,
} from "@lifeos/core/engines/judgements";
import { NEED_H, sleepOn, sleepParts } from "@lifeos/core/engines/sleep";
import type { MicroTarget } from "@lifeos/core/engines/targets";
import { addDays, localParts, type IsoDate } from "@lifeos/core/engines/time";
import type { WeightBook } from "@lifeos/core/account/weights";
import { linesScore, linesUnscored } from "@/features/food/lines-score";
import type { Moment } from "@lifeos/core/food/moment";
import { lineTotals } from "@lifeos/core/food/totals";
import { weightProgress } from "@lifeos/core/goals";
import { partOf } from "@lifeos/core/kinds/signals";
import {
  done,
  madeOf,
  num,
  sleepRowsOf,
  sessionPart,
  sleepOfDay,
  waterGrown as waterGrownWith,
  waterOf as waterOfWith,
  waterView as waterViewWith,
  type WaterContext,
  type WaterSay,
} from "@lifeos/app/day/water";
import { scoreBox, type ScoreWords } from "@lifeos/app/day/score-box";
import { mean } from "@lifeos/core/engines/stats";
import { storedServings } from "@lifeos/core/entries/stored";

// the water's compute and the day's sleep moved to packages/app (Q-589 (a)); read here as before
export { sleepOfDay };

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const mealPart = partOf("kcal_eaten", "meals");

/** What a pasto's voto is judged from; undefined when the voce is no pasto. */
function mealArgs(
  meal: DayItem,
  targets: FoodTargets | null,
  estimates: ReadonlyMap<string, Record<string, string>>,
  microTargets: readonly MicroTarget[] | null,
  /** «Porzione» in its day (`mealPortion`, FD-55), 0–1; null leaves it out. */
  portion: number | null = null,
  weights?: WeightBook,
  /** «Valore per euro»'s full value (`valueRefOf`, his Q-55 (a)); none: left out. */
  valueRef?: number,
  /** Its moment in its day (`momentOf`, FD-51); null: judged alone. */
  moment: Moment | null = null,
): Parameters<typeof linesScore> | undefined {
  if (!hasField(meal.kind, "role")) return undefined;
  return [
    meal.lines.map((l) => ({
      key: l.id,
      quantity: l.quantity,
      values: l.values,
      estimates: lineEstimates(l, estimates),
    })),
    storedServings(meal),
    targets,
    microTargets,
    portion,
    weights?.["food"],
    valueRef,
    moment,
  ];
}

export function mealScore(...of: Parameters<typeof mealArgs>) {
  const args = mealArgs(...of);
  return args && linesScore(...args);
}

/** A pasto whose voto is not known, for its shut row (`linesUnscored`, Q-636 (a)). */
export function mealUnscored(...of: Parameters<typeof mealArgs>) {
  const args = mealArgs(...of);
  return args && linesUnscored(...args);
}

/**
 * A food's score (Library; meal-score.md §8 «Open», decided 2026-10-24): E7's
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
    weights?.["food"],
    valueRef,
  );
}

/**
 * Each line's food score (VIS-43, Q-184 (a)): the Library's own for that food — `foodScore` per 100
 * kcal, with the line's brand estimates, his weights and «valore per euro» as there (one truth).
 * By line id; a line with none is left out (PRD-22).
 */
export function lineScores(
  item: DayItem,
  estimates: ReadonlyMap<string, Record<string, string>>,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
  weights?: WeightBook,
  valueRef?: number,
): Record<string, NonNullable<BoxEntry["score"]>> {
  return Object.fromEntries(
    item.lines.flatMap((l) => {
      const est = lineEstimates(l, estimates);
      const sc = foodScore(
        l.values,
        est,
        targets,
        microTargets,
        est?.["group"],
        weights,
        valueRef,
      );
      return sc ? [[l.id, sc]] : [];
    }),
  );
}

/** What the weigh-in, sleep and water scores read beyond the day: null when not read. */
export type ScoreContext = WaterContext & {
  /** Weigh-ins of the 28 days up to the day, oldest first. */
  weighings: readonly { day: IsoDate; kg: number }[] | null;
  weightGoal: { value: number; since: IsoDate; by: IsoDate | null } | null;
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
  expected: "bevuta e nel cibo vs attesa a quest’ora",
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
  spread: "distribuzione",
};

/** A model's words as data (`ScoreWords`): each criterion's name, short name and note. */
function wordsOf(model: ScoringModel, words: Record<string, string>): ScoreWords {
  return {
    parts: Object.fromEntries(
      model.parts.map((p) => [
        p.key,
        {
          name: words[p.key] ?? p.key,
          short: SHORT[p.key] ?? words[p.key] ?? p.key,
          note: criterionNote(model.id, p.key),
        },
      ]),
    ),
    missing: " (mancano i dati)",
    how: "/oggi/andamento/come-valutiamo?modello=" + model.id,
  };
}

function boxScore(
  model: ScoringModel,
  parts: Readonly<Record<string, number | null>>,
  words: Record<string, string>,
  weights?: WeightBook,
  /** Per criterion, his usual range of its score (a history reference's bracket, MOD-43). */
  bands?: Readonly<Record<string, [number, number] | null>>,
): BoxEntry["score"] | undefined {
  return scoreBox(model, parts, wordsOf(model, words), weights, bands);
}

const yes = (v: unknown) =>
  v === true || v === "true" ? true : v === false || v === "false" ? false : null;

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
    sleepRowsOf(items, ctx)
      .read.filter((i) => i.start! >= n.bed && i.end! <= n.wake)
      .sort((a, b) => b.end!.getTime() - a.end!.getTime())[0] ?? null
  );
}

export function weighScore(
  w: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): BoxEntry["score"] | undefined {
  const kg = num(w.values["weightKg"]);
  if (!hasField(w.kind, "weightKg") || !done(w) || kg === null || !ctx.weighings) return;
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
      .filter((i) => mealPart(i) && done(i) && before(i))
      .reduce(
        (a, i) => a + Number(lineTotals(i.lines, storedServings(i))["kcal"] ?? 0),
        0,
      ),
    trainedBefore: items.some((i) => sessionPart(i) && done(i) && before(i)),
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
  const { pieces, read, kept } = sleepRowsOf(items, ctx);
  if (!read.includes(s)) return null;
  const day = sleepOn(pieces, ctx.date, ctx.clock.timeZone);
  const n = day.night;
  if (!n || nightOf(items, ctx) !== s) return null;
  return { pieces, read, kept, day, n };
}

export function sleepScore(
  s: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): BoxEntry["score"] | undefined {
  const own = ownNight(s, items, ctx);
  if (!own) return;
  const { pieces, read, kept, day, n } = own;
  const minute = (at: Date, d: IsoDate) => dayMinute(at, d, ctx.clock);
  const before = Array.from({ length: 7 }, (_, i) => addDays(ctx.date, i - 7)).flatMap(
    (d) => {
      const b = sleepOn(pieces, d, ctx.clock.timeZone).night;
      return b ? [{ bed: minute(b.bed, d), wake: minute(b.wake, d) }] : [];
    },
  );
  const said = (rows: readonly DayItem[]) =>
    rows.map((i) => num(i.values["quality"])).filter((q): q is number => q !== null);
  const here = said(read.filter((i) => i.start! >= n.bed && i.end! <= n.wake));
  // the band's times, the user's quality: said on the band's night, else on their own beside it
  const quality = here.length
    ? here
    : said(kept.filter((i) => i.start! < n.wake && i.end! > n.bed));
  // how he felt on waking: an entry whose type declares `energy`, not said in the evening
  const checkin = items.find(
    (i) => hasField(i.kind, "energy") && done(i) && i.values["moment"] !== "evening",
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
  // No sentence under the score (his 25 Nov: «non voglio che mi dia info così stupide»; VIS-111):
  // the hours' tile already shows how far the night came to the need.
  return box;
}

/** The water's words and its score's tiles (PAT-81), for its compute in packages/app (Q-589 (a)). */
/** The water's words, as data: the device's worker draws the box with them too (slice 8). */
export const WATER_SAY: WaterSay = {
  title: "Acqua",
  trained: { per: " per ", of: " di allenamento" },
  had: "acqua ",
  drunk: "bevuti ",
  food: "nel cibo ",
  guessed: "nel cibo circa ",
  ahead: "previsti ",
  counted: " di ",
  sweat: "allenamento ",
  missing: { one: " cibo senza dato", many: " cibi senza dato" },
  left: "Ne mancano",
  past: "Oltre il bisogno",
  week: "la settimana",
  glass: {
    name: "acqua sul bisogno del giorno",
    plan: "attesa a quest’ora",
    usual: "la media dei giorni prima, in settimana",
  },
  initials: ["L", "M", "M", "G", "V", "S", "D"],
  score: wordsOf(WATER, WATER_WORDS),
};

/** The day's water as the boards' box: drunk of the need, the score, the reason for more. */
export function waterBox(items: readonly DayItem[], ctx: ScoreContext): BoxEntry {
  return waterOf(items, ctx).box;
}

/** The day's water: litres drunk, the day's need (null without the sex), and its box. */
export const waterOf = (items: readonly DayItem[], ctx: ScoreContext) =>
  waterOfWith(items, ctx, WATER_SAY);

/** What a day's litres are made of, in words: «Come valutiamo» says them of the day it explains. */
export const waterMade = (w: ReturnType<typeof waterOf>) => madeOf(w, WATER_SAY);

/** The day's water as its instrument, the week's glasses (`waterGrown` in packages/app). */
export const waterGrown = (
  week: readonly { day: IsoDate; items: readonly DayItem[] }[],
  ctx: ScoreContext,
) => waterGrownWith(week, ctx, WATER_SAY);

/** The water box as Oggi draws it (`waterView` in packages/app), the server's page and the device's. */
export const waterView = (week: Parameters<typeof waterViewWith>[0], ctx: WaterContext) =>
  waterViewWith(week, ctx, WATER_SAY);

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
): { gauge: NonNullable<BoxEntry["gauge"]>; at: ProgressData } | null {
  // a weigh-in is the entry that carries a weight (its measure, ATT-28): no type-key compare
  if (num(w.values["weightKg"]) === null || !done(w) || !ctx.weighings || !ctx.weightGoal)
    return null;
  const t = weightTrend(ctx.weighings, ctx.weightGoal, ctx.date);
  // the box's fill is the way done: without the goal's start it stays the box it was
  return t && t.done !== null ? t : null;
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
): { gauge: NonNullable<BoxEntry["gauge"]>; at: ProgressData } | null {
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
  const usual =
    before.length >= 3
      ? { bed: mean(before.map((x) => x.bed)), wake: mean(before.map((x) => x.wake)) }
      : null;
  // the window fitted to the nights (his 2 Dec «solo da 21 fino a 10»): from the 3-hour mark
  // an hour or more before the earliest bed, to the hour after the latest wake
  const from = 3 * Math.floor((Math.min(...nights.map((x) => x.bed)) - 1) / 3);
  const span = Math.ceil(Math.max(...nights.map((x) => x.wake)) + 0.5) - from;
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
      // one piece: its bed and wake are the entry's two ends, each changed on its box (Q-387 (a))
      ...(n.pieces === 1
        ? {
            parts: [
              { text: at(n.bed), label: "A letto" },
              { text: at(n.wake), label: "Sveglia" },
            ],
          }
        : {}),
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
              says: {
                name: "Notte",
                usual: usual ? "la media delle " + before.length + " notti prima" : null,
              },
              span,
              axis: Array.from({ length: Math.floor(span / 3) + 1 }, (_, k) =>
                clock(from + 3 * k).slice(0, 2),
              ),
            },
          ],
        },
      ],
    },
  };
}
