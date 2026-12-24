/**
 * core/energy/ensure.ts — a week's automatic targets, made on the first
 * open of a day in it, this week's or a past one's from the data before it
 * (dossiers/targets.md §9: estimated continuously, changed weekly, no
 * «accept»). When Monday has no `week_targets`, E4 runs over the
 * 56 days before it and the result is stored as that week's decision; every
 * later open reads the one row. «Ricalcola» drops an automatic week and makes
 * it again (a past day edited, a weigh-in added late). A v1 check-in, or a
 * day the person fixed, is never replaced.
 */
import { and, eq, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { decisions } from "../db/schema";
import type { GoalKind } from "../engines/targets";
import { addDays, isoWeekday, type DayClock, type IsoDate } from "../engines/time";
import { readDayTargets, type FoodTargets } from "../day/targets";
import type { Body } from "../day/read";
import { inForce, readGoalRows, type GoalRow } from "../goals/read";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";
import { weekCostsReader } from "./costs";
import { readEnergyRows } from "./read";
import { WINDOW_DAYS, weekEnergy, type WeekEnergy, type WeekGoal } from "./week";

const GOAL_KINDS: readonly GoalKind[] = ["lose", "gain", "recomp", "maintain"];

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

/** The weight goal in force on Monday, as E5's pace reads it; null without one. */
async function weekGoal(
  db: Db,
  owner: Owner,
  monday: IsoDate,
  goalRows?: Promise<GoalRow[]>,
): Promise<WeekGoal | null> {
  const g = inForce(await (goalRows ?? readGoalRows(db, owner)), monday).find(
    (x) => x.source === "weight" && x.target === "reach" && x.value !== null,
  );
  if (!g) return null;
  const kind = g.metric["goalKind"];
  return {
    kind: GOAL_KINDS.includes(kind as GoalKind) ? (kind as GoalKind) : "lose",
    targetKg: g.value,
    targetDay: g.by,
  };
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
  const [rows, goal] = await Promise.all([
    readEnergyRows(db, owner, from, to, body),
    weekGoal(db, owner, monday, goalRows),
  ]);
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
 * «Ricalcola»: Monday's automatic decision replaced by `week` (none when null); a week that
 * is not automatic (a v1 check-in) is never dropped nor replaced. A verb (PAT-24).
 */
export const recomputeWeekTargetsVerb = defineVerb({
  name: "recomputeWeekTargets",
  input: z.object({ monday: isoDay, week: weekPayload.nullable() }),
  write: async (w, { monday, week }) => {
    await w.drop(
      decisions,
      and(thisWeek(monday), sql`${decisions.payload}->>'source' = 'auto'`)!,
    );
    if (week) await w.add(decisions, [weekRowOf(monday, week)], { orNothing: true });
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
  await call(db, owner, recomputeWeekTargetsVerb, { monday, week: energy });
  return energy;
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
