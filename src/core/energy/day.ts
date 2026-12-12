/**
 * core/energy/day.ts — one day priced piece by piece (dossiers/energy-day.md
 * §5): E4a's day prior plus what each session cost, so Oggi can show a
 * session's burn on its row and the day's on its box. `weekEnergy` runs the
 * same pricing over its 56 days. Pure: `read.ts` brings the rows.
 *   time on one's feet  hours (feet.ts): the day's own, an old level read as
 *                       2 · 5 · 8 h, else the median of the 14 days before
 *   steps               readings of the phone's count (BD-40): the last is the day's, the
 *                       larger of it and the spans on foot; 30 % of it in walks
 *   tragitti            spans (BD-43): their part on foot priced by distance (ACSM), its
 *                       steps taken out of the reading first, as a run's in a session
 *   sessions            lifted sets by their exercise's class (`sessionCost`),
 *                       cardio by its MET band over the session's minutes
 */
import {
  acsmMet,
  RUN_FROM_M_PER_MIN,
  activityCost,
  bmr,
  CARDIO_MET,
  CARDIO_MODERATE,
  classOf,
  dayPrior,
  netKcal,
  sessionCost,
  tefOf,
  type DayPrior,
  type Range,
  type Sex,
} from "../engines/expenditure";
import { onceEach, readingTotal, type Part, type Reading } from "../engines/signals";
import { addDays, type IsoDate } from "../engines/time";
import { hoursOnFeetOn, type Feet } from "./feet";
import type { EnergyRows } from "./read";

const WALK_SHARE = 0.3;
/** A trained person repeating sessions: half the next-day tail of new work. */
const NOVELTY = 0.5;
/** Seconds per rep when a set was not timed, for the rest left in a session's minutes. */
const SECONDS_PER_REP = 4;
const ZERO: Range = { low: 0, high: 0 };

export type PricedSession = {
  id: string;
  /** Its span, when it has one: where the hours place it (`hours.ts`). */
  start?: Date | null;
  end?: Date | null;
  /** What the session burned above rest, during it and the hours after (its row shows this). */
  burn: Range;
  /** The same × 0.75, what the day counts: the person compensates the rest (Careau 2021). */
  prior: Range;
  /** Its share the next day (after-burn of new work). */
  tail: Range;
};

/** A stretch on foot that details the day's readings (BD-43): a tragitto, a session's run or walk. */
export type FootSpan = {
  id: string;
  from: "trip" | "session";
  start: Date | null;
  end: Date | null;
  steps: number;
  /** What it cost above rest, when priced here (a tragitto); a session's is in its own cost. */
  burn: Range | null;
};

/** The day's steps as BD-40 reads them. */
export type DaySteps = {
  /** The day's total: the last reading, or the spans on foot when they hold more; null with neither. */
  total: number | null;
  readings: { at: Date | null; steps: number }[];
  /** The spans on foot, overlapping ones once (the longer). */
  spans: FootSpan[];
  /**
   * The steps the watch holds beyond the spans, not read yet (BD-43, Q-478 (a)): his own rate
   * by the hour awake, learnt from his readings, up to the last span's end — in the total, an estimate.
   */
  usual: { steps: number; perHour: number } | null;
};

export type PricedDay = {
  day: IsoDate;
  prior: DayPrior;
  feet: Feet;
  sessions: PricedSession[];
  steps: DaySteps;
  /** Each pasto eaten, its hour and its digerire (Q-190): placed after it by `hours.ts`. */
  meals: { at: Date | null; tef: Range }[];
  /** The sleeps filed on the day and the next (last night, tonight): `hours.ts` clips them. */
  sleeps: { start: Date; end: Date }[];
};

export type DayBody = { sex: Sex; kg: number; heightCm: number; age: number };

