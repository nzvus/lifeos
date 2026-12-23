/**
 * core/band/read.ts — the band's rows read into facts (W-233, Q-624 (a), BD-44; the study of
 * 22 Dec `archive/2026-12-22-studies/band.md`). Pure: the same on the server, the PC, the app.
 *   steps   a reading at the last minute that moved of each hour that moved (BD-40): the count
 *           of the app's day so far (it starts at the person's boundary, not at midnight)
 *   sleep   a night, into bed → awake, with its minutes awake, deep, light and REM as given
 *   vitals  one a day, from the band's own summary: heart rate, stress, blood oxygen
 * The band's summary may count steps whose minutes the file has not (the band worn before the
 * phone first read it, a lost sync). They are never placed at a guessed hour: a reading after
 * the last hole counts them, one between two holes is left out, and when no reading can hold
 * them the day's total is a reading with no hour (BD-40's closing one). Only once the day is
 * over: until then a minute missing may still come.
 */
import { addDays, instantAt, localParts, logicalDay } from "../engines/time";
import type { DayClock, IsoDate } from "../engines/time";
import { typeOf } from "../kinds/types";
import { factId } from "./id";
import type { BandDay, BandMinute, BandNight, BandRows } from "./rows";

/** What the band writes: per type of the registry, its fields. */
export const BAND_FIELDS = {
  steps: ["steps"],
  sleep: ["awakeMin", "deepMin", "lightMin", "remMin"],
  vitals: ["hrRest", "hrMean", "hrMax", "hrMin", "stressMean", "spo2Mean"],
} as const;
export type BandKind = keyof typeof BAND_FIELDS;

export type Fact = {
  id: string;
  kind: BandKind;
  day: IsoDate;
  startAt: Date | null;
  endAt: Date | null;
  values: Record<string, number>;
  /** Nothing the band sends later changes it: the hour or the day is over, the night ended. */
  whole: boolean;
};

const MIN = 60;
const HOUR = 3600;
const QUARTER = 900;
/** Longer is no night (`engines/sleep/periods.ts` leaves it out too). */
const NIGHT_MAX_H = 14;

/** A stamp in seconds: some tables hold milliseconds. */
const seconds = (t: number) => (t > 1e11 ? Math.round(t / 1000) : t);
const date = (s: number) => new Date(s * 1000);

const BOUNDS = new Map(
  Object.entries(BAND_FIELDS).map(([kind, fields]) => {
    const type = typeOf(kind);
    const all = type && "fields" in type ? type.fields : [];
    return [kind, fields.map((key) => all.find((f) => f.key === key)!)];
  }),
);

/** The values the band gave, inside the registry's bounds (0 and 255 are its «not measured»). */
function valuesOf(kind: BandKind, given: Record<string, number | null>) {
  const out: Record<string, number> = {};
  for (const { key, min = 0, max = Infinity } of BOUNDS.get(kind)!) {
    const n = given[key];
    if (n != null && Number.isFinite(n) && n >= min && n <= max) out[key] = n;
  }
  return out;
}

export function bandFacts(
  rows: BandRows,
  ctx: { owner: string; clock: DayClock },
): Fact[] {
  const facts = rows.devices.flatMap(({ device, key }) => {
    const mine = <T extends { device: number }>(list: readonly T[]) =>
      list.filter((r) => r.device === device);
    const id = (series: string, at: number) => factId(ctx.owner, key, series, at);
    const days = mine(rows.days).map((d) => ({ ...d, at: seconds(d.at) }));
    const minutes = inOrder(mine(rows.minutes));
    return [
      ...stepFacts(minutes, days, ctx.clock, id),
      ...nightFacts(mine(rows.nights), ctx.clock, id),
      ...dayFacts(days, minutes.at(-1)?.at ?? 0, ctx.clock, id),
    ];
  });
  const at = (f: Fact) => f.startAt?.getTime() ?? Infinity;
  return facts.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      a.kind.localeCompare(b.kind) ||
      // two readings with no hour: no order between them (Infinity − Infinity)
      (at(a) === at(b) ? 0 : at(a) - at(b)),
  );
}

type MakeId = (series: string, at: number) => string;

/** One row a minute, oldest first; the last of two at one stamp. */
function inOrder(minutes: readonly BandMinute[]): BandMinute[] {
  const by = new Map(minutes.map((m) => [seconds(m.at), m]));
  return [...by]
    .map(([at, m]) => ({ ...m, at, steps: Math.max(0, m.steps) }))
    .sort((a, b) => a.at - b.at);
}

/** Local midnight of a date, in seconds. */
const midnight = (d: IsoDate, clock: DayClock) =>
  instantAt(d, 0, { ...clock, boundaryMin: 0 }).getTime() / 1000;

/** The date a summary is of: its stamp is midnight in the band's own zone (quarters of an hour). */
const dateOf = (d: Pick<BandDay, "at" | "zone">) =>
  date(d.at + (d.zone ?? 0) * QUARTER)
    .toISOString()
    .slice(0, 10);

/** Steps the band counted on a date and the file has no minute of; where they may have been. */
type Lost = { steps: number; from: number; to: number };

