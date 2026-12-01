/**
 * The signals' engine (MOD-65): a signal's level at any minute, from its parts read by its way
 * of growing — by sum, by reading, by decay, by rate — or the state held over spans. The lane
 * (VIS-64), «al momento» (MOD-63) and the day's instruments are its readers and hold no formula
 * of their own. Pure: a minute is a number on the frame's own clock (the day: minutes from its
 * local midnight, `core/day` `dayMinute`); the callers bring the parts.
 */

/** One part of a signal: an amount at a minute, or spread evenly over a span. */
export type Part = { at: number; end?: number; amount: number };
export type Span = { at: number; end: number };
/** A reading of a running total (BD-40): `at` null = the frame's closing total, never placed. */
export type Reading = { at: number | null; amount: number };

/** Under this many placed parts, what is read from their distribution says «non so» (MOD-65). */
export const PLACED_MIN = 3;

/** How much of a part has happened by `m`: all of an instant, a span's share of its time. */
export function spreadBy(p: Part, m: number): number {
  if (p.end === undefined || p.end <= p.at) return p.at <= m ? p.amount : 0;
  return p.amount * Math.min(1, Math.max(0, (m - p.at) / (p.end - p.at)));
}

/** By sum: the parts up to that minute, added (what is eaten, water, cost, serie). */
export const sumAt = (parts: readonly Part[], m: number): number =>
  parts.reduce((a, p) => a + spreadBy(p, m), 0);

/** By decay: each dose faded by the time since it (caffeina: half every 5 h, FD-61). */
export const decayAt = (parts: readonly Part[], m: number, halfLifeMin: number): number =>
  parts.reduce(
    (a, p) => (p.at > m ? a : a + p.amount * 0.5 ** ((m - p.at) / halfLifeMin)),
    0,
  );

/** By rate: time itself × a rate since `from`, plus the parts (kcal spese). */
export const rateAt = (
  perMinute: number,
  from: number,
  parts: readonly Part[],
  m: number,
): number => perMinute * Math.max(0, m - from) + sumAt(parts, m);

/**
 * Spans that overlap in time count once, the longer (BD-43; count-of-day `tables.md` R4): the
 * same trip logged twice, a walk inside a longer trip.
 */
export function onceEach<T extends Part>(spans: readonly T[]): T[] {
  const kept: T[] = [];
  const len = (p: Part) => (p.end ?? p.at) - p.at;
  for (const s of [...spans].sort((a, b) => len(b) - len(a) || a.at - b.at))
    if (!kept.some((k) => s.at < (k.end ?? k.at) && k.at < (s.end ?? s.at))) kept.push(s);
  return kept.sort((a, b) => a.at - b.at);
}

/**
 * By reading (BD-40): the last reading up to that minute; never summed. Spans that **detail**
 * the readings (BD-43) are placed in time and never added: the level is theirs only where they
 * hold more than the last reading (Q-90 (a)).
 */
export function readingAt(
  readings: readonly Reading[],
  details: readonly Part[],
  m: number,
): number {
  let last = 0;
  let at = -Infinity;
  for (const r of readings)
    if (r.at !== null && r.at <= m && r.at >= at) {
      at = r.at;
      last = r.amount;
    }
  return Math.max(last, sumAt(onceEach(details), m));
}

/** The frame's total by reading: the last placed reading, the closing one, or the spans' — the largest. */
export function readingTotal(
  readings: readonly Reading[],
  details: readonly Part[],
): number | null {
  if (readings.length === 0 && details.length === 0) return null;
  const closing = Math.max(
    0,
    ...readings.filter((r) => r.at === null).map((r) => r.amount),
  );
  return Math.max(closing, readingAt(readings, details, Infinity));
}

/**
 * A period's readings of a running total (BD-40): one a day, as the day reads it without its
 * spans (`readingTotal`) — the last reading by its hour, so a count typed again lower corrects
 * the taps before it (ACT-19), or the closing one (no hour; the largest of them) when it
 * holds more. Never their sum.
 */