/** One session's cost: lifted sets set by set, cardio by its band over its minutes. */
export function priceSession(
  s: EnergyRows["sessions"][number],
  body: { kg: number; bmr: number },
): PricedSession {
  const { kg } = body;
  // An activity is cardio by its catalog kind, not only by a known pattern.
  const lifted = s.exercises.filter((e) => !e.cardio && classOf(e.pattern) !== null);
  const cardio = s.exercises.filter((e) => e.cardio || classOf(e.pattern) === null);
  const share = s.minutes && s.exercises.length ? s.minutes / s.exercises.length : 0;
  const sets = lifted.flatMap((e) =>
    e.sets.map((x) => ({
      exercise: e.pattern ?? "",
      cls: classOf(e.pattern)!,
      reps: x.reps,
      kg: x.kg > 0 ? x.kg : kg,
      rir: x.rir ?? undefined,
      start: x.start ?? undefined,
      end: x.end ?? undefined,
    })),
  );
  const work = sets.reduce((a, x) => a + (x.reps * SECONDS_PER_REP) / 60, 0);
  const liftedMin = share * lifted.length;
  const cost = sets.length
    ? sessionCost({
        sets,
        bodyKg: kg,
        bmr: body.bmr,
        restMin: Math.max(0, liftedMin - work),
        novelty: NOVELTY,
      })
    : null;
  // Walking and running with a distance and a time by ACSM; else the mode's MET band.
  const cardioCost = cardio.map((e) => {
    const minutes = e.cardioMin ?? share;
    const met =
      acsmMet(e.cardioM, minutes, e.inclinePct) ??
      ((e.pattern && CARDIO_MET[e.pattern]) || CARDIO_MODERATE);
    return activityCost(met, kg, minutes);
  });
  const sum = (rs: (Range | undefined)[]) =>
    rs.reduce<Range>(
      (a, r) => (r ? { low: a.low + r.low, high: a.high + r.high } : a),
      ZERO,
    );
  return {
    id: s.id,
    start: s.start ?? null,
    end: s.end ?? null,
    burn: sum([cost?.session, ...cardioCost.map((c) => c.session)]),
    prior: sum([cost?.prior, ...cardioCost.map((c) => c.prior)]),
    tail: cost?.tail ?? ZERO,
  };
}

/** The day's prior and its sessions, given yesterday's session tails and what was eaten. */
/** Patterns on foot: their steps are in the phone's total too. */
const ON_FOOT = new Set(["run", "treadmill", "walk"]);
/** Running cadence, steps/min (Tudor-Locke 2018: ≈ 160–180), and the walking stride, × height. */
const RUN_CADENCE = 165;
const STRIDE_OF_HEIGHT = 0.415;

/**
 * The steps of the day's runs and walks with a distance (activity.md §5): priced by ACSM,
 * so taken out of the phone's total before the steps are priced by cadence.
 */
export function activitySteps(
  sessions: EnergyRows["sessions"],
  heightCm: number,
): number {
  let n = 0;
  for (const s of sessions)
    for (const e of s.exercises) {
      if (!e.cardioM || !e.cardioMin || !(e.pattern && ON_FOOT.has(e.pattern))) continue;
      const running = e.cardioM / e.cardioMin >= RUN_FROM_M_PER_MIN;
      n += running
        ? RUN_CADENCE * e.cardioMin
        : e.cardioM / (STRIDE_OF_HEIGHT * (heightCm / 100));
    }
  return Math.round(n);
}

/** The steps of one stretch on foot: a run by its cadence, a walk by the stride (BD-41). */
const stepsOnFoot = (metres: number, minutes: number, heightCm: number) =>
  metres / minutes >= RUN_FROM_M_PER_MIN
    ? RUN_CADENCE * minutes
    : metres / (STRIDE_OF_HEIGHT * (heightCm / 100));

/**
 * The pace given to a tragitto's part on foot when the trip also rides (bus, train, car, mixed):
 * its own minutes are not known. 80 m/min ≈ 4,8 km/h, the usual walking speed of adults
 * (Bohannon & Andrews 2011), inside the ACSM walking equation's 50–100 m/min.
 */
export const USUAL_WALK_M_PER_MIN = 80;
const WHOLLY_ON_FOOT = new Set(["walk", "run"]);

/**
 * The day's steps (BD-40, BD-43; count-of-day `tables.md` R1–R6): the readings, the spans on
 * foot that detail them — a tragitto's metres on foot, a session's runs and walks with a
 * distance — and the total: the last reading, or the spans' when they hold more. Never summed.
 */
export function daySteps(
  rows: Pick<EnergyRows, "steps" | "sessions" | "trips" | "sleeps">,
  day: IsoDate,
  body: { kg: number; heightCm: number },
): DaySteps {
  const readings = readingsOn(rows, day);
  const once = footSpans(rows, day, body);
  const read: Reading[] = readings.map((r) => ({
    at: r.at ? r.at.getTime() : null,
    amount: r.steps,
  }));
  const spans = once.map((p) => p.span);
  const total = readingTotal(read, once);
  const usual = usualSteps(rows, day, body, spans, readings, total);
  return {
    total: usual ? (total ?? 0) + usual.steps : total,
    readings,
    spans,
    usual,
  };
}

const readingsOn = (rows: Pick<EnergyRows, "steps">, day: IsoDate) =>
  rows.steps
    .filter((s) => s.day === day && s.steps != null)
    .map((s) => ({ at: s.at ?? null, steps: s.steps! }));

