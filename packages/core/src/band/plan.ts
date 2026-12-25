/**
 * core/band/plan.ts — what a reading of the band changes in what is stored (W-233, BD-44). Pure:
 * the facts and the stored rows in, the writes out; `write.ts` writes them.
 *
 * - A row that is not the band's own (`source` other than «device») is never in the answer.
 * - A fact read again is `same`; one the band has since completed (the day's later hours, a
 *   night cut by an early sync) changes its own row (MOD-11: a device's row is its device's
 *   until the day is closed); a night keeps its first id even when its start moves.
 * - A row of the band the user changed or put in the bin is theirs: left as it is. It is told by
 *   the print of what the band had said, kept in the row's one text value (`said.ts`). A value
 *   the band never says (a night's «Qualità») is no change of what it said.
 * - A night whose bed alone they corrected keeps their bed; its waking still comes from the band.
 * - A night read whole over its pieces keeps one row; what the user said on another goes with it.
 * - A piece of a night this plan binned itself (`joined`) is not one the user binned.
 * - An older file (a copy come back late) never undoes a newer one: `older`. A day's count goes
 *   down only by lost steps whose minutes came late, in the hours of the day before.
 * A row emptied from the bin after 30 days is not remembered: `write.ts` takes the facts of
 * fewer days than that.
 */
import { addDays } from "../engines/time";
import type { BandKind, Fact } from "./read";
import { BAND_FIELDS } from "./read";
import { printOf } from "./id";
import {
  DEVICE,
  DEVICE_CONFIDENCE,
  hoursIn,
  SEAL,
  saidIn,
  type Hours,
  type More,
  type Said,
} from "./said";

/** An entry as the plan reads it: its row, its numbers by field, its text. */
export type StoredEntry = {
  id: string;
  kind: string;
  source: string;
  day: string;
  startAt: Date | null;
  endAt: Date | null;
  deleted: boolean;
  /** Binned by this plan, a piece of a night read whole in another row (`said.ts`). */
  joined?: boolean;
  values: Record<string, number>;
  /** The value `SEAL` as stored. */
  seal: string | null;
  /** The fields the user filled on it (a night's «Qualità»), and whether they wrote a note. */
  theirs?: readonly string[];
  noted?: boolean;
};

export type BandPlan = {
  add: Fact[];
  /** `id`: the stored row's; the fact's own may be another (a night whose start moved). `bed`: the
   * user's own start, kept over the fact's. */
  change: { id: string; fact: Fact; bed?: Date }[];
  same: string[];
  /** `behind`: the fact a binned row would take once restored: the phone has to send it again. */
  left: { id: string; why: "his" | "bin" | "older"; behind?: string }[];
  /** Pieces of a night now read whole in another row: to the bin, never dropped. */
  bin: string[];
  /** What the user said on such a piece, copied to the row that is read. */
  carry: { from: string; to: string; fields: readonly string[] }[];
};

type Row = Pick<Fact, "day" | "startAt" | "endAt" | "whole"> & {
  values: Record<string, number>;
  more: More;
};

/** The print of all the band says: the row's own columns, its numbers, its text. */
const printed = (kind: BandKind, f: Row) =>
  printOf(
    JSON.stringify([
      f.day,
      f.startAt?.getTime() ?? null,
      f.endAt?.getTime() ?? null,
      ...BAND_FIELDS[kind].map((k) => f.values[k] ?? null),
      f.whole,
      ordered(f.more),
    ]),
  );
/** Its keys in one order: the text comes back from a schema with its own. */
const ordered = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(ordered)
    : x && typeof x === "object"
      ? Object.entries(x)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([k, v]) => [k, ordered(v)])
      : x;

/** What is kept beside a fact's numbers, as text. */
export const sealOf = (f: Fact): string =>
  JSON.stringify({
    print: printed(f.kind, f),
    whole: f.whole,
    by: printOf(f.band),
    ...f.more,
  });

