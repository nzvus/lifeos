/**
 * features/day/burn.ts — the day's energy (dossiers/energy-day.md §6): a
 * session's or the steps' burn as a pill on its row, the day's spend as
 * numbers for the kcal bar's balance (W-14), the pieces it adds up from.
 * Ranges rounded to 10 kcal: never a falsely precise burn. Pure.
 *
 * Calibrated (ledger BODY-30, his pick 3 Nov «un numero tarato»): when the
 * week has learnt the expenditure from the weigh-ins and what was eaten, a
 * day reads as one number, its priors × k (k = learnt ÷ the same week's
 * priors), with the week's ± in proportion; every piece is scaled by the
 * same k, so the pieces still add up. Without a learnt week: the ranges.
 */
import { F, type BoxEntry, type NutrientsData } from "@lifeos/kit";
import { dayHours, feetLabel, type PricedDay } from "@lifeos/core/energy";
import type { Span } from "@lifeos/core/engines/signals";
import type { DayClock, IsoDate } from "@lifeos/core/engines/time";
import { dayMinute } from "@lifeos/core/day";
import type { Range } from "@lifeos/core/engines/expenditure";

const ten = (v: number) => Math.round(v / 10) * 10;
const FEET_SOURCE: Record<PricedDay["feet"]["source"], string> = {
  said: "",
  level: ", dal livello del giorno",
  median: ", tua mediana di 14 giorni",
  default: ", stima",
};

/** Any one day's burn is ±15–25 % (energy-day.md §3): a range never narrower than ±15 %. */
const SPREAD = 0.15;

/** The calibration of a day by its week (BODY-30). */
export type Tune = { k: number; sigmaShare: number };
/** Beyond these the priors or the learnt value are wrong, not the day: no calibration. */
const K_MIN = 0.6;
const K_MAX = 1.6;

/** k = learnt ÷ priors of the same week, and its ± as a share; null without both. */
export function tuneOf(
  basis:
    | { expenditureKcal?: number; sigmaKcal?: number; priorKcal?: number }
    | null
    | undefined,
): Tune | null {
  const e = basis?.expenditureKcal;
  const prior = basis?.priorKcal;
  if (!e || !prior) return null;
  const k = e / prior;
  if (!(k >= K_MIN && k <= K_MAX)) return null;
  return { k, sigmaShare: (basis?.sigmaKcal ?? 0) / e };
}

const one = (r: Range, t: Tune) => ten(((r.low + r.high) / 2) * t.k);

/** «≈ 250–380 kcal», or «≈ 310 kcal» calibrated; nothing under 10 kcal. */
export function burnText(
  r: Range | null | undefined,
  tune: Tune | null = null,
): string | null {
  if (!r || r.high < 10) return null;
  if (tune) return "≈ " + F.num(one(r, tune), "kcal");
  const m = (r.low + r.high) / 2;
  const lo = ten(Math.min(r.low, m * (1 - SPREAD)));
  const hi = ten(Math.max(r.high, m * (1 + SPREAD)));
  return "≈ " + (lo === hi ? F.num(lo, "kcal") : F.range(lo, hi, "kcal"));
}

/** A piece added to the day: «+ 240–400 kcal» (the head says it is an estimate). */
const plus = (r: Range | null | undefined, tune: Tune | null = null): string =>
  "+ " + (burnText(r, tune) ?? "≈ 0 kcal").slice(2);

/** Each row's burn: a session's own cost by id (before the day's compensation), the steps under "steps". */
export function rowBurns(d: PricedDay): Map<string, Range> {
  const m = new Map<string, Range>(d.sessions.map((s) => [s.id, s.burn]));
  if (d.prior.steps) m.set("steps", d.prior.steps);
  return m;
}

/**
 * The day's spend as numbers for the kcal bar's balance (his W-14, Q-61 (a)): the same estimate
 * as `dayBurnLine` — the day's end with the sessions still planned, «finora» today only —, its
 * middle (× k when the week learnt it) and its ± (the week's when calibrated, else half the
 * range, never under ±15 %). «Finora» is the spend's level at this minute, from the signals'
 * engine (MOD-65): what has an hour where it happened, the rest with the clock. Pure.
 */
