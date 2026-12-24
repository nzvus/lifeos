/**
 * core/read/door.ts — the one read door (PAT-114, MOD-56; the path's step 5), beside the write
 * door (`verbs/door.ts`, PAT-24). `ask` parses a request (refused `invalid`), reads its rows in
 * one statement (`rows.ts`) and answers each field as a measure: a value per cut with the done
 * and the previsti apart (VIS-22), its parts where it adds up (MOD-61), and the frame's coverage
 * (MOD-41). The maths is the E2 engine's (`engines/metrics/metric.ts`, DT-12): its buckets, its
 * aggregates, its unknown days (DT-03). Numbers are exact decimals, unrounded (DT-10).
 * Built alone (slice 2 of change 2026-12-19-read-door); the old reads take its rows first
 * (`entryRows`, slice 3, Q-604 (a)): 10 bodies moved, 12 held, 19 Dec. It grows by what each slice reads (Q-571 (a)): a running
 * total's readings (steps, BD-40) give a day one reading, as `totalByDay` picks it (slice 3a);
 * the backlog's reads (slice 6) add an interval's minutes (`SPAN_FIELD`), entries kept by a
 * choice field's word (`choice`) and the hour by the end (`hourBy`). Two limits are left on purpose:
 * shortcut: a planned meal `leftOut` of the plan is still a previsto; with `dayFood` (slice 5).
 * shortcut: numbers only — a choice field only as `choice`'s filter, no yes / no field, no
 * relation tag (DT-12); when one is read.
 */
import Big from "big.js";
import { SEAL } from "../band/said";
import { countsRead, sleepRead } from "../band/which";
import type { Db } from "../db/db";
import {
  metric,
  type Filter,
  type MetricDefinition,
  type MetricEntry,
} from "../engines/metrics";
import {
  contains,
  daysOf,
  localParts,
  logicalDay,
  type IsoDate,
  type Over,
  type Window,
} from "../engines/time";
import { totalByDay } from "../engines/signals/level";
import { pairSides } from "../engines/training/sides";
import { pastState } from "../entries/timing";
import { lineTotals } from "../food/totals";
import { SLEEP_KINDS } from "../goals/read";
import type { Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { requestSchema, type ReadRequest } from "./request";
import {
  rowsOf,
  SET_FIELDS,
  SPAN_FIELD,
  windowOf,
  type EntryRow,
  type Rows,
} from "./rows";

/** A part's share of a point, as amounts (the ratio is rounded where it is drawn, DT-10). */
export type ReadPart = {
  key: string;
  name: string | null;
  done: string;
  planned: string;
};

export type ReadPoint = {
  /** The cut's days; per thing or per hour, the whole frame. */
  window: Window;
  thing?: { id: string; name: string | null };
  hour?: number;
  /** Unknown when no day of the cut holds a done entry of the types; never 0 for it (DT-03). */
  done: Over<string>;
  /** The previsti, apart: done + planned is the cut with the plan (DT-12). */
  planned: Over<string>;
  parts?: ReadPart[];
};

export type ReadAnswer =
  | {
      ok: true;
      /** One per field asked, in its order; `field: null` for a count of entries. */
      measures: { field: string | null; points: ReadPoint[] }[];
      /** The frame's days that hold a done entry of the types (MOD-41). */
      coverage: { have: number; of: number; missing: IsoDate[] };
    }
  | { ok: false; refused: "invalid"; detail: string };

export async function ask(db: Db, owner: Owner, request: unknown): Promise<ReadAnswer> {
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success)
    return {
      ok: false,
      refused: "invalid",
      detail: parsed.error.issues[0]?.message ?? "",
    };
  return answerOf(parsed.data, await rowsOf(db, owner, parsed.data));
}

/** What an entry gives to a measure, at the finest grain: its own numbers, or one of its lines. */
type Atom = {
  entry: EntryRow;
  status: EntryRow["status"];
  minute: number | undefined;
  line: { id: string; name: string } | null;
  thing: { id: string; name: string | null } | null;
  amounts: Record<string, string>;
};

/** The engine reads one source: every row is already of a type asked. */
const SOURCE = "entry";

/** Pure: the answer from a request's rows; `now` says which planned days are over. */
export function answerOf(
  req: ReadRequest,
  rows: Rows,
  now = new Date(),
): Extract<ReadAnswer, { ok: true }> {
  const atoms = atomsOf(rows, now, req.hourBy ?? "start");
  const days = atoms.map((a) => a.entry.day).sort();
  const w = windowOf(req.frame) ?? (days[0] ? { from: days[0], to: days.at(-1)! } : null);
  const logged = new Set(
    atoms.filter((a) => a.status === "done").map((a) => a.entry.day),
  );
  const all = w ? daysOf(w) : [];
  const coverage = {
    have: logged.size,
    of: all.length,
    missing: all.filter((d) => !logged.has(d)),
  };
  const fields = req.fields.length > 0 ? req.fields : [null];
  const entries = metricEntries(atoms, req.per === "thing");
  return {
    ok: true,
    measures: fields.map((field) => ({
      field,
      points: w ? pointsOf(req, field, atoms, entries, w) : [],
    })),
    coverage,
  };
}