/**
 * The incidental steps of a sedentary day (Tudor-Locke & Bassett 2004: under 5.000 a day is
 * «sedentary»; 2.500–10.000 the range of «basal» to «somewhat active»), by the hour over 16 hours
 * awake: the standard his own rate is held inside (memory usual-inside-a-standard).
 */
const OFF_SPAN_PER_HOUR = { low: 2500 / 16, high: 10000 / 16 };
/** His rate needs this many days with a reading taken right after the spans. */
const USUAL_MIN_DAYS = 3;
/** A reading counts as «right after» the spans within this many hours of the last one's end. */
const READ_WITHIN_H = 2;
const HOUR = 3_600_000;
/**
 * A reading typed as the last span ends belongs after it: on his 9 Dec the walk's end was logged at
 * 10:58:23, the watch's total at 10:58 (a tap's time against a typed minute).
 */
const AS_IT_ENDS_MS = 5 * 60_000;

/** The day's wake: its night's end (the night is on the day it ends). */
const wakeOn = (rows: Pick<EnergyRows, "sleeps">, day: IsoDate) =>
  (rows.sleeps ?? [])
    .filter((s) => s.day === day && s.end)
    .reduce<Date | null>((a, s) => (!a || s.end! > a ? s.end! : a), null);

const lastEnd = (spans: readonly FootSpan[]) =>
  spans.reduce<Date | null>((a, f) => (f.end && (!a || f.end > a) ? f.end : a), null);

/**
 * His steps beyond the spans by the hour awake (W-172, Q-478 (a)): on each earlier day of the
 * rows with a reading taken within 2 h after its last span on foot, (reading − the spans before
 * it) ÷ the hours from waking to the reading; the median of at least 3 such days, held inside
 * the standard's band. Null with fewer days: never an assumed rate (BD-40).
 */
export function offSpanRate(
  rows: Pick<EnergyRows, "steps" | "sessions" | "trips" | "sleeps">,
  before: IsoDate,
  body: { kg: number; heightCm: number },
): number | null {
  const days = [...new Set(rows.steps.map((s) => s.day))].filter((d) => d < before);
  const rates: number[] = [];
  for (const d of days) {
    const spans = footSpans(rows, d, body).map((p) => p.span);
    const end = lastEnd(spans);
    const wake = wakeOn(rows, d);
    if (!end || !wake || end <= wake) continue;
    const r = readingsOn(rows, d)
      .filter(
        (x) =>
          x.at &&
          x.at.getTime() >= end.getTime() - AS_IT_ENDS_MS &&
          x.at.getTime() - end.getTime() <= READ_WITHIN_H * HOUR,
      )
      .sort((a, b) => a.at!.getTime() - b.at!.getTime())[0];
    if (!r) continue;
    const walked = spans
      .filter((f) => !f.start || f.start <= r.at!)
      .reduce((a, f) => a + f.steps, 0);
    const hours = (r.at!.getTime() - wake.getTime()) / HOUR;
    if (hours >= 1 && r.steps > walked) rates.push((r.steps - walked) / hours);
  }
  if (rates.length < USUAL_MIN_DAYS) return null;
  rates.sort((a, b) => a - b);
  const mid = rates.length >> 1;
  const median = rates.length % 2 ? rates[mid]! : (rates[mid - 1]! + rates[mid]!) / 2;
  return Math.min(OFF_SPAN_PER_HOUR.high, Math.max(OFF_SPAN_PER_HOUR.low, median));
}

/** The day's usual steps beyond its spans, when no reading came after them (Q-478 (a)). */
function usualSteps(
  rows: Pick<EnergyRows, "steps" | "sessions" | "trips" | "sleeps">,
  day: IsoDate,
  body: { kg: number; heightCm: number },
  spans: readonly FootSpan[],
  readings: readonly { at: Date | null; steps: number }[],
  total: number | null,
): DaySteps["usual"] {
  const end = lastEnd(spans);
  const wake = wakeOn(rows, day);
  if (!end || !wake || end <= wake) return null;
  // a reading at or after the spans' end holds them already: it wins
  if (
    readings.some((r) => r.at === null || r.at.getTime() >= end.getTime() - AS_IT_ENDS_MS)
  )
    return null;
  const perHour = offSpanRate(rows, day, body);
  if (perHour === null) return null;
  const walked = spans.reduce((a, f) => a + f.steps, 0);
  const expected = Math.round(
    walked + perHour * ((end.getTime() - wake.getTime()) / HOUR),
  );
  const steps = expected - (total ?? 0);
  return steps > 0 ? { steps, perHour: Math.round(perHour) } : null;
}

