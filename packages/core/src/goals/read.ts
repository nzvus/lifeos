/**
 * core/goals/read.ts — the goals in force on a day (a goal changes from a
 * day on: the latest since that day, per metric) and the numbers their
 * progress reads: one field of one kind's done entries, by day, and a
 * kind's intervals (the nights a sleep score compares).
 */
import { and, eq, gte, isNull, lte } from "drizzle-orm";
import { SEAL } from "../band/said";
import { countsRead, sleepRead } from "../band/which";
import type { Db } from "../db/db";
import { entries, entryValues, goals } from "../db/schema";
import { totalByDay } from "../engines/signals";
import type { IsoDate } from "../engines/time";
import { kindRegistry } from "../kinds";
import { ownedBy, type Owner } from "../identity/owner";
import { entryRows } from "../read/rows";

export type Goal = {
  id: string;
  /** "weight", "weightRatePctWeek", "steps", "study"…: what it measures. */
  source: string;
  metric: Record<string, unknown>;
  target: "at_least" | "at_most" | "range" | "reach";
  value: number | null;
  low: number | null;
  high: number | null;
  by: IsoDate | null;
  since: IsoDate;
};

const num = (x: string | null) => (x === null ? null : Number(x));

export type GoalRow = Goal & { until: IsoDate | null };

/** Pure: per metric, the goal started last on or before `day`, still open. */
export function inForce(all: readonly GoalRow[], day: IsoDate): Goal[] {
  const latest = new Map<string, GoalRow>();
  for (const g of all)
    if (g.since <= day && (latest.get(g.source)?.since ?? "") <= g.since)
      latest.set(g.source, g);
  return [...latest.values()]
    .filter((g) => !g.until || g.until >= day)
    .map(({ until: _until, ...g }) => g);
}

/** All his goal rows, every day's (a goal changes from a day on: `inForce` picks the day's). */
export async function readGoalRows(db: Db, owner: Owner): Promise<GoalRow[]> {
  const rows = await db.select().from(goals).where(ownedBy(goals, owner));
  return rows.map((r) => {
    const metric = (r.metric ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      source: typeof metric["source"] === "string" ? metric["source"] : "?",
      metric,
      target: r.target,
      value: num(r.value),
      low: num(r.low),
      high: num(r.high),
      by: r.byDate,
      since: r.sinceDay,
      until: r.untilDay,
    };
  });
}

export async function readGoals(db: Db, owner: Owner, day: IsoDate): Promise<Goal[]> {
  return inForce(await readGoalRows(db, owner), day);
}

/** One numeric field of a kind's done entries from `from` to `to`, with their day. */
export async function readNumbers(
  db: Db,
  owner: Owner,
  kind: string,
  field: string,
  from: IsoDate,
  to: IsoDate,
): Promise<{ day: IsoDate; n: number }[]> {
  return (await readNumberFields(db, owner, kind, [field], from, to))[field] ?? [];
}

/** Several numeric fields of a kind's done entries in one read (the weight and the waist of the
 * weigh-ins: the page's reads only shrink, PRD-31), each field its own list. */
