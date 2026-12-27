/**
 * core/plans/read.ts — the input of `dayPlans` for a range of days: the live cicli with their
 * steps (a step without a label named by its items), their skips and overrides, and the
 * sessions done since the earliest ciclo began (PL-30…33). A step's item is a blocco «nel ciclo»
 * (Q-18 (a)) or, until his steps are carried, a routine: a blocco's objects are the step's keys
 * (a session of its routine counts, PL-31) and its id goes with the step to the Piano of the day.
 * The blocchi are `day-blocks.ts`.
 * Narrow columns only (Neon bills the bytes): ids, names, days, positions.
 */
import {
  and,
  eq,
  gte,
  inArray,
  isNull,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  cycleSteps,
  decisions,
  entries,
} from "../db/schema";
import type { Occurrence } from "../engines/planning";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import {
  cycleIds,
  headParts,
  headsFrom,
  inCycleRows,
  readCycles,
  type CycleHead,
} from "./cycles-repo";
import { among } from "./items";
import { dayPlans, type DayPlan, type PlanCycle } from "./plan";

type Ids = readonly string[] | SQLWrapper;
type Reader = Pick<Db, "select">;

const stepsAsked = (db: Reader, owner: Owner, cycles: Ids) =>
  db
    .select({
      id: cycleSteps.id,
      cycleId: cycleSteps.cycleId,
      position: cycleSteps.position,
      label: cycleSteps.label,
    })
    .from(cycleSteps)
    .where(and(ownedBy(cycleSteps, owner), among(cycleSteps.cycleId, cycles)));

const stepItemsAsked = (db: Reader, owner: Owner, cycles: Ids) =>
  db
    .select({ stepId: cycleStepItems.stepId, itemId: cycleStepItems.itemId })
    .from(cycleStepItems)
    .innerJoin(cycleSteps, eq(cycleSteps.id, cycleStepItems.stepId))
    .where(and(ownedBy(cycleStepItems, owner), among(cycleSteps.cycleId, cycles)))
    .orderBy(cycleStepItems.stepId, cycleStepItems.position);

/** A step without a label is named by what it holds (v1's programs: «Pull», «Legs»…). */
const namesAsked = (db: Reader, owner: Owner, items: Ids) =>
  db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, owner), among(catalogItems.id, items)));

/** A blocco's objects, in order: what a session must carry to count for its step (PL-31). */
const holdsAsked = (db: Reader, owner: Owner, blocks: Ids) =>
  db
    .select({ itemId: catalogParts.itemId, partItemId: catalogParts.partItemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, owner), among(catalogParts.itemId, blocks)))
    .orderBy(catalogParts.itemId, catalogParts.position);

const decisionsAsked = (db: Reader, owner: Owner, cycles: Ids) =>
  db
    .select({
      kind: decisions.kind,
      day: decisions.day,
      key: decisions.key,
      payload: decisions.payload,
    })
    .from(decisions)
    .where(
      and(
        ownedBy(decisions, owner),
        inArray(decisions.kind, ["cycle_skip", "cycle_override"]),
        among(decisions.key, cycles),
      ),
    );

/** What `dayPlansFrom` reads, whatever the days, for one statement (`db/together.ts`). */
export function cycleParts(db: Reader, owner: Owner) {
  const ids = cycleIds(db, owner, true);
  const idsOf = (rows: SQLWrapper) => sql`(select id from ${rows} as one)`;
  const held = sql`(select item_id from ${stepItemsAsked(db, owner, ids)} as one)`;
  // the first day any of them says: compared as text, a value that is no day breaks nothing
  const since = sql`(select min(${catalogValues.text}) from ${catalogValues}
    where ${ownedBy(catalogValues, owner)} and ${catalogValues.field} = 'start'
      and ${catalogValues.text} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and ${inArray(catalogValues.itemId, ids)})`;
  const sessions = sessionsAsked(db, owner, sql`${entries.day}::text >= ${since}`);
  return {
    ...headParts(db, owner, true),
    steps: stepsAsked(db, owner, ids),
    stepItems: stepItemsAsked(db, owner, ids),
    stepNames: namesAsked(db, owner, held),
    inCycle: inCycleRows(db, owner, { ids: held }),
    inCycleHolds: holdsAsked(db, owner, idsOf(inCycleRows(db, owner, { ids: held }))),
    cycleDecisions: decisionsAsked(db, owner, sql`(select id::text from ${ids} as one)`),
    sessions,
    sessionHolds: sessionHoldsAsked(db, owner, idsOf(sessions)),
  };
}
export type CycleRows = {
  [K in keyof ReturnType<typeof cycleParts>]: Awaited<ReturnType<typeof cycleParts>[K]>;
};