function lostOn(
  day: IsoDate,
  counted: number,
  minutes: readonly BandMinute[],
  clock: DayClock,
): Lost | null {
  const [start, end] = [midnight(day, clock), midnight(addDays(day, 1), clock)];
  // the day still runs: what is missing may come with the next sync
  if ((minutes.at(-1)?.at ?? 0) < end) return null;
  const own = minutes.filter((m) => m.at >= start && m.at < end);
  const steps = counted - own.reduce((a, m) => a + m.steps, 0);
  if (steps <= 0) return null;
  let [from, to, next] = [Infinity, 0, start];
  for (const at of [...own.map((m) => m.at), end]) {
    if (at > next) [from, to] = [Math.min(from, next), at];
    next = at + MIN;
  }
  // no hole, yet the summary has more: known only at the day's end
  return to ? { steps, from, to } : { steps, from: end, to: end };
}

function stepFacts(
  minutes: readonly BandMinute[],
  days: readonly BandDay[],
  clock: DayClock,
  id: MakeId,
): Fact[] {
  const last = minutes.at(-1)?.at ?? 0;
  const lost = new Map<IsoDate, Lost>();
  for (const d of days) {
    const on = dateOf(d);
    // a summary of another zone's day counts other hours: not compared
    if (d.steps === null || d.at !== midnight(on, clock)) continue;
    const l = lostOn(on, d.steps, minutes, clock);
    if (l) lost.set(on, l);
  }

  type Hour = { start: number; at: number; count: number };
  const byDay = new Map<IsoDate, { total: number; hours: Hour[] }>();
  for (const on of lost.keys()) byDay.set(on, { total: 0, hours: [] });
  // the local time of a quarter of an hour, asked once: no zone changes its clock inside one
  const step = clock.boundaryMin % 15 === 0 ? QUARTER : MIN;
  let quarter = -1;
  let [on, minute]: [IsoDate, number] = ["", 0];
  for (const m of minutes) {
    if (m.steps === 0) continue;
    const q = m.at - (m.at % step);
    if (q !== quarter) {
      quarter = q;
      on = logicalDay(date(q), clock);
      minute = localParts(date(q), clock.timeZone).minute % MIN;
    }
    const day = byDay.get(on) ?? { total: 0, hours: [] };
    byDay.set(on, day);
    day.total += m.steps;
    // an hour is named by its first instant: the two 02:00 of October are two hours
    const start = q - minute * MIN;
    const hour = day.hours.at(-1);
    if (hour?.start === start) Object.assign(hour, { at: m.at, count: day.total });
    else day.hours.push({ start, at: m.at, count: day.total });
  }

  return [...byDay].flatMap(([day, { total, hours }]) => {
    const l = lost.get(day);
    const make = (steps: number, f: Pick<Fact, "id" | "startAt" | "whole">): Fact => ({
      kind: "steps",
      day,
      endAt: null,
      values: valuesOf("steps", { steps }),
      ...f,
    });
    const placed = hours
      .filter((h) => !l || h.at < l.from || h.at >= l.to)
      .map((h) =>
        make(h.count + (l && h.at >= l.to ? l.steps : 0), {
          id: id("steps", h.start),
          startAt: date(h.at),
          whole: last >= h.start + HOUR,
        }),
      );
    const sum = total + (l?.steps ?? 0);
    const closing =
      l && (placed.at(-1)?.values["steps"] ?? 0) < sum
        ? [
            make(sum, {
              id: id("steps_day", midnight(day, clock)),
              startAt: null,
              whole:
                last >=
                instantAt(addDays(day, 1), clock.boundaryMin, clock).getTime() / 1000,
            }),
          ]
        : [];
    return [...placed, ...closing].filter((f) => "steps" in f.values);
  });
}

function nightFacts(nights: readonly BandNight[], clock: DayClock, id: MakeId): Fact[] {
  const read = nights
    .flatMap((n) => {
      if (n.wake === null) return [];
      const [bed, wake] = [seconds(n.bed || n.at), seconds(n.wake)];
      return wake > bed && wake - bed <= NIGHT_MAX_H * HOUR ? [{ n, bed, wake }] : [];
    })
    // a night may have a row for each sync: the ended one first, then the longest
    .sort(
      (a, b) =>
        Number(b.n.ended === 1) - Number(a.n.ended === 1) ||
        b.wake - b.bed - (a.wake - a.bed) ||
        a.bed - b.bed,
    );
  const kept: typeof read = [];
  for (const x of read)
    if (!kept.some((k) => x.bed < k.wake && k.bed < x.wake)) kept.push(x);
  return kept.map(({ n, bed, wake }) => ({
    id: id("night", bed),
    kind: "sleep",
    // filed on the date it ends, as a typed one (dossiers/sleep.md §5)
    day: localParts(date(wake), clock.timeZone).date,
    startAt: date(bed),
    endAt: date(wake),
    values: valuesOf("sleep", n),
    whole: n.ended === 1,
  }));
}

function dayFacts(
  days: readonly BandDay[],
  last: number,
  clock: DayClock,
  id: MakeId,
): Fact[] {
  return days
    .map((d): Fact => {
      const day = dateOf(d);
      return {
        id: id("vitals", Date.parse(day) / 1000),
        kind: "vitals",
        day,
        startAt: null,
        endAt: null,
        values: valuesOf("vitals", d),
        whole: last >= midnight(addDays(day, 1), clock),
      };
    })
    .filter((f) => Object.keys(f.values).length > 0);
}
