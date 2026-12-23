/**
 * core/band/read.ts — the band's rows read into facts (W-233, Q-624 (a), BD-44; the study of
 * 22 Dec `archive/2026-12-22-studies/band.md`). Pure: the same on the server, the PC, the app.
 *   steps   one a day (W-256): the count of the app's day (it starts at the person's boundary,
 *           not at midnight), with the steps of each of its hours and up to when the band knows
 *   sleep   a night, into bed → awake, with its minutes awake, deep, light and REM as given
 *   vitals  one a day, from the band's own summary: heart rate, stress, blood oxygen
 * The band's summary may count steps whose minutes the file has not (the band worn before the
 * phone first read it, a lost sync). They are in the day's count, never at a guessed hour: `lost`
 * says how many and between which instants. Only once the day is over: until then a minute
 * missing may still come.
 */
import { addDays, instantAt, localParts, logicalDay } from "../engines/time";
import type { DayClock, IsoDate } from "../engines/time";
import { typeOf } from "../kinds/types";
import { factId } from "./id";
import { NIGHT_MINUTES, type Hours, type More } from "./said";
import type { BandDay, BandMinute, BandNight, BandRows } from "./rows";

/** What the band writes as numbers of their own: per type of the registry, its fields. */
export const BAND_FIELDS = {
  steps: ["steps"],
  sleep: [],
  vitals: ["hrRest", "hrMean", "hrMax", "hrMin", "stressMean", "spo2Mean"],
} as const;
export type BandKind = keyof typeof BAND_FIELDS;

export type Fact = {
  id: string;
  /** The band's own identifier: with the owner, the series and the time it makes the id. */
  band: string;
  kind: BandKind;
  day: IsoDate;
  startAt: Date | null;
  endAt: Date | null;
  values: Record<string, number>;
  /** What goes in the row's one text value (`said.ts`). */
  more: More;
  /** Nothing the band sends later changes it: the day is over, the night ended. */
  whole: boolean;
};

/**
 * A fact of a day further back is refused (`write.ts`): the bin forgets a row 30 days after it
 * went there, so within these a row the user deleted is always remembered and never comes back.
 */
export const BAND_DAYS_BACK = 28;
/** The facts of one write. */
export const BAND_FACTS_MAX = 200;

const MIN = 60;
const HOUR = 3600;
const QUARTER = 900;
/** Longer is no night (`engines/sleep/periods.ts` leaves it out too). */
export const NIGHT_MAX_H = 14;
/** A device's facts are series, each with its own ids. */
const SERIES = { steps: "steps", sleep: "night", vitals: "vitals" } as const;

/** A fact's id: a night's by its start, a day's by its date. */
export const idOf = (
  owner: string,
  f: Pick<Fact, "band" | "kind" | "day" | "startAt">,
): string =>
  factId(
    owner,
    f.band,
    SERIES[f.kind],
    (f.startAt ? f.startAt.getTime() : Date.parse(f.day)) / 1000,
  );

/** A stamp in seconds: some tables hold milliseconds. */
const seconds = (t: number) => (t > 1e11 ? Math.round(t / 1000) : t);
const date = (s: number) => new Date(s * 1000);

const BOUNDS = new Map(
  Object.entries(BAND_FIELDS).map(([kind, fields]) => {
    const type = typeOf(kind);
    const all = type && "fields" in type ? type.fields : [];
    return [
      kind,
      (fields as readonly string[]).map((key) => all.find((f) => f.key === key)!),
    ];
  }),
);

/** Whether a number is one the registry takes for this field of the band's. */
export function inBounds(kind: BandKind, key: string, n: number): boolean {
  const f = BOUNDS.get(kind)!.find((x) => x.key === key);
  return !!f && Number.isInteger(n) && n >= (f.min ?? 0) && n <= (f.max ?? Infinity);
}

/** The values the band gave, inside the registry's bounds (0 and 255 are its «not measured»). */
function valuesOf(kind: BandKind, given: Record<string, number | null>) {
  const out: Record<string, number> = {};
  for (const key of BAND_FIELDS[kind]) {
    const n = given[key];
    if (n != null && inBounds(kind, key, n)) out[key] = n;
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
    const make = (f: Omit<Fact, "id" | "band">): Fact => {
      const own = { ...f, band: key };
      return { id: idOf(ctx.owner, own), ...own };
    };
    const days = mine(rows.days).map((d) => ({ ...d, at: seconds(d.at) }));
    const minutes = inOrder(mine(rows.minutes));
    return [
      ...stepFacts(minutes, days, ctx.clock),
      ...nightFacts(mine(rows.nights), ctx.clock),
      ...dayFacts(days, minutes.at(-1)?.at ?? 0, ctx.clock),
    ].map(make);
  });
  const at = (f: Fact) => f.startAt?.getTime() ?? 0;
  return facts.sort(
    (a, b) => a.day.localeCompare(b.day) || a.kind.localeCompare(b.kind) || at(a) - at(b),
  );
}