export async function readNumberFields(
  db: Db,
  owner: Owner,
  kind: string,
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<Record<string, { day: IsoDate; n: number }[]>> {
  const { entries: rows } = await entryRows(db, owner, {
    types: [kind],
    frame: { from, to },
    fields,
    ...(runs(kind) ? { plain: [SEAL] } : {}),
    only: { status: ["done"] },
    columns: ["day", "startAt", "values", ...(runs(kind) ? (["plain"] as const) : [])],
  });
  return numberFieldsOf(kind, fields, rows);
}

/** One numeric field of each kind's done entries from `from` to `to`, every kind in one read
 * (the day's grown boxes, read-door 5c): `fieldOf` names each kind's field; a kind with none
 * asked reads nothing. Each list as `readNumbers` gives it. */
export async function readNumbersByKind(
  db: Db,
  owner: Owner,
  fieldOf: ReadonlyMap<string, string>,
  from: IsoDate,
  to: IsoDate,
): Promise<Map<string, { day: IsoDate; n: number }[]>> {
  if (fieldOf.size === 0) return new Map();
  const running = [...fieldOf.keys()].filter(runs);
  const { entries: rows } = await entryRows(db, owner, {
    types: [...fieldOf.keys()],
    frame: { from, to },
    fields: [...new Set(fieldOf.values())],
    ...(running.length ? { plain: [SEAL], for: { plain: running } } : {}),
    only: { status: ["done"] },
    columns: [
      "kind",
      "day",
      "startAt",
      "values",
      ...(running.length ? (["plain"] as const) : []),
    ],
  });
  return new Map(
    [...fieldOf].map(([kind, field]) => [
      kind,
      numberFieldsOf(
        kind,
        [field],
        rows.filter((r) => r.kind === kind),
      )[field] ?? [],
    ]),
  );
}

/** Whether a kind counts through the day (steps, BD-40): a device may have written its day. */
const runs = (kind: string) =>
  kindRegistry().has(kind) &&
  kindRegistry()
    .get(kind)
    .fields.some((f) => f.running);

/** `readNumberFields`' answer from one kind's rows, in their order (the door's day · start · id).
 * Pure: a read of several kinds hands each its own rows (read-door 5c). */
export function numberFieldsOf(
  kind: string,
  fields: readonly string[],
  rows: readonly {
    day: IsoDate;
    startAt: Date | null;
    values: Record<string, string>;
    /** Its text of a device's (`SEAL`), for a running total. */
    plain?: Record<string, string | boolean>;
  }[],
): Record<string, { day: IsoDate; n: number }[]> {
  const fieldsOf = kindRegistry().get(kind).fields;
  return Object.fromEntries(
    fields.map((field) => {
      const running = fieldsOf.some((f) => f.key === field && f.running);
      const read = rows.flatMap((r) =>
        r.values[field] === undefined
          ? []
          : [
              {
                day: r.day,
                n: Number(r.values[field]),
                at: r.startAt?.getTime() ?? null,
                ...(running && r.plain?.[SEAL] ? { band: String(r.plain[SEAL]) } : {}),
              },
            ],
      );
      const bare = ({ day, n }: (typeof read)[number]) => ({ day, n });
      // a running total's readings (steps, BD-40) are one number a day: never one row each
      return [field, (running ? totalByDay(countsRead(read)) : read).map(bare)];
    }),
  );
}

/** `readNumberFields`' answer from `from` on, each list in its order: a page that read a wider
 * frame once for two needs hands the narrower one its own (read-door 5b). Pure. */
export function numbersFrom<T extends { day: IsoDate }>(
  fields: Readonly<Record<string, readonly T[]>>,
  from: IsoDate,
): Record<string, T[]> {
  return Object.fromEntries(
    Object.entries(fields).map(([field, list]) => [
      field,
      list.filter((r) => r.day >= from),
    ]),
  );
}

/** Minutes of a kind's done intervals whose choice field is `text`, from `from` to `to`. */
export async function readMinutes(
  db: Db,
  owner: Owner,
  kind: string,
  field: string,
  text: string,
  from: IsoDate,
  to: IsoDate,
): Promise<number> {
  const rows = await db
    .select({ startAt: entries.startAt, endAt: entries.endAt })
    .from(entries)
    .innerJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.userId, entries.userId)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
        eq(entryValues.field, field),
        eq(entryValues.text, text),
      ),
    );
  return rows.reduce(
    (m, r) =>
      r.startAt && r.endAt
        ? m + Math.max(0, (r.endAt.getTime() - r.startAt.getTime()) / 60000)
        : m,
    0,
  );
}

/** The kinds a night is rebuilt from (dossiers/sleep.md): a nap near the night joins it. */
export const SLEEP_KINDS = ["sleep", "nap"] as const;

/** A span of sleep; `band`: the band's text of its row, on a row of the band's only. */
export type Span = { day: IsoDate; start: Date; end: Date; band?: string };

/** Done intervals of one kind or several, from `from` to `to`, start and end only (sleep pieces);
 * a night both typed and the band's is one of the two (`sleepRead`). */
export async function readSpans(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<Span[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: typeof kind === "string" ? [kind] : kind,
    frame: { from, to },
    fields: [],
    plain: [SEAL],
    only: { status: ["done"] },
    columns: ["day", "startAt", "endAt", "plain"],
  });
  return spansOf(rows);
}

/** `readSpans`' answer from rows read elsewhere (a day read's `also`, read-door 4 and 5d):
 * those with both ends, in their order (the door's day · start · id). Pure. */
export function spansOf(
  rows: readonly {
    day: IsoDate;
    startAt: Date | null;
    endAt: Date | null;
    plain?: Record<string, string | boolean>;
  }[],
): Span[] {
  const all = rows.flatMap((r): Span[] => {
    const band = r.plain?.[SEAL];
    return r.startAt && r.endAt
      ? [
          {
            day: r.day,
            start: r.startAt,
            end: r.endAt,
            ...(band ? { band: String(band) } : {}),
          },
        ]
      : [];
  });
  return [...sleepRead(all)];
}