const isBand = (kind: string): kind is BandKind => kind in BAND_FIELDS;

export function planBand(
  facts: readonly Fact[],
  stored: readonly StoredEntry[],
): BandPlan {
  const plan: BandPlan = { add: [], change: [], same: [], left: [], bin: [], carry: [] };
  const byId = new Map(stored.map((s) => [s.id, s]));
  const own = stored.filter((s) => s.source === DEVICE);
  // every fact its own row first: no other fact may take it
  const owned = new Set(facts.map((f) => f.id));
  const taken = new Set<string>();
  for (const f of facts) {
    const at = byId.get(f.id);
    // an id held by a row that is not the band's: never written over
    if (at && at.source !== DEVICE) {
      plan.left.push({ id: at.id, why: "his" });
      continue;
    }
    const free = own.filter((s) => !owned.has(s.id) && !taken.has(s.id));
    const [row, ...pieces] = rowsOf(f, at, free);
    if (!row) {
      plan.add.push(f);
      continue;
    }
    taken.add(row.id);
    // a binned row is judged as it would be out of the bin, then left in it
    const out = { ...row, deleted: false };
    const late = (lost: Hours["lost"]) => foundBefore(f, lost, facts, byId);
    const again = !touched(out) && saidIn(row.seal)!.print === printed(f.kind, f);
    const bed = again ? null : theirBed(f, out);
    const why = again ? null : bed ? staysShort(f, out) : keeps(f, out, late);
    if (row.deleted) {
      const behind = !again && !why;
      plan.left.push({ id: row.id, why: "bin", ...(behind ? { behind: f.id } : {}) });
      continue;
    }
    if (why) {
      plan.left.push({ id: row.id, why });
      continue;
    }
    if (again) plan.same.push(row.id);
    else plan.change.push({ id: row.id, fact: f, ...(bed ? { bed } : {}) });
    const filled = new Set(row.theirs);
    for (const p of pieces) {
      taken.add(p.id);
      const fields = p.theirs ?? [];
      // what the user said on it goes along; where the row has its own, the piece stays
      if (keeps(f, p) || p.noted || fields.some((x) => filled.has(x))) continue;
      plan.bin.push(p.id);
      if (fields.length) plan.carry.push({ from: p.id, to: row.id, fields });
      fields.forEach((x) => filled.add(x));
    }
  }
  return plan;
}

/** The band's rows a fact is about: its own; for a span, those of the same band that no fact
 * owns (`own`) and that meet it too. */
function rowsOf(f: Fact, at: StoredEntry | undefined, own: readonly StoredEntry[]) {
  const [start, end] = [f.startAt, f.endAt];
  if (!start || !end) return at ? [at] : [];
  const met = own.filter(
    (s) =>
      s.id !== f.id &&
      s.kind === f.kind &&
      saidIn(s.seal)?.by === printOf(f.band) &&
      s.startAt &&
      s.endAt &&
      s.startAt < end &&
      s.endAt > start,
  );
  // a night they corrected answers for the pieces beside it; then the fact's own row; then a
  // binned one, before a live one; last, a piece this plan binned
  const first = (s: StoredEntry) => {
    if (s.deleted && s.joined) return -1;
    const why = touched(s);
    return why === "his" ? 3 : s === at ? 2 : why ? 1 : 0;
  };
  return [...(at ? [at] : []), ...met].sort((a, b) => first(b) - first(a));
}

/** Whether the user changed a row of the band's, or put it in the bin. */
export function touched(s: StoredEntry): "his" | "bin" | null {
  if (s.deleted) return "bin";
  const said = saidIn(s.seal);
  if (!said || !isBand(s.kind)) return "his";
  const { print, whole, by: _by, joined: _joined, ...more } = said;
  return printed(s.kind, { ...s, whole, more }) === print ? null : "his";
}