type Made = Omit<Fact, "id" | "band">;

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

/** The app's day in seconds: its start and its end, 23 or 25 hours on a clock change. */
export const dayEnds = (day: IsoDate, clock: DayClock): [number, number] =>
  [day, addDays(day, 1)].map(
    (d) => instantAt(d, clock.boundaryMin, clock).getTime() / 1000,
  ) as [number, number];

function stepFacts(
  minutes: readonly BandMinute[],
  days: readonly BandDay[],
  clock: DayClock,
): Made[] {
  const known = (minutes.at(-1)?.at ?? -MIN) + MIN;
  const lost = new Map<IsoDate, Lost>();
  for (const d of days) {
    const on = dateOf(d);
    // a summary of another zone's day counts other hours: not compared
    if (d.steps === null || d.at !== midnight(on, clock)) continue;
    const l = lostOn(on, d.steps, minutes, clock);
    if (l) lost.set(on, l);
  }

  const byDay = new Map<IsoDate, Hours>();
  const open = (day: IsoDate) => {
    const [from, end] = dayEnds(day, clock);
    const to = Math.max(from, Math.min(known, end));
    // an hour is counted from the day's start: the two 02:00 of October are two hours
    const hours = Array<number | null>(Math.ceil((to - from) / HOUR)).fill(null);
    const made = { from, to, hours };
    byDay.set(day, made);
    return made;
  };
  // the minutes are in order: a day's come together, up to its end
  let [day, end]: [Hours | null, number] = [null, 0];
  for (const m of minutes) {
    if (!day || m.at >= end) {
      const on = logicalDay(date(m.at), clock);
      end = dayEnds(on, clock)[1];
      day = open(on);
    }
    const h = Math.floor((m.at - day.from) / HOUR);
    day.hours[h] = (day.hours[h] ?? 0) + m.steps;
  }

  const facts = [...new Set([...byDay.keys(), ...lost.keys()])].map((on): Made => {
    const l = lost.get(on);
    const own = byDay.get(on) ?? open(on);
    const steps = own.hours.reduce<number>((a, n) => a + (n ?? 0), 0) + (l?.steps ?? 0);
    return {
      kind: "steps",
      day: on,
      startAt: null,
      endAt: null,
      values: valuesOf("steps", { steps }),
      more: { ...own, ...(l ? { lost: l } : {}) },
      whole: own.to === dayEnds(on, clock)[1],
    };
  });
  // a day the band lay on a table is no day of 0 steps
  return facts.filter((f) => f.values["steps"]);
}

/** The date a night is filed on: the one it ends, as a typed one (dossiers/sleep.md §5). */
export const nightDay = (wake: Date, clock: DayClock) =>
  localParts(wake, clock.timeZone).date;

function nightFacts(nights: readonly BandNight[], clock: DayClock): Made[] {
  const read = nights
    .flatMap((n) => {
      if (n.wake === null || unslept(n)) return [];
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
    kind: "sleep",
    day: nightDay(date(wake), clock),
    startAt: date(bed),
    endAt: date(wake),
    values: {},
    more: { minutes: nightMinutes(n) },
    whole: n.ended === 1,
  }));
}

/**
 * Begun, never ended, not a minute in any phase: the band looked for a sleep and found none (23
 * Dec: 27 minutes of an afternoon). Read again once it ends or has a minute.
 */
const unslept = (n: BandNight) => n.ended !== 1 && !NIGHT_MINUTES.some((k) => n[k]);

/** The minutes the band gave, those that can be: none is guessed. */
const nightMinutes = (n: BandNight) =>
  Object.fromEntries(
    NIGHT_MINUTES.flatMap((k) => {
      const x = n[k];
      return x !== null && Number.isInteger(x) && x >= 0 && x <= 1440 ? [[k, x]] : [];
    }),
  );

function dayFacts(days: readonly BandDay[], last: number, clock: DayClock): Made[] {
  return days
    .map((d): Made => {
      const day = dateOf(d);
      const end = midnight(addDays(day, 1), clock);
      return {
        kind: "vitals",
        day,
        startAt: null,
        endAt: null,
        values: valuesOf("vitals", d),
        more: { to: Math.min(last + MIN, end) },
        whole: last >= end,
      };
    })
    .filter((f) => Object.keys(f.values).length > 0);
}