/**
 * The same rows step by step, each asked by the ids the one before gave: an answer a device
 * remembers then stands till one of its own tables is written (`app/device/memory.ts`).
 */
export async function readDayPlans(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  today: IsoDate,
): Promise<Map<IsoDate, DayPlan>> {
  const live = (await readCycles(db, owner, { live: true })).flatMap((c) =>
    c.start !== null && c.start <= to ? [{ ...c, start: c.start }] : [],
  );
  if (live.length === 0) return dayPlansOf([], null, from, to, today);
  const ids = live.map((c) => c.id);
  const earliest = live.reduce((a, c) => (c.start < a ? c.start : a), live[0]!.start);
  const [steps, stepItems, cycleDecisions, sessions] = await Promise.all([
    stepsAsked(db, owner, ids),
    stepItemsAsked(db, owner, ids),
    decisionsAsked(db, owner, ids),
    readSessionKeys(db, owner, earliest),
  ]);
  const held = [...new Set(stepItems.map((i) => i.itemId))];
  const stepNames = held.length ? await namesAsked(db, owner, held) : [];
  const inCycle = held.length ? await inCycleRows(db, owner, { ids: held }) : [];
  const inCycleHolds = inCycle.length
    ? await holdsAsked(
        db,
        owner,
        inCycle.map((b) => b.id),
      )
    : [];
  const rows = { steps, stepItems, stepNames, inCycle, inCycleHolds, cycleDecisions };
  return dayPlansOf(live, { ...rows, done: sessions }, from, to, today);
}

/** The cicli's steps of the days from…to, of the rows of one statement. */
export const dayPlansFrom = (
  rows: CycleRows,
  from: IsoDate,
  to: IsoDate,
  today: IsoDate,
): Map<IsoDate, DayPlan> =>
  dayPlansOf(headsFrom(rows), { ...rows, done: sessionsFrom(rows) }, from, to, today);