/** How much a day's steps know: the count, up to when, the steps placed, the hours heard of. */
function known(steps: number | undefined, x: More | Said): number[] {
  if (!("hours" in x)) return "to" in x ? [x.to] : [];
  const heard = x.hours.filter((n) => n !== null);
  return [steps ?? 0, x.to, heard.reduce((a, n) => a + n, 0), heard.length];
}

/** The steps heard in the hours the lost ones may have been in. */
const heardIn = ({ from, hours }: Hours, lost: NonNullable<Hours["lost"]>) =>
  hours.reduce<number>((a, n, i) => {
    const at = from + i * 3600;
    return at < lost.to && at + 3600 > lost.from ? a + (n ?? 0) : a;
  }, 0);

/**
 * A summary's steps are lost on its calendar date, and those after midnight are the day before's
 * by the person's clock: how many more this reading hears there than the store does (fewer: < 0).
 */
function foundBefore(
  f: Fact,
  lost: Hours["lost"],
  facts: readonly Fact[],
  byId: ReadonlyMap<string, StoredEntry>,
): number {
  if (!lost) return 0;
  const eve = addDays(f.day, -1);
  const g = facts.find((x) => x.kind === f.kind && x.band === f.band && x.day === eve);
  if (!g || !("hours" in g.more)) return 0;
  const was = hoursIn(byId.get(g.id)?.seal);
  return heardIn(g.more, lost) - (was ? heardIn(was, lost) : 0);
}

/**
 * The bed the user gave a night of the band's, when it is all they changed: the row with this
 * reading's bed in its place is what the band had said. A band that moved its own bed since
 * cannot be told from a second correction: null, the row stays theirs.
 */
function theirBed(f: Fact, s: StoredEntry): Date | null {
  if (touched(s) !== "his" || !s.startAt || !f.startAt || !f.endAt) return null;
  return s.startAt < f.endAt && !touched({ ...s, startAt: f.startAt }) ? s.startAt : null;
}

/** A night with the user's bed: theirs still, unless this reading says more of its waking. */
const staysShort = (f: Fact, s: StoredEntry) =>
  olderThan(f, s) ?? (printed(f.kind, f) === saidIn(s.seal)!.print ? "his" : null);

/** Why a stored row stays as it is, whatever the fact says; null: the fact may change it. */
function keeps(f: Fact, s: StoredEntry, late?: Late): "his" | "bin" | "older" | null {
  return touched(s) ?? olderThan(f, s, late);
}

/** `foundBefore` of a fact, by the steps lost. */
type Late = (lost: Hours["lost"]) => number;

/** Whether the fact knows less than the row already says. */
function olderThan(f: Fact, s: StoredEntry, late: Late = () => 0): "older" | null {
  const said = saidIn(s.seal)!;
  const lost = (x: More | Said) => ("hours" in x ? x.lost : undefined);
  const found = Math.max(0, late(lost(said)));
  const was = known(s.values["steps"], said);
  const older =
    // a count only grows, a night only gets longer; a file knows a day up to a moment
    known((f.values["steps"] ?? 0) + found, f.more).some((n, i) => n < was[i]!) ||
    late(lost(f.more)) < 0 ||
    (f.endAt && s.endAt && f.endAt < s.endAt) ||
    (!f.whole && said.whole);
  return older ? "older" : null;
}

/** A fact as the rows that store it (`entries`, `entry_values`), the owner's id still to add. */
export function rowsOfFact(f: Fact, id: string = f.id, bed: Date | null = f.startAt) {
  return {
    entry: {
      id,
      kind: f.kind,
      day: f.day,
      status: "done" as const,
      startAt: bed,
      endAt: f.endAt,
      source: DEVICE,
      confidence: DEVICE_CONFIDENCE,
      note: "",
    },
    values: [
      ...Object.entries(f.values).map(([field, n]) => ({
        entryId: id,
        field,
        num: String(n),
        text: null,
      })),
      { entryId: id, field: SEAL, num: null, text: sealOf(f) },
    ],
  } as const;
}