/**
 * A running total's readings (steps, BD-40) are one number a day, never their sum: of a type's
 * done readings of a day, the one `totalByDay` picks keeps the field (`readNumberFields`' rule).
 * A device's day keeps the count `countsRead` gives, on the device's row.
 */
function oneReadingADay(entries: readonly EntryRow[], status: (e: EntryRow) => string) {
  const kinds = kindRegistry();
  const out = new Map(entries.map((e) => [e.id, e]));
  for (const kind of new Set(entries.map((e) => e.kind))) {
    if (!kinds.has(kind)) continue;
    for (const { key } of kinds.get(kind).fields.filter((f) => f.running)) {
      const read = entries.flatMap((e) =>
        e.kind === kind && status(e) === "done" && e.values[key] !== undefined
          ? [
              {
                day: e.day,
                n: Number(e.values[key]),
                at: e.startAt?.getTime() ?? null,
                band: bandOf(e),
                e,
              },
            ]
          : [],
      );
      const device = new Map(read.flatMap((r) => (r.band ? [[r.day, r.e]] : [])));
      const kept = new Set(
        totalByDay(read.filter((r) => !device.has(r.day))).map((r) => r.e.id),
      );
      for (const r of device.size ? totalByDay(countsRead(read)) : []) {
        const e = device.get(r.day);
        if (!e) continue;
        kept.add(e.id);
        out.set(e.id, { ...e, values: { ...e.values, [key]: String(r.n) } });
      }
      for (const { e } of read)
        if (!kept.has(e.id)) {
          const { [key]: _gone, ...values } = out.get(e.id)!.values;
          out.set(e.id, { ...out.get(e.id)!, values });
        }
    }
  }
  return entries.map((e) => out.get(e.id)!);
}

/** The band's text of a row (`band/said.ts`), when it is the band's. */
const bandOf = (e: EntryRow) => {
  const v = e.plain[SEAL];
  return typeof v === "string" ? v : undefined;
};

/** The done nights the band's stand for, or that stand for the band's: kept, not read. */
function nightsKept(
  entries: readonly EntryRow[],
  status: (e: EntryRow) => string,
): Set<string> {
  if (!entries.some((e) => bandOf(e) && e.startAt && e.endAt)) return new Set();
  const spans = entries.flatMap((e) =>
    e.startAt && e.endAt && status(e) === "done" && isSleepKind(e.kind)
      ? [{ id: e.id, start: e.startAt, end: e.endAt, band: bandOf(e) }]
      : [],
  );
  const read = new Set(sleepRead(spans).map((s) => s.id));
  return new Set(spans.flatMap((s) => (read.has(s.id) ? [] : [s.id])));
}
const isSleepKind = (kind: string) => (SLEEP_KINDS as readonly string[]).includes(kind);

function atomsOf(
  { entries: read, clock, pastPlanned }: Rows,
  now: Date,
  hourBy: "start" | "end",
): Atom[] {
  const today = logicalDay(now, clock);
  const status = (e: EntryRow) => pastState(e.status, e.day, today, pastPlanned);
  const kept = nightsKept(read, status);
  const entries = oneReadingADay(
    kept.size ? read.filter((e) => !kept.has(e.id)) : read,
    status,
  );
  return entries.flatMap((entry) => {
    // a planned a live entry fulfils leaves the day: the day shows what happened (`composeDay`)
    if (entry.fulfilled && entry.status === "planned") return [];
    const at = hourBy === "end" ? entry.endAt : entry.startAt;
    const base = {
      entry,
      // a planned whose day is over reads as his setting says (`readDays`, Q-406 (a))
      status: pastState(entry.status, entry.day, today, pastPlanned),
      minute: at ? localParts(at, clock.timeZone).minute : undefined,
    };
    const thing = entry.itemId ? { id: entry.itemId, name: entry.itemName } : null;
    return [
      {
        ...base,
        line: null,
        thing,
        amounts: { ...entry.values, ...setAmounts(entry), ...spanAmounts(entry) },
      },
      ...entry.lines.map((l) => ({
        ...base,
        line: { id: l.id, name: l.name },
        thing: l.itemId ? { id: l.itemId, name: l.name } : null,
        // the app's one formula for a line: value × quantity ÷ 100 × the entry's servings
        amounts: lineTotals([l], entry.values["servings"] ?? null),
      })),
    ];
  });
}

/** `SET_FIELDS`: the working sets done (a pair sx · dx is one, TR-13) and their reps × load. */
function setAmounts(entry: EntryRow): Record<string, string> {
  if (entry.sets.length === 0) return {};
  const work = pairSides(entry.sets).filter(
    (s) => s.done && !s.warmup && s.reps !== null,
  );
  const kg = work.reduce(
    (a, s) => a.plus(new Big(s.reps!).times(s.loadKg ?? 0)),
    new Big(0),
  );
  return { [SET_FIELDS[0]]: String(work.length), [SET_FIELDS[1]]: kg.toString() };
}