function dayPlansOf(
  cycles: readonly CycleHead[],
  rows:
    | (Omit<CycleRows, "cycles" | "cycleValues" | "sessions" | "sessionHolds"> & {
        done: Occurrence[];
      })
    | null,
  from: IsoDate,
  to: IsoDate,
  today: IsoDate,
): Map<IsoDate, DayPlan> {
  const live = cycles.filter((c) => c.start !== null && c.start <= to);
  const { steps = [], stepItems: items = [] } = rows ?? {};
  const itemNames = new Map(rows?.stepNames.map((r) => [r.id, r.name] as const));
  const blockIds = new Set(rows?.inCycle.map((r) => r.id));
  const partsOf = new Map<string, string[]>();
  for (const r of rows?.inCycleHolds ?? [])
    partsOf.set(r.itemId, [...(partsOf.get(r.itemId) ?? []), r.partItemId]);
  const held = new Map<string, string[]>();
  for (const i of items) held.set(i.stepId, [...(held.get(i.stepId) ?? []), i.itemId]);
  const keysOf = (stepId: string) => [
    ...new Set(
      (held.get(stepId) ?? []).flatMap((id) =>
        blockIds.has(id) ? (partsOf.get(id) ?? []) : [id],
      ),
    ),
  ];
  const blocksOf = (stepId: string) =>
    (held.get(stepId) ?? []).filter((id) => blockIds.has(id));
  const labelOf = (s: { id: string; label: string }) =>
    s.label ||
    (held.get(s.id) ?? [])
      .map((k) => itemNames.get(k))
      .filter(Boolean)
      .join(" + ");
  const planCycles: PlanCycle[] = live.map((c) => ({
    id: c.id,
    name: c.name,
    start: c.start!,
    advance: c.advance,
    onSkip: c.onSkip,
    steps: steps
      .filter((s) => s.cycleId === c.id)
      .map((s) => ({
        position: s.position,
        keys: keysOf(s.id),
        label: labelOf(s),
      })),
    blocksAt: new Map(
      steps.filter((s) => s.cycleId === c.id).map((s) => [s.position, blocksOf(s.id)]),
    ),
  }));
  const overrides = new Map<string, { day: IsoDate; position: number | null }[]>();
  const skips = new Map<string, IsoDate[]>();
  const times = new Map<string, { day: IsoDate; at: Record<string, number> }[]>();
  for (const d of rows?.cycleDecisions ?? []) {
    if (d.kind === "cycle_skip") skips.set(d.key, [...(skips.get(d.key) ?? []), d.day]);
    else {
      // One row per day: the step chosen by hand («position», null a rest) and/or the time
      // of «Sposta questa volta» per line («at»); a row with only a time keeps the ciclo's step.
      const p = (d.payload ?? {}) as Record<string, unknown>;
      if ("position" in p)
        overrides.set(d.key, [
          ...(overrides.get(d.key) ?? []),
          {
            day: d.day,
            position: typeof p["position"] === "number" ? p["position"] : null,
          },
        ]);
      const at = p["at"];
      if (at && typeof at === "object")
        times.set(d.key, [
          ...(times.get(d.key) ?? []),
          {
            day: d.day,
            at: Object.fromEntries(
              Object.entries(at).filter(
                (e): e is [string, number] => typeof e[1] === "number",
              ),
            ),
          },
        ]);
    }
  }
  return dayPlans({
    today,
    from,
    to,
    cycles: planCycles,
    done: rows?.done ?? [],
    overrides,
    skips,
    times,
  });
}

/** Each done session since `from` as an occurrence: its routine and its exercises. */
export async function readSessionKeys(
  db: Db,
  owner: Owner,
  from: IsoDate,
): Promise<Occurrence[]> {
  const sessions = await sessionsAsked(db, owner, gte(entries.day, from));
  if (sessions.length === 0) return [];
  const ids = sessions.map((r) => r.id);
  return sessionsFrom({
    sessions,
    sessionHolds: await sessionHoldsAsked(db, owner, ids),
  });
}

/** The done sessions of some days: no order, a device would ask again at each new hour. */
const sessionsAsked = (db: Reader, owner: Owner, days: SQL) =>
  db
    .select({ id: entries.id, day: entries.day, itemId: entries.itemId })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session"),
        eq(entries.status, "done"),
        days,
        isNull(entries.deletedAt),
      ),
    );

const sessionHoldsAsked = (db: Reader, owner: Owner, sessions: Ids) =>
  db
    .select({ parentId: entries.parentId, itemId: entries.itemId })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        among(entries.parentId, sessions),
        isNull(entries.deletedAt),
      ),
    );

function sessionsFrom({
  sessions,
  sessionHolds,
}: Pick<CycleRows, "sessions" | "sessionHolds">): Occurrence[] {
  const byParent = new Map<string, string[]>();
  for (const c of sessionHolds)
    if (c.parentId && c.itemId)
      byParent.set(c.parentId, [...(byParent.get(c.parentId) ?? []), c.itemId]);
  return sessions.map((r) => ({
    day: r.day,
    keys: [...(r.itemId ? [r.itemId] : []), ...(byParent.get(r.id) ?? [])],
  }));
}