export function totalByDay<T extends { day: string; n: number; at?: number | null }>(
  rows: readonly T[],
): T[] {
  const by = new Map<string, { last: T | null; closing: T | null }>();
  for (const r of rows) {
    const d = by.get(r.day) ?? { last: null, closing: null };
    if (r.at == null) {
      if (!d.closing || d.closing.n < r.n) d.closing = r;
    } else if (!d.last || d.last.at! <= r.at) d.last = r;
    by.set(r.day, d);
  }
  return [...by.values()].map(({ last, closing }) =>
    !last || (closing && closing.n > last.n) ? closing! : last,
  );
}

/**
 * A reading this soon after the one before replaces it: a correction typed late, not a stretch
 * of walking (his Q-186 (a), 1 Dec; on 30 Nov 13:42 → 13:43).
 */
export const REPLACES_WITHIN_MIN = 15;

/**
 * The placed readings in time order, each with the step from the one before (his «incrementi»);
 * a reading followed within `REPLACES_WITHIN_MIN` by another is replaced by it and left out.
 */
export function increments<R extends Reading>(
  readings: readonly R[],
): (R & { at: number; step: number })[] {
  const placed = readings
    .filter((r): r is R & { at: number } => r.at !== null)
    .sort((a, b) => a.at - b.at);
  const kept = placed.filter(
    (r, i) => !(i + 1 < placed.length && placed[i + 1]!.at - r.at < REPLACES_WITHIN_MIN),
  );
  return kept.map((r, i) => ({
    ...r,
    step: Math.max(0, r.amount - (i ? kept[i - 1]!.amount : 0)),
  }));
}

export type Motion = "moving" | "still" | "unknown";
/**
 * Under this many steps an hour a stretch between two readings is «fermo»: 5 000 steps a day,
 * the sedentary line (Tudor-Locke & Bassett 2004), over 16 waking hours.
 */
export const STILL_STEPS_PER_HOUR = 5000 / 16;

/**
 * Movimento as a state (OBJ-48): in moto inside a span (a sessione, a tragitto); between two
 * placed readings by the steps made outside the spans; where nothing was read, «non so» — never
 * a guess (PRD-22). The stretches in time order, joined where the state does not change.
 */
export function motionSpans(
  spans: readonly Span[],
  readings: readonly Reading[],
  details: readonly Part[],
  frame: Span,
): { at: number; end: number; state: Motion }[] {
  const inc = increments(readings);
  const once = onceEach(details);
  const cuts = [
    ...new Set([
      frame.at,
      frame.end,
      ...spans.flatMap((s) => [s.at, s.end]),
      ...inc.map((r) => r.at),
    ]),
  ]
    .filter((c) => c >= frame.at && c <= frame.end)
    .sort((a, b) => a - b);
  const moving = (m: number) => spans.some((s) => s.at <= m && m < s.end);
  const between = (m: number): Motion => {
    const i = inc.findIndex((r) => r.at > m);
    if (i <= 0) return "unknown";
    const a = inc[i - 1]!;
    const b = inc[i]!;
    const inSpans = spans
      .map((s) => Math.max(0, Math.min(s.end, b.at) - Math.max(s.at, a.at)))
      .reduce((x, y) => x + y, 0);
    const free = Math.max(1, b.at - a.at - inSpans);
    const made = Math.max(0, b.step - (sumAt(once, b.at) - sumAt(once, a.at)));
    return made / (free / 60) < STILL_STEPS_PER_HOUR ? "still" : "moving";
  };
  const out: { at: number; end: number; state: Motion }[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const mid = (cuts[i]! + cuts[i + 1]!) / 2;
    const state = moving(mid) ? "moving" : between(mid);
    const prev = out.at(-1);
    if (prev && prev.state === state) prev.end = cuts[i + 1]!;
    else out.push({ at: cuts[i]!, end: cuts[i + 1]!, state });
  }
  return out;
}

/**
 * A level as a line to draw: [minute, level] at every minute a part starts or ends, from `from`
 * to `to`. One look for every signal (VIS-64): the lane only draws what this gives.
 */
export function track(
  level: (m: number) => number,
  cuts: readonly number[],
  from: number,
  to: number,
): [number, number][] {
  const at = [...new Set([from, ...cuts.filter((c) => c > from && c < to), to])].sort(
    (a, b) => a - b,
  );
  return at.map((m) => [m, level(m)]);
}