/** `SPAN_FIELD`: an interval's minutes, start to end, never below 0 (`readMinutes`' rule). */
function spanAmounts(entry: EntryRow): Record<string, string> {
  if (!entry.startAt || !entry.endAt) return {};
  const ms = Math.max(0, entry.endAt.getTime() - entry.startAt.getTime());
  return { [SPAN_FIELD]: new Big(ms).div(60_000).toString() };
}

const add = (a: string | undefined, b: string) => new Big(a ?? 0).plus(b).toString();

/** The engine's entries: one an entry, its atoms added up; cut per thing, one an entry's thing. */
function metricEntries(atoms: readonly Atom[], perThing: boolean): MetricEntry[] {
  const out = new Map<string, MetricEntry & { values: Record<string, string> }>();
  for (const a of atoms) {
    const item = perThing ? a.thing?.id : (a.entry.itemId ?? undefined);
    const id = perThing ? `${a.entry.id} ${item ?? ""}` : a.entry.id;
    const e = out.get(id) ?? {
      id,
      kind: SOURCE,
      day: a.entry.day,
      minute: a.minute,
      status: a.status,
      values: {},
      ...(item ? { item } : {}),
    };
    for (const [f, v] of Object.entries(a.amounts)) e.values[f] = add(e.values[f], v);
    out.set(id, e);
  }
  return [...out.values()];
}

const hourOf = (h: number) => ({ minutes: { from: h * 60, to: h * 60 + 59 } });

function pointsOf(
  req: ReadRequest,
  field: string | null,
  atoms: readonly Atom[],
  entries: readonly MetricEntry[],
  w: Window,
): ReadPoint[] {
  type Per = MetricDefinition["per"];
  const value = (status: "done" | "planned", cut: Filter, per: Per) =>
    metric(
      entries,
      {
        source: { kind: SOURCE, ...(field ? { field } : {}) },
        filter: { ...cut, status: [status] },
        aggregate: req.aggregate,
        per,
      },
      w,
    );
  const both = (cut: Filter, per: Per = "window") => {
    const planned = value("planned", cut, per);
    return value("done", cut, per).map((p, i) => ({
      window: p.window,
      done: p.value,
      planned: planned[i]!.value,
    }));
  };
  const counted = atoms.filter((a) => a.status !== "skipped");
  let points: ReadPoint[];
  if (req.per === "thing") {
    const things = new Map(
      counted.flatMap((a) => (a.thing ? [[a.thing.id, a.thing]] : [])),
    );
    points = [...things.values()].map((thing) => ({
      ...both({ item: thing.id })[0]!,
      thing,
    }));
  } else if (req.per === "hour")
    points = Array.from({ length: 24 }, (_, hour) => ({
      ...both(hourOf(hour))[0]!,
      hour,
    }));
  else points = both({}, req.per === "frame" ? "window" : req.per);
  const by = req.parts;
  if (!by) return points;
  return points.map((p) => ({
    ...p,
    parts: partsOf(
      counted.filter(
        (a) =>
          contains(p.window, a.entry.day) &&
          (!p.thing || a.thing?.id === p.thing.id) &&
          (p.hour === undefined ||
            (a.minute !== undefined && Math.floor(a.minute / 60) === p.hour)),
      ),
      by,
      field,
    ),
  }));
}

/** Which part an atom is of (`PARTS`), and the name that part is read by. */
const PART_OF: Record<
  NonNullable<ReadRequest["parts"]>,
  (a: Atom) => [string, string | null]
> = {
  entry: (a) => [a.entry.parentId ?? a.entry.id, null],
  meal: (a) => [a.entry.id, null],
  exercise: (a) => [a.entry.itemId ?? a.entry.id, a.entry.itemName],
  line: (a) => [a.line?.id ?? a.entry.id, a.line?.name ?? null],
};

/**
 * A point's parts, added up here and not by the engine: a sum's amounts, or a count's entries
 * once each. That they sum to the engine's whole exactly is the door's property (DT-10, MOD-61).
 */
function partsOf(
  atoms: readonly Atom[],
  by: NonNullable<ReadRequest["parts"]>,
  field: string | null,
): ReadPart[] {
  const parts = new Map<string, ReadPart>();
  const seen = new Set<string>();
  for (const a of atoms) {
    const [key, name] = PART_OF[by](a);
    const amount = field ? a.amounts[field] : seen.has(a.entry.id) ? undefined : "1";
    if (amount === undefined) continue;
    seen.add(a.entry.id);
    const part = parts.get(key) ?? { key, name, done: "0", planned: "0" };
    const status = a.status as "done" | "planned";
    parts.set(key, { ...part, [status]: add(part[status], amount) });
  }
  return [...parts.values()];
}
