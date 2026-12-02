/**
 * core/energy/hours.ts — a priced day read hour by hour, through the signals' engine (MOD-65):
 * the steps by reading, what was spent by rate plus its parts, movimento as a state. Nothing
 * here prices anything: `day.ts` did; this only says when. Pure — the caller gives the clock.
 *
 * What is spread, and said as an estimate (count-of-day `tables.md` §7, 3): the base evenly
 * over the 24 hours; the steps between two readings evenly between them; what has no hour (a
 * closing reading, a session with no span, yesterday's tail, a pasto with no hour) evenly over
 * the day. Digerire follows each pasto along its curve (`tefDone`, Q-190), in 15-minute pieces;
 * what would fall after the day's end is kept in its last piece, so the day still adds up.
 * Asleep, the base runs at the night's rate (`SLEEP_OF_BMR`) and the rest of the clock's share
 * goes to the hours awake; the steps before a reading start at the last waking before it.
 *
 * Each part keeps its piece of the consumo bar (`DayTag`, the day card's fault 3): what has an
 * hour is its piece's; a piece's share with no hour runs with the clock; the base runs at the
 * night's rate asleep; «giornata» is the rest of the clock's share. The tags add up to the
 * total at every minute (totals = parts).
 */
import {
  increments,
  motionSpans,
  onceEach,
  rateAt,
  readingAt,
  type Motion,
  type Part,
  type Reading,
  type Span,
} from "../engines/signals";
import { SLEEP_OF_BMR, tefDone, type Range } from "../engines/expenditure";
import type { PricedDay } from "./day";

const mid = (r: Range | null | undefined) => (r ? (r.low + r.high) / 2 : 0);
/** Digerire's pieces, and where its curve is taken as ended (97 % done, Westerterp's «≈ 10 h»). */
const TEF_STEP_MIN = 15;
const TEF_UNTIL_MIN = 10 * 60;

/** The consumo bar's pieces (`dayPieces`), in its order. */
export const DAY_TAGS = ["base", "giornata", "passi", "allenamento", "digerire"] as const;
export type DayTag = (typeof DAY_TAGS)[number];

export type DayHours = {
  frame: Span;
  /** The steps counted by this minute (BD-40: the last reading, the spans on foot). */
  stepsAt: (m: number) => number;
  /** The placed readings with the step from the one before (ATT-159, ATT-160). */
  readings: { at: number; amount: number; step: number }[];
  /** kcal spent by this minute, or by one piece; at the frame's end the day's total (× k). */
  spentAt: (m: number, tag?: DayTag) => number;
  /** Every minute where the spend changes pace: the ends of its parts. */
  cuts: number[];
  /** In moto · fermo · non so, in time order (OBJ-48). */
  motion: { at: number; end: number; state: Motion }[];
  /** Readings and spans placed in time: under three, the distribution says «non so». */
  placed: number;
};

/**
 * @param minuteOf an instant as a minute on the day's clock (`core/day` `dayMinute`)
 * @param frame    the logical day: from its boundary, 1 440 minutes
 * @param k        the week's calibration (BD-22), 1 without one
 */