/** The day's spans on foot — a sessione's runs and walks, a tragitto's part on foot — each once. */
function footSpans(
  rows: Pick<EnergyRows, "sessions" | "trips">,
  day: IsoDate,
  body: { kg: number; heightCm: number },
) {
  const spans: FootSpan[] = [];
  for (const s of rows.sessions.filter((x) => x.day === day)) {
    const steps = activitySteps([s], body.heightCm);
    if (steps > 0)
      spans.push({
        id: s.id,
        from: "session",
        start: s.start ?? null,
        end: s.end ?? null,
        steps,
        burn: null,
      });
  }
  for (const t of (rows.trips ?? []).filter((x) => x.day === day)) {
    if (!t.walkingM || t.walkingM <= 0) continue;
    const whole = t.start && t.end ? (t.end.getTime() - t.start.getTime()) / 60_000 : 0;
    const minutes =
      t.mode && WHOLLY_ON_FOOT.has(t.mode) && whole > 0
        ? whole
        : t.walkingM / USUAL_WALK_M_PER_MIN;
    const met = acsmMet(t.walkingM, minutes);
    spans.push({
      id: t.id,
      from: "trip",
      start: t.start,
      end: t.end,
      steps: Math.round(stepsOnFoot(t.walkingM, minutes, body.heightCm)),
      burn: met ? netKcal(met, body.kg, minutes) : null,
    });
  }
  // a span with no times overlaps nothing: each gets a minute of its own before the day
  const part = (f: FootSpan, i: number): Part & { span: FootSpan } =>
    f.start && f.end
      ? { at: f.start.getTime(), end: f.end.getTime(), amount: f.steps, span: f }
      : { at: -1 - i, amount: f.steps, span: f };
  return onceEach(spans.map(part));
}

export function priceDay(
  rows: Pick<EnergyRows, "steps" | "sessions" | "trips" | "sleeps">,
  day: IsoDate,
  p: {
    body: DayBody;
    yesterdayTails: readonly Range[];
    eatenKcal: number | null;
    /** The day's pasti: digerire by each one's macros (Q-190); without them, a share of the kcal. */
    meals?: EnergyRows["meals"];
  },
): PricedDay {
  const b = bmr(p.body);
  const today = rows.sessions.filter((s) => s.day === day);
  const sessions = today.map((s) => priceSession(s, { kg: p.body.kg, bmr: b }));
  const steps = daySteps(rows, day, p.body);
  // what is priced by distance is taken out before the rest is priced by cadence (BD-41)
  const counted = steps.spans.reduce((a, f) => a + f.steps, 0);
  const walks = steps.spans.flatMap((f) => (f.burn ? [f.burn] : []));
  const feet = hoursOnFeetOn(day, rows.steps);
  const prior = dayPrior({
    body: p.body,
    hoursOnFeet: feet.hours,
    steps:
      steps.total !== null
        ? {
            type: "total",
            steps: Math.max(0, steps.total - counted),
            walkShare: WALK_SHARE,
          }
        : null,
    walks,
    sessions,
    yesterdayTails: p.yesterdayTails,
    intakeKcal: p.eatenKcal,
    meals: p.meals ?? null,
  });
  const meals = (p.meals ?? []).map((m) => ({ at: m.at ?? null, tef: tefOf(m) }));
  const next = addDays(day, 1);
  const sleeps = (rows.sleeps ?? []).flatMap((s) =>
    (s.day === day || s.day === next) && s.start && s.end && s.end > s.start
      ? [{ start: s.start, end: s.end }]
      : [],
  );
  return { day, prior, feet, sessions, steps, meals, sleeps };
}

/** A planned gym session's sets are not known yet: the Compendium's band, 02054 to 02052. */
export const PLANNED_SESSION_MET: Range = { low: 3.5, high: 5 };
const PLANNED_DEFAULT_MIN = 60;

/**
 * A planned session's cost before it is done (energy-day.md §6): the person's median
 * session length over the rows read (else 60 min) in the Compendium's band.
 */
export function plannedSessionCost(
  done: EnergyRows["sessions"],
  kg: number,
): { minutes: number; burn: Range; prior: Range } {
  const mins = done
    .map((s) => s.minutes)
    .filter((m): m is number => m !== null && m >= 10)
    .sort((a, b) => a - b);
  const k = mins.length >> 1;
  const minutes = mins.length
    ? mins.length % 2
      ? mins[k]!
      : (mins[k - 1]! + mins[k]!) / 2
    : PLANNED_DEFAULT_MIN;
  const c = activityCost(PLANNED_SESSION_MET, kg, minutes);
  return { minutes, burn: c.session, prior: c.prior };
}
