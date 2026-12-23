/**
 * core/band/plan.ts — what a reading of the band changes in what is stored (W-233, BD-44). Pure:
 * the facts and the stored rows in, the writes out; whoever writes them is another's job.
 *
 * - A row that is not the band's own (`source` other than «device») is never in the answer.
 * - A fact read again is `same`; one the band has since completed (an hour, a night cut by an
 *   early sync) changes its own row; a night keeps its first id even when its start moves.
 * - A row of the band he changed or put in the bin is his: left as it is. It is told by the
 *   print of what the band had said, kept beside the values (`SEAL`, a value with no field of
 *   the registry, as `plannedStart`).
 * - An older file (a copy come back late) never undoes a newer one: `older`.
 * A row emptied from the bin after 30 days is not remembered: whoever writes offers the facts of
 * fewer days than that, but for the first reading.
 */
import type { BandKind, Fact } from "./read";
import { BAND_FIELDS } from "./read";
import { printOf } from "./id";

/** The value that holds the print of what the band said. */
export const SEAL = "bandRead";
export const DEVICE = "device";

/** An entry as the plan reads it: its row, its numbers by field, its seal. */
export type StoredEntry = {
  id: string;
  kind: string;
  source: string;
  day: string;
  startAt: Date | null;
  endAt: Date | null;
  deleted: boolean;
  values: Record<string, number>;
  seal: string | null;
};

export type BandPlan = {
  add: Fact[];
  /** `id`: the stored row's; the fact's own may be another (a night whose start moved). */
  change: { id: string; fact: Fact }[];
  same: string[];
  left: { id: string; why: "his" | "bin" | "older" }[];
  /** Pieces of a night now read whole in another row: to the bin, never dropped. */
  bin: string[];
};

type Said = Pick<Fact, "day" | "startAt" | "endAt"> & { values: Record<string, number> };

const said = (kind: BandKind, f: Said) =>
  printOf(
    JSON.stringify([
      f.day,
      f.startAt?.getTime() ?? null,
      f.endAt?.getTime() ?? null,
      ...BAND_FIELDS[kind].map((k) => f.values[k] ?? null),
    ]),
  );

/** What is kept beside a fact's values: whether it was whole, and the print of what was said. */
export const sealOf = (f: Fact) => (f.whole ? "1" : "0") + said(f.kind, f);

const isBand = (kind: string): kind is BandKind => kind in BAND_FIELDS;

export function planBand(
  facts: readonly Fact[],
  stored: readonly StoredEntry[],
): BandPlan {
  const plan: BandPlan = { add: [], change: [], same: [], left: [], bin: [] };
  const byId = new Map(stored.map((s) => [s.id, s]));
  const own = stored.filter((s) => s.source === DEVICE);
  const taken = new Set<string>();
  for (const f of facts) {
    const at = byId.get(f.id);
    // an id held by a row that is not the band's: never written over
    if (at && at.source !== DEVICE) {
      plan.left.push({ id: at.id, why: "his" });
      continue;
    }
    const [row, ...pieces] = rowsOf(f, at, own).filter((s) => !taken.has(s.id));
    if (!row) {
      plan.add.push(f);
      continue;
    }
    taken.add(row.id);
    const again = !touched(row) && row.seal!.slice(1) === said(f.kind, f);
    const why = again ? null : keeps(f, row);
    if (why) {
      plan.left.push({ id: row.id, why });
      continue;
    }
    if (again) plan.same.push(row.id);
    else plan.change.push({ id: row.id, fact: f });
    for (const p of pieces) {
      taken.add(p.id);
      if (!keeps(f, p)) plan.bin.push(p.id);
    }
  }
  return plan;
}

/** The band's rows a fact is about: its own id; for a span, those that meet it too. */
function rowsOf(f: Fact, at: StoredEntry | undefined, own: readonly StoredEntry[]) {
  const [start, end] = [f.startAt, f.endAt];
  if (!start || !end) return at ? [at] : [];
  const met = own.filter(
    (s) =>
      s.id !== f.id &&
      s.kind === f.kind &&
      s.startAt &&
      s.endAt &&
      s.startAt < end &&
      s.endAt > start,
  );
  // his first: a night he corrected or binned answers for the pieces beside it
  const his = (s: StoredEntry) => Number(!!touched(s));
  return [...(at ? [at] : []), ...met].sort((a, b) => his(b) - his(a));
}

/** Whether he changed a row of the band's, or put it in the bin. */
function touched(s: StoredEntry): "his" | "bin" | null {
  if (s.deleted) return "bin";
  if (!s.seal || !isBand(s.kind)) return "his";
  return said(s.kind, s) === s.seal.slice(1) ? null : "his";
}

/** Why a stored row stays as it is, whatever the fact says; null: the fact may change it. */
function keeps(f: Fact, s: StoredEntry): "his" | "bin" | "older" | null {
  const why = touched(s);
  if (why) return why;
  const older =
    // a count only grows, a night only gets longer
    (f.values["steps"] ?? 0) < (s.values["steps"] ?? 0) ||
    (f.endAt && s.endAt && f.endAt < s.endAt) ||
    (!f.whole && s.seal!.startsWith("1"));
  return older ? "older" : null;
}

/** A fact as the rows that store it (`entries`, `entry_values`), the owner's id still to add. */
export function rowsOfFact(f: Fact, id: string = f.id) {
  return {
    entry: {
      id,
      kind: f.kind,
      day: f.day,
      status: "done" as const,
      startAt: f.startAt,
      endAt: f.endAt,
      source: DEVICE,
      confidence: "1",
      note: "",
    },
    values: [
      ...Object.entries(f.values).map(([field, n]) => ({
        entryId: id,
        field,
        num: String(n),
      })),
      { entryId: id, field: SEAL, text: sealOf(f) },
    ],
  } as const;
}