export function dayHours(
  d: PricedDay,
  minuteOf: (t: Date) => number,
  frame: Span,
  k = 1,
): DayHours {
  const span = (a: Date | null | undefined, b: Date | null | undefined): Span | null =>
    a && b && b > a ? { at: minuteOf(a), end: minuteOf(b) } : null;
  const read: Reading[] = d.steps.readings.map((r) => ({
    at: r.at ? minuteOf(r.at) : null,
    amount: r.steps,
  }));
  const foot = d.steps.spans.flatMap((f) => {
    const s = span(f.start, f.end);
    return s ? [{ ...s, amount: f.steps, burn: f.burn }] : [];
  });
  const inc = increments(read);
  const asleep = onceEach(
    d.sleeps.flatMap((s) => {
      const at = Math.max(frame.at, minuteOf(s.start));
      const end = Math.min(frame.end, minuteOf(s.end));
      return end > at ? [{ at, end, amount: 0 }] : [];
    }),
  );
  /** A stretch of steps ending at `m` starts no earlier than the last waking before it. */
  const awakeFrom = (from: number, m: number) =>
    Math.max(from, ...asleep.filter((s) => s.end <= m).map((s) => s.end));

  // the spend: what has an hour is a part, the rest runs with the clock
  const parts: Part[] = [];
  const tagged = Object.fromEntries(DAY_TAGS.map((t) => [t, [] as Part[]])) as Record<
    DayTag,
    Part[]
  >;
  const place = (tag: DayTag, p: Part) => {
    parts.push(p);
    tagged[tag].push(p);
  };
  for (const f of foot) if (f.burn) place("passi", { ...f, amount: mid(f.burn) * k });
  const walked = d.steps.spans.reduce((a, f) => a + mid(f.burn), 0);
  const byCadence = Math.max(0, mid(d.prior.steps) - walked);
  if (d.steps.total)
    for (const [i, r] of inc.entries())
      if (r.step > 0)
        place("passi", {
          at: awakeFrom(i ? inc[i - 1]!.at : frame.at, r.at),
          end: r.at,
          amount: byCadence * k * (r.step / d.steps.total),
        });
  for (const meal of d.meals) {
    if (!meal.at) continue;
    const t0 = minuteOf(meal.at);
    const amount = mid(meal.tef) * k;
    if (t0 >= frame.end || amount <= 0) continue;
    let done = 0;
    for (let t = Math.max(t0, frame.at); t < frame.end; t += TEF_STEP_MIN) {
      const end = Math.min(t + TEF_STEP_MIN, frame.end);
      const last = end >= frame.end || end - t0 >= TEF_UNTIL_MIN;
      const share = last ? 1 : tefDone((end - t0) / 60);
      place("digerire", { at: t, end, amount: amount * (share - done) });
      done = share;
      if (last) break;
    }
  }
  const sessions: Span[] = [];
  for (const s of d.sessions) {
    const at = span(s.start, s.end);
    if (!at) continue;
    sessions.push(at);
    place("allenamento", { ...at, amount: mid(s.prior) * k });
  }
  const total = mid(d.prior.total) * k;
  const placedKcal = parts.reduce((a, p) => a + p.amount, 0);
  // the clock's share: asleep at the night's rate, the rest over the hours awake
  const left = Math.max(0, total - placedKcal);
  const sleptMin = asleep.reduce((a, s) => a + s.end - s.at, 0);
  const awakeMin = frame.end - frame.at - sleptMin;
  const night = Math.min(left, ((SLEEP_OF_BMR * d.prior.bmr * k) / 1440) * sleptMin);
  let perMinute = left / (frame.end - frame.at);
  if (sleptMin > 0 && awakeMin > 0) {
    perMinute = 0;
    const day = (left - night) / awakeMin;
    let t = frame.at;
    for (const s of asleep) {
      if (s.at > t) parts.push({ at: t, end: s.at, amount: day * (s.at - t) });
      parts.push({ at: s.at, end: s.end, amount: (night * (s.end - s.at)) / sleptMin });
      t = s.end;
    }
    if (frame.end > t)
      parts.push({ at: t, end: frame.end, amount: day * (frame.end - t) });
  }

  // the clock's share by piece: what each placed piece left without an hour, the base, the rest
  const placedOf = (t: DayTag) => tagged[t].reduce((a, p) => a + p.amount, 0);
  const unplaced = {
    passi: mid(d.prior.steps) * k - placedOf("passi"),
    digerire: mid(d.prior.tef) * k - placedOf("digerire"),
    allenamento: mid(d.prior.training) * k - placedOf("allenamento"),
  };
  const asleepShare = perMinute === 0 ? night : 0;
  const share: Record<DayTag, number> = {
    ...unplaced,
    base: d.prior.bmr * k - asleepShare,
    giornata: 0,
  };
  share.giornata =
    left -
    asleepShare -
    share.base -
    unplaced.passi -
    unplaced.digerire -
    unplaced.allenamento;
  const rate: Record<DayTag, number> = { ...share };
  for (const t of DAY_TAGS) {
    if (perMinute !== 0 || asleepShare === 0) {
      rate[t] = share[t] / (frame.end - frame.at);
      continue;
    }
    rate[t] = 0;
    const awake = share[t] / awakeMin;
    let t0 = frame.at;
    for (const s of asleep) {
      if (s.at > t0) tagged[t].push({ at: t0, end: s.at, amount: awake * (s.at - t0) });
      if (t === "base")
        tagged[t].push({
          at: s.at,
          end: s.end,
          amount: (night * (s.end - s.at)) / sleptMin,
        });
      t0 = s.end;
    }
    if (frame.end > t0)
      tagged[t].push({ at: t0, end: frame.end, amount: awake * (frame.end - t0) });
  }

  return {
    frame,
    stepsAt: (m) => readingAt(read, foot, m),
    readings: inc,
    spentAt: (m, tag) =>
      tag
        ? rateAt(rate[tag], frame.at, tagged[tag], Math.min(m, frame.end))
        : rateAt(perMinute, frame.at, parts, Math.min(m, frame.end)),
    cuts: [...new Set(parts.flatMap((p) => [p.at, p.end ?? p.at]))].sort((a, b) => a - b),
    motion: motionSpans([...sessions, ...foot], read, foot, frame),
    placed: inc.length + sessions.length + foot.length,
  };
}