export type DayNow = {
  /** This minute on the day's clock; `minuteOf` gives any instant's. */
  minute: number;
  minuteOf: (t: Date) => number;
  /** The logical day: from its boundary, 1 440 minutes. */
  frame: Span;
};

/** This minute on a day's clock, for «finora»; null on a day that is not today. */
export const dayNow = (
  minute: number | null,
  day: IsoDate,
  clock: DayClock,
): DayNow | null =>
  minute === null
    ? null
    : {
        minute,
        minuteOf: (t) => dayMinute(t, day, clock),
        frame: { at: clock.boundaryMin, end: clock.boundaryMin + 1440 },
      };

export function daySpend(
  d: PricedDay,
  now: DayNow | null,
  planned: { count: number; prior: Range } | null = null,
  tune: Tune | null = null,
): { end: number; sd: number; sofar: number | null } {
  const p = d.prior;
  const whole: Range =
    planned && planned.count > 0
      ? { low: p.total.low + planned.prior.low, high: p.total.high + planned.prior.high }
      : p.total;
  const mid = (r: Range) => ((r.low + r.high) / 2) * (tune?.k ?? 1);
  const end = mid(whole);
  const sd =
    tune && tune.sigmaShare > 0
      ? end * tune.sigmaShare
      : Math.max((whole.high - whole.low) / 2, end * SPREAD);
  if (now === null || now.minute >= now.frame.end) return { end, sd, sofar: null };
  const sofar = dayHours(d, now.minuteOf, now.frame, tune?.k ?? 1).spentAt(now.minute);
  return { end, sd, sofar };
}

/**
 * The day's nutrients with its spend on the kcal bar (W-14), «finora» at this minute of the day;
 * unchanged without a priced day or a kcal row.
 */
export function withSpend(
  n: NutrientsData,
  priced: PricedDay | null,
  now: DayNow | null,
  planned: { count: number; prior: Range } | null,
  tune: Tune | null,
): NutrientsData {
  if (!priced || !n.kcal) return n;
  const spend = daySpend(priced, now, planned, tune);
  return { ...n, kcal: { ...n.kcal, spend } };
}

/**
 * The pieces of the day (energy-day.md §6), adding up to its total: base,
 * the everyday part from the hours on feet, steps, training (× 0.75: the
 * person compensates part of it), digesting.
 */
export function dayPieces(d: PricedDay, tune: Tune | null = null): BoxEntry[] {
  const p = d.prior;
  const tef = p.tef ?? { low: 0, high: 0 };
  const everyday = {
    low: Math.max(0, p.baseline.low - p.bmr - tef.low),
    high: Math.max(0, p.baseline.high - p.bmr - tef.high),
  };
  const row = (
    fam: string,
    sub: string | undefined,
    title: string,
    value: string,
    meta: string,
  ): BoxEntry => ({ fam, ...(sub ? { sub } : {}), title, value, meta });
  return [
    row(
      "body",
      "weight",
      "Base (a riposo)",
      F.num(tune ? ten(p.bmr * tune.k) : Math.round(p.bmr), "kcal"),
      // the calibration, said once where the pieces start (it was the old line's end, W-14)
      "peso, altezza, età" +
        (tune ? " · tarato sulle tue pesate (× " + F.n(tune.k, 2) + ")" : ""),
    ),
    row(
      "day",
      undefined,
      "La giornata",
      plus(everyday, tune),
      F.num(d.feet.hours, "h") +
        " in piedi" +
        FEET_SOURCE[d.feet.source] +
        " · " +
        feetLabel(d.feet.hours),
    ),
    ...(p.steps
      ? [
          row(
            "habit",
            "steps",
            "Passi",
            plus(p.steps, tune),
            "per cadenza: a passo spezzato ≈ 2–2,5 MET, camminate ≈ 3–3,8",
          ),
        ]
      : []),
    ...(p.training.high >= 10
      ? [
          row(
            "train",
            "strength",
            "Allenamento",
            plus(p.training, tune),
            "le sessioni × 0,75: dopo, il corpo compensa una parte (si muove meno)",
          ),
        ]
      : []),
    ...(p.tef
      ? [
          row(
            "food",
            "lunch",
            "Digerire",
            plus(p.tef, tune),
            "≈ 10 % di ciò che hai mangiato",
          ),
        ]
      : []),
  ];
}
