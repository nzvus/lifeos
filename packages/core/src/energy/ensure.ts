/**
 * core/energy/ensure.ts — a week's automatic targets, made on the first
 * open of a day in it, this week's or a past one's from the data before it
 * (dossiers/targets.md §9: estimated continuously, changed weekly, no
 * «accept»). When Monday has no `week_targets`, E4 runs over the
 * 56 days before it and the result is stored as that week's decision; every
 * later open reads the one row. «Ricalcola» drops an automatic week and makes
 * it again (a past day edited, a weigh-in added late). A v1 check-in, or a
 * day the person fixed, is never replaced.
 *
 * A row that sets targets also keeps «Valore per euro»'s reference for each of its days
 * (`payload.valueRef`; W-286, ADR-0068), given once by the first page that has read the foods
 * (`fillValueRefs`): a price changed later moves no voto of a day eaten.
 */
import { and, eq, or, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import { decisions } from "../db/schema";
import { addDays, isoWeekday, type DayClock, type IsoDate } from "../engines/time";
import {
  readDayTargets,
  readLackingRefs,
  type FoodTargets,
  type LackingRef,
} from "../day/targets";
import type { Body } from "../day/read";
import { mainGoal } from "../goals/food";
import { inForce, readGoalRows, type GoalRow } from "../goals/read";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";
import { weekCostsReader } from "./costs";
import { readEnergyRows } from "./read";
import { WINDOW_DAYS, weekEnergy, type WeekEnergy } from "./week";

export const mondayOf = (day: IsoDate) => addDays(day, 1 - isoWeekday(day));

const thisWeek = (monday: IsoDate) =>
  and(
    eq(decisions.kind, "week_targets"),
    eq(decisions.day, monday),
    eq(decisions.key, ""),
  )!;

async function weekRow(db: Db, owner: Owner, monday: IsoDate) {
  const [row] = await db
    .select({ payload: decisions.payload })
    .from(decisions)
    .where(and(ownedBy(decisions, owner), thisWeek(monday)));
  return row ?? null;
}

/** E4 over the 56 days before Monday (a read); null when it has too little to go on. */
async function makeWeek(
  db: Db,
  owner: Owner,
  monday: IsoDate,
  clock: DayClock,
  goalRows?: Promise<GoalRow[]>,
  body?: Body,
): Promise<WeekEnergy | null> {
  const to = addDays(monday, -1);
  const from = addDays(monday, -WINDOW_DAYS);
  const [rows, goals] = await Promise.all([
    readEnergyRows(db, owner, from, to, body),
    goalRows ?? readGoalRows(db, owner),
  ]);
  // the main goal in force on Monday sets the week's pace (E5)
  const goal = mainGoal(inForce(goals, monday));
  return weekEnergy(rows, { from, to, today: monday, clock, goal });
}

/** The week as E4 made it, stored as it is (its fields are E4's, `WeekEnergy`). */
const weekPayload = z.record(z.string(), z.unknown());
const weekRowOf = (monday: IsoDate, payload: Record<string, unknown>) => ({
  kind: "week_targets" as const,
  day: monday,
  key: "",
  payload,
});

/**
 * Stores `week` as Monday's automatic decision when the week has none; a week already there
 * stays (a v1 check-in, a day he fixed, another page that made it first). A verb (PAT-24).
 */
export const ensureWeekTargetsVerb = defineVerb({
  name: "ensureWeekTargets",
  once: true, // one row: no transaction (Q-577 (a))
  input: z.object({ monday: isoDay, week: weekPayload }),
  write: async (w, { monday, week }) => {
    await w.add(decisions, [weekRowOf(monday, week)], { orNothing: true });
  },
});

/**
 * Gives each named row its days' `valueRef`, the first its own day's. Only a row that has none,
 * judged in the write itself once the row is held: of two servers the second writes nothing, so a
 * number stored is never replaced; no other key, no other row. One statement. A verb (PAT-24).
 */
export const fillValueRefsVerb = defineVerb({
  name: "fillValueRefs",
  input: z.object({
    rows: z
      .array(
        z.object({
          kind: z.enum(["week_targets", "day_targets"]),
          day: isoDay,
          refs: z.array(z.number().positive()).min(1).max(7),
        }),
      )
      .min(1),
  }),
  write: async (w, { rows }) => {
    const named = rows.map((r) =>
      and(eq(decisions.kind, r.kind), eq(decisions.day, r.day), eq(decisions.key, "")),
    );
    const refs = JSON.stringify(
      Object.fromEntries(rows.map((r) => [`${r.kind} ${r.day}`, r.refs])),
    );
    await w.changeLater(
      decisions,
      and(or(...named), sql`${decisions.payload}->'valueRef' is null`)!,
      {
        payload: sql`${decisions.payload} || jsonb_build_object('valueRef',
          ${refs}::jsonb -> (${decisions.kind} || ' ' || ${decisions.day}::text))`,
      },
    );
  },
});

/**
 * The rows a page found with no `valueRef` (`readRangeDecisions` `lacking`) given it, by
 * `refOf`, the page's own reference on a day's targets; and with them every other row of the
 * person's that lacks it, so one opening closes the whole past, not only the days it shows. Each
 * new week lacks it once: a past row left without (its week made by a page with no foods) is
 * caught by then. No statement when the page found none, nor while the number cannot be known
 * (fewer than five foods priced). A failure is no page's: the page has judged with the live
 * number, and the next one tries again.
 */
export async function fillValueRefs(
  db: Db,
  owner: Owner,
  lacking: readonly LackingRef[],
  refOf: (targets: FoodTargets) => number | undefined,
  today: IsoDate,
  // the page's own read of the goal rows, when it has one (PRD-31)
  goalRows?: Promise<GoalRow[]>,
): Promise<void> {
  const given = (some: readonly LackingRef[]) =>
    some.flatMap(({ kind, day, days }) => {
      const refs = days.flatMap((t) => refOf(t) ?? []);
      return refs.length === days.length ? [{ kind, day, refs }] : [];
    });
  const mine = given(lacking);
  if (!mine.length) return;
  try {
    const costs = weekCostsReader(db, owner, today);
    const every = await readLackingRefs(db, owner, costs, goalRows);
    // a row the page read keeps the targets the page judged it by
    const read = new Set(lacking.map((r) => `${r.kind} ${r.day}`));
    const others = every.filter((r) => !read.has(`${r.kind} ${r.day}`));
    const rows = [...mine, ...given(others)];
    await call(db, owner, fillValueRefsVerb, { rows });
  } catch (e) {
    // its code alone: the message holds the statement's values
    console.error("[valueRef] not stored:", pgError(e)?.code ?? (e as Error).name);
  }
}

/**
 * «Ricalcola»: Monday's automatic decision replaced by `week` (none when null), its `valueRef`
 * kept; a week that is not automatic (a v1 check-in) is never dropped nor replaced. Answers the
 * payload stored, null when it stored none. A verb (PAT-24).
 */
export const recomputeWeekTargetsVerb = defineVerb({
  name: "recomputeWeekTargets",
  input: z.object({ monday: isoDay, week: weekPayload.nullable() }),
  write: async (w, { monday, week }) => {
    const auto = and(thisWeek(monday), sql`${decisions.payload}->>'source' = 'auto'`)!;
    const [old] = await w.db
      .select({ payload: decisions.payload })
      .from(decisions)
      .where(and(ownedBy(decisions, w.owner), auto))
      .for("update");
    await w.drop(decisions, auto);
    if (!week) return null;
    const { valueRef } = (old?.payload ?? {}) as Record<string, unknown>;
    const kept = valueRef === undefined ? week : { ...week, valueRef };
    const [row] = await w.add(decisions, [weekRowOf(monday, kept)], { orNothing: true });
    return (row?.payload ?? null) as Record<string, unknown> | null;
  },
});

/** Makes the automatic decision of `day`'s week when it is missing; returns what is stored, or null. */
export async function ensureWeekTargets(
  db: Db,
  owner: Owner,
  day: IsoDate,
  clock: DayClock,
  // the page's own read of the goal rows, when it has one (PRD-31)
  goalRows?: Promise<GoalRow[]>,
  // his body as the page's clock row read it (`readClock`): no read of the settings (5e)
  body?: Body,
): Promise<WeekEnergy | Record<string, unknown> | null> {
  const monday = mondayOf(day);
  // a page that finds its week reads one row and opens no transaction: the door only to write
  const existing = await weekRow(db, owner, monday);
  if (existing) return existing.payload as Record<string, unknown>;
  const energy = await makeWeek(db, owner, monday, clock, goalRows, body);
  if (!energy) return null;
  await call(db, owner, ensureWeekTargetsVerb, { monday, week: energy });
  return energy;
}

/** Drops this week's automatic decision (never a v1 check-in) and makes it again. */
export async function recomputeWeekTargets(
  db: Db,
  owner: Owner,
  today: IsoDate,
  clock: DayClock,
): Promise<WeekEnergy | Record<string, unknown> | null> {
  const monday = mondayOf(today);
  const existing = await weekRow(db, owner, monday);
  if (existing && (existing.payload as Record<string, unknown>)["source"] !== "auto")
    return existing.payload as Record<string, unknown>;
  const energy = await makeWeek(db, owner, monday, clock);
  return (
    (await call(db, owner, recomputeWeekTargetsVerb, { monday, week: energy })) ?? energy
  );
}

/**
 * A day's targets on a page that is not Today (the meal composer, an entry's
 * page): its week made first when missing, then the decisions and the food
 * goals, as Today reads them. His goal rows are read once, for the week when it is made and
 * for the day (PRD-31; read-door 5c).
 */
export async function readTargetsFor(
  db: Db,
  owner: Owner,
  day: IsoDate,
  today: IsoDate,
  clock: DayClock,
  // his body as the page's clock row read it (`readClock`): no read of the settings (5e)
  body?: Body,
): Promise<FoodTargets | null> {
  const goalRows = readGoalRows(db, owner);
  if (day <= today) await ensureWeekTargets(db, owner, day, clock, goalRows, body);
  return readDayTargets(db, owner, day, weekCostsReader(db, owner, today), goalRows);
}
