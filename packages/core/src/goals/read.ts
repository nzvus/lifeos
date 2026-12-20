/**
 * core/goals/read.ts — the goals in force on a day (a goal changes from a
 * day on: the latest since that day, per metric) and the numbers their
 * progress reads: one field of one kind's done entries, by day, and a
 * kind's intervals (the nights a sleep score compares).
 */
import { and, eq, gte, isNull, lte } from "drizzle-orm";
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
    only: { status: ["done"] },
    columns: ["day", "startAt", "values"],
  });
  const fieldsOf = kindRegistry().get(kind).fields;
  return Object.fromEntries(
    fields.map((field) => {
      const read = rows.flatMap((r) =>
        r.values[field] === undefined
          ? []
          : [
              {
                day: r.day,
                n: Number(r.values[field]),
                at: r.startAt?.getTime() ?? null,
              },
            ],
      );
      const bare = ({ day, n }: (typeof read)[number]) => ({ day, n });
      // a running total's readings (steps, BD-40) are one number a day: never one row each
      const running = fieldsOf.some((f) => f.key === field && f.running);
      return [field, (running ? totalByDay(read) : read).map(bare)];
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

/** Done intervals of one kind or several, from `from` to `to`, start and end only (sleep pieces). */
export async function readSpans(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<{ day: IsoDate; start: Date; end: Date }[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: typeof kind === "string" ? [kind] : kind,
    frame: { from, to },
    fields: [],
    only: { status: ["done"] },
    columns: ["day", "startAt", "endAt"],
  });
  return rows.flatMap((r) =>
    r.startAt && r.endAt ? [{ day: r.day, start: r.startAt, end: r.endAt }] : [],
  );
}
