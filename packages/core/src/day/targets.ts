/**
 * core/day/targets.ts — the food targets in force on a day
 * (dossiers/targets.md §5, decided 2026-10-24):
 *   1. the day's own fixed copy (`day_targets`, a Decision, MOD-44);
 *   2. else the week it falls in (`week_targets`, its 7 days from `day`):
 *      v1's accepted check-ins hold the numbers, with that day's shift
 *      (carbs take it, v1 ADR-0044); an automatic week (core/energy) holds
 *      E4's expenditure, the trend weight and the weight goal's deficit, and
 *      the food goals in force (Goals: deficit, protein and fat per kg,
 *      core/goals `foodParams`; MOD-42, FD-20…22, PL-61) turn them into
 *      numbers (`dynamicTargets`);
 *   3. else none.
 * Either row may hold `valueRef`, «Valore per euro»'s reference for each of its days, the first its
 * own (`FoodTargets.valueRef`; W-286, ADR-0068); `lacking` names the rows that do not.
 * No day model lends targets any more (PL-61, change 2026-11-07-piano).
 * Maxima a decision does not hold come from its kcal (E5 `dayMaxima`).
 */
import { and, desc, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/db";
import { decisions, settings } from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import {
  alcoholLine,
  dayMaxima,
  gapRange,
  microTargets,
  type MicroTarget,
} from "../engines/targets";
import { ownedBy, type Owner } from "../identity/owner";
import type { RoughDay } from "../engines/body";
import type { Body } from "./read";
import { roughIn } from "./rough";
import {
  foodParams,
  inForce,
  readGoalRows,
  type FoodParams,
  type GoalRow,
} from "../goals";
import { numOf } from "../entries/stored";

export type FoodTargets = {
  /** Which decision they come from: the day's own or the week's. */
  from: "day" | "week";
  /** The decision's day: the day itself, or the week's first day. */
  since: IsoDate;
  kcal: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  fibre: number | null;
  sugars: number;
  saturatedFat: number;
  salt: number;
  /** «Valore per euro»'s reference this day keeps (`food/value-ref.ts`); none: not stored yet. */
  valueRef?: number;
  /** How they were made, for the words on the day: present for an automatic week's. */
  basis?: {
    /** E4's expenditure and the deficit. */
    expenditureKcal?: number;
    sigmaKcal?: number;
    deficitKcal?: number;
    /** «pace»: the weight goal's pace (FD-21); «goal»: the deficit goal; «none»: maintenance. */
    deficitFrom?: "pace" | "goal" | "none";
    ratePctWeek?: number | null;
    trendKg?: number;
    /** The gaps (eaten − used, signed kcal) on the main goal's way (FD-21); none without a goal. */
    range?: [low: number, high: number];
    floored?: boolean;
    /** The floor that held, when it is not the BMR: `LEAST_KCAL` (FD-20). */
    least?: number;
    /**
     * What the priors said the same week cost (WeekEnergy.priors summed): the
     * learnt expenditure over it calibrates a single day (ledger BODY-30).
     */
    priorKcal?: number;
    /** BD-31: the week's own kcal a day, and this day's counted session cost, when shared. */
    weekKcal?: number;
    costKcal?: number;
  };
};

/** Whose the day's kcal are (W-271, W-284 (5)): `own`, the numbers the person gave that day; else
 * worked out from their weight goal, from the deficit they chose, or from the use alone. */
export type Whose = "own" | "weight" | "deficit" | "use";

const WORKED_FROM = { pace: "weight", goal: "deficit", none: "use" } as const;

/** Pure, from what the targets already say; null: not known (a week no engine of ours made). */
export function whoseKcal(t: FoodTargets): Whose | null {
  if (t.from === "day") return "own";
  return t.basis?.deficitFrom ? WORKED_FROM[t.basis.deficitFrom] : null;
}

/** A week's days and their counted session costs, Monday first (BD-31; `core/energy` reads them). */
export type WeekCosts = { monday: IsoDate; costs: readonly number[] };
/** Reads the costs of the automatic weeks given (`core/energy` `weekCostsReader`; `core/day` cannot import it). */
export type CostsOf = (
  weeks: readonly { day: IsoDate; payload: Record<string, unknown> }[],
) => Promise<WeekCosts[]>;
const autoWeeks = (rows: readonly TargetDecision[]) =>
  rows.filter((r) => r.kind === "week_targets" && r.payload["source"] === "auto");

/**
 * The food follows the day (BD-31): the week keeps its kcal, each day gets the week's kcal less
 * the mean of the days' costs plus its own. Integers by largest remainder, so the days sum to
 * days × weekKcal exactly — unless the base falls under `floorKcal` (FD-20, BD-30): then the
 * base is the floor and the week ends higher (`floored`).
 */
export function shareWeek(
  weekKcal: number,
  costs: readonly number[],
  floorKcal = 0,
): { kcal: number[]; floored: boolean } {
  const c = costs.map((x) => (Number.isFinite(x) && x > 0 ? x : 0));
  const mean = c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0;
  const floored = weekKcal - mean < floorKcal;
  const base = floored ? floorKcal : weekKcal - mean;
  const exact = c.map((x) => base + x);
  const kcal = exact.map(Math.floor);
  let left =
    Math.round(exact.reduce((a, b) => a + b, 0)) - kcal.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => [x - kcal[i]!, i] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    kcal[i]!++;
    left--;
  }
  return { kcal, floored };
}

/** The food goals' defaults when he has none: maintenance, v1's defaults. */
const DEFAULT_DYNAMIC = { deficitKcal: 0, proteinGPerKg: 1.8, fatGPerKg: 0.8 };
/** kcal in a kg of body weight, for a week that says neither its density nor a pace (Hall 2008). */
const FLAT_DENSITY = 7700;
/** The least fat of a day (FD-22, the user's written rule): both hold, whatever the goal says. */
const FAT_MIN_SHARE = 0.2;
const FAT_MIN_PER_KG = 0.6;
/** No day's target goes under it, whatever the BMR (FD-20). */
export const LEAST_KCAL = 1200;
const FIBRE_PER_1000 = 14;
const FIBRE_MIN = 25;

/** His body's density as the week's plan used it: stored, else read back from its own pace. */
function densityOf(p: Record<string, unknown>, W: number) {
  const d = p["density"] as { loss?: unknown; gain?: unknown } | undefined;
  const loss = numOf(d?.loss);
  const gain = numOf(d?.gain);
  if (loss !== null && gain !== null) return { loss, gain };
  const rate = numOf(p["ratePctWeek"]);
  const planned = numOf(p["deficitKcal"]);
  const rho = rate && planned ? (-planned * 7 * 100) / (rate * W) : FLAT_DENSITY;
  return { loss: rho, gain: rho };
}

/**
 * What judges the day's gap (W-271): the main goal in force that day. The week's plan is inside
 * the range when it was made for this goal; a goal changed since Monday judges from its day, on a
 * plan still the old one's (FD-23). With no weight goal the deficit he typed says the way.
 */
function rangeOf(
  { main, deficitKcal: typed }: FoodParams,
  week: { day: IsoDate; payload: Record<string, unknown> },
  W: number,
  /** The plan's own, its floor counted (FD-20). */
  deficit: number,
  spare: number,
): { range?: [number, number] } {
  const density = densityOf(week.payload, W);
  if (main)
    return {
      range: gapRange(main, W, density, main.since <= week.day ? deficit : null, spare),
    };
  if (typed === null && numOf(week.payload["deficitKcal"]) === null) return {};
  const kind = deficit > 0 ? "lose" : deficit < 0 ? "gain" : "maintain";
  return { range: gapRange({ kind, targetKg: null }, W, density, deficit, spare) };
}

/**
 * An automatic week's targets with the food goals (FD-20…22): kcal = E − deficit (the weight
 * goal's pace, else the deficit goal), never under the BMR nor 1 200; protein and fat per kg of the trend
 * weight, fat at least 20 % of kcal and 0.6 g per kg; carbs the rest; fibre 14 g per 1 000 kcal,
 * at least 25 g. Null for a week that is not automatic.
 */
export function dynamicTargets(
  params: FoodParams,
  week: { day: IsoDate; payload: Record<string, unknown> } | null,
  // BD-31: the week's days' costs and which day this is; without them every day is the week's
  share?: { costs: readonly number[]; index: number },
): FoodTargets | null {
  const p = week?.payload;
  if (!week || !p || p["source"] !== "auto") return null;
  const E = numOf(p["expenditureKcal"]);
  const W = numOf(p["trendKg"]);
  const bmr = numOf(p["bmr"]);
  if (E === null || W === null || bmr === null) return null;
  const paceDeficit = numOf(p["deficitKcal"]);
  const deficit = paceDeficit ?? params.deficitKcal ?? DEFAULT_DYNAMIC.deficitKcal;
  const wanted = Math.round(E - deficit);
  const floor = Math.max(Math.round(bmr), LEAST_KCAL);
  const weekKcal = Math.max(floor, wanted);
  // each day's share is held too, so a rest day never goes under it
  const shared =
    share && share.costs.length === 7 && share.index >= 0 && share.index < 7
      ? shareWeek(weekKcal, share.costs, floor)
      : null;
  const floored = weekKcal > wanted || (shared?.floored ?? false);
  const kcal = shared ? shared.kcal[share!.index]! : weekKcal;
  const protein = Math.round((params.proteinGPerKg ?? DEFAULT_DYNAMIC.proteinGPerKg) * W);
  const fat = Math.max(
    Math.round((params.fatGPerKg ?? DEFAULT_DYNAMIC.fatGPerKg) * W),
    Math.round((kcal * FAT_MIN_SHARE) / 9),
    Math.round(FAT_MIN_PER_KG * W),
  );
  return {
    from: "week",
    since: week.day,
    kcal,
    protein,
    fat,
    carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)),
    fibre: Math.max(FIBRE_MIN, Math.round((kcal / 1000) * FIBRE_PER_1000)),
    ...dayMaxima(kcal),
    basis: {
      expenditureKcal: E,
      sigmaKcal: numOf(p["sigmaKcal"]) ?? 0,
      deficitKcal: deficit,
      deficitFrom:
        paceDeficit !== null ? "pace" : params.deficitKcal !== null ? "goal" : "none",
      ratePctWeek: numOf(p["ratePctWeek"]),
      trendKg: W,
      ...rangeOf(
        params,
        week,
        W,
        Math.round(E) - weekKcal,
        Math.max(0, E - Math.max(bmr, LEAST_KCAL)),
      ),
      floored,
      ...(floored && bmr < LEAST_KCAL ? { least: LEAST_KCAL } : {}),
      ...priorSum(p["priors"]),
      ...(shared
        ? { weekKcal, costKcal: Math.round(Math.max(0, share!.costs[share!.index]!)) }
        : {}),
    },
  };
}

export type TargetDecision = {
  kind: "day_targets" | "week_targets";
  day: IsoDate;
  payload: Record<string, unknown>;
};

function fromPayload(
  from: FoodTargets["from"],
  { day: since, payload: p }: TargetDecision,
  shift = 0,
): FoodTargets | null {
  const base = numOf(p["kcal"]);
  if (base === null) return null;
  const kcal = base + shift;
  const carbs = numOf(p["carbs"]);
  const maxima = dayMaxima(kcal);
  return {
    from,
    since,
    kcal,
    protein: numOf(p["protein"]),
    carbs: carbs === null ? null : Math.max(0, carbs + Math.round(shift / 4)),
    fat: numOf(p["fat"]),
    fibre: numOf(p["fibre"]),
    sugars: numOf(p["sugars"]) ?? maxima.sugars,
    saturatedFat: numOf(p["saturatedFat"]) ?? maxima.saturatedFat,
    salt: numOf(p["salt"]) ?? maxima.salt,
  };
}

/** Pure: the targets on `day` from the decisions on it or before it and the food goals. */
export function targetsOn(
  rows: readonly TargetDecision[],
  day: IsoDate,
  params?: FoodParams,
  weeks?: readonly WeekCosts[],
): FoodTargets | null {
  const made = madeOn(rows, day, params, weeks);
  const row =
    made && rows.find((r) => r.day === made.since && r.kind === KIND[made.from]);
  const refs = row?.payload["valueRef"];
  const kept = row && Array.isArray(refs) ? numOf(refs[daysFrom(row.day, day)]) : null;
  return made && kept ? { ...made, valueRef: kept } : made;
}

const KIND = { day: "day_targets", week: "week_targets" } as const;
const daysFrom = (since: IsoDate, day: IsoDate) =>
  (Date.parse(day) - Date.parse(since)) / 86_400_000;

/** A row that sets targets and holds no `valueRef`, with the targets of each of its days. */
export type LackingRef = Pick<TargetDecision, "kind" | "day"> & { days: FoodTargets[] };

/** Pure: the rows to be given one, each judged alone; one that sets no targets is left out. */
function lackingRefs(
  rows: readonly TargetDecision[],
  paramsOn: (day: IsoDate) => FoodParams,
  weeks: readonly WeekCosts[],
): LackingRef[] {
  return rows.flatMap((row) => {
    const span = { day_targets: 1, week_targets: 7 }[row.kind] ?? 0;
    if (!span || row.payload["valueRef"] !== undefined) return [];
    const days = Array.from({ length: span }, (_, i) => addDays(row.day, i)).flatMap(
      (d) => targetsOn([row], d, paramsOn(d), weeks) ?? [],
    );
    return days.length === span ? [{ kind: row.kind, day: row.day, days }] : [];
  });
}

function madeOn(
  rows: readonly TargetDecision[],
  day: IsoDate,
  params: FoodParams = foodParams([]),
  weeks: readonly WeekCosts[] = [],
): FoodTargets | null {
  const own = rows.find((r) => r.kind === "day_targets" && r.day === day);
  // A day's own numbers win (an old «Cambia la giornata» row holds no numbers: the week's).
  const fixed = own ? fromPayload("day", own) : null;
  if (fixed) return fixed;
  const week = rows
    .filter((r) => r.kind === "week_targets" && r.day <= day)
    .sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  const inForce = week && day <= addDays(week.day, 6) ? week : null;
  if (!inForce) return null;
  if (inForce.payload["source"] === "auto") {
    const w = weeks.find((x) => x.monday === inForce.day);
    const index = w ? daysFrom(w.monday, day) : -1;
    return dynamicTargets(params, inForce, w ? { costs: w.costs, index } : undefined);
  }
  return weekPayload(inForce, day);
}

function weekPayload(week: TargetDecision, day: IsoDate): FoodTargets | null {
  const shifts = Array.isArray(week.payload["shifts"])
    ? (week.payload["shifts"] as { day?: unknown; shiftKcal?: unknown }[])
    : [];
  const shift = numOf(shifts.find((s) => s.day === day)?.shiftKcal) ?? 0;
  return fromPayload("week", week, shift);
}

/** The owner's decisions on his targets, those `where` keeps. */
const targetRows = (db: Db, owner: Owner, ...where: SQL[]) =>
  db
    .select({ kind: decisions.kind, day: decisions.day, payload: decisions.payload })
    .from(decisions)
    .where(and(ownedBy(decisions, owner), ...where));

/** The owner's targets on `day`: two small queries on `decisions` and his goals. */
export async function readDayTargets(
  db: Db,
  owner: Owner,
  day: IsoDate,
  // BD-31: reads its week's costs (`core/energy` `readTargetsFor`); none → the week's flat kcal
  costsOf?: CostsOf,
  // the caller's own read of the goal rows, when it has one (one read, not two: PRD-31)
  goalRows?: Promise<GoalRow[]>,
): Promise<FoodTargets | null> {
  const [own, week, goals] = await Promise.all([
    targetRows(db, owner, eq(decisions.kind, "day_targets"), eq(decisions.day, day)),
    targetRows(db, owner, eq(decisions.kind, "week_targets"), lte(decisions.day, day))
      .orderBy(desc(decisions.day))
      .limit(1),
    goalRows ?? readGoalRows(db, owner),
  ]);
  const rows = [...own, ...week] as TargetDecision[];
  const weeks = costsOf && !own.length ? await costsOf(autoWeeks(rows)) : [];
  return targetsOn(rows, day, foodParams(inForce(goals, day)), weeks);
}

/**
 * The person's micronutrient targets on `day` (E5, EFSA, adults): from the
 * sex and the birth year in their settings; none while either is missing.
 * The age is the day's year minus the birth year (only the year is kept).
 */
export async function readMicroTargets(
  db: Db,
  owner: Owner,
  day: IsoDate,
  // his body as the page's clock row read it (`readClock`): no second read (PRD-31; 5e)
  body?: Pick<Body, "sex" | "birthYear">,
): Promise<MicroTarget[] | null> {
  return (await readPersonTargets(db, owner, day, body)).micros;
}

const ageOn = (day: IsoDate, birthYear: number) => Number(day.slice(0, 4)) - birthYear;

/** A person's line of low risk for alcohol on a day, g (`alcoholLine`, FD-65). */
export const alcoholLineOn = (
  s: Pick<Body, "sex" | "birthYear"> | null | undefined,
  day: IsoDate,
): number =>
  alcoholLine({
    sex: s?.sex ?? null,
    age: s?.birthYear ? ageOn(day, s.birthYear) : null,
  });

/** What the person's sex and age set on a day, from one read: the micros' targets, alcohol's line. */
export async function readPersonTargets(
  db: Db,
  owner: Owner,
  day: IsoDate,
  body?: Pick<Body, "sex" | "birthYear">,
): Promise<{ micros: MicroTarget[] | null; alcoholLine: number }> {
  const [s] = body
    ? [body]
    : await db
        .select({ sex: settings.sex, birthYear: settings.birthYear })
        .from(settings)
        .where(ownedBy(settings, owner));
  const line = alcoholLineOn(s, day);
  if (!s?.sex || !s.birthYear) return { micros: null, alcoholLine: line };
  const age = ageOn(day, s.birthYear);
  return {
    micros: age >= 18 ? microTargets({ sex: s.sex, age }) : null,
    alcoholLine: line,
  };
}

/** The owner's targets on each day of a range, from two queries, and in the same statement the
 * range's days said roughly (BD-46); `lacking`: the rows read that hold no `valueRef`. */
export async function readRangeDecisions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  // the page's own read of the goal rows, when it has one (one read, not two: PRD-31)
  goalRows?: Promise<GoalRow[]>,
  // BD-31: reads the weeks' costs (`core/energy` `weekCostsReader`); none → each week's flat kcal
  costsOf?: CostsOf,
): Promise<{
  targets: Map<IsoDate, FoodTargets | null>;
  rough: Map<IsoDate, RoughDay>;
  lacking: LackingRef[];
}> {
  const goals = goalRows ?? readGoalRows(db, owner);
  const rows = await targetRows(
    db,
    owner,
    inArray(decisions.kind, ["day_targets", "week_targets", "day_closed", "day_rough"]),
    lte(decisions.day, to),
    gte(decisions.day, addDays(from, -6)),
  );
  const [all, weeks] = await Promise.all([
    goals,
    costsOf ? costsOf(autoWeeks(rows as TargetDecision[])) : [],
  ]);
  const paramsOn = (d: IsoDate) => foodParams(inForce(all, d));
  const out = new Map<IsoDate, FoodTargets | null>();
  for (let d = from; d <= to; d = addDays(d, 1))
    out.set(d, targetsOn(rows as TargetDecision[], d, paramsOn(d), weeks));
  return {
    targets: out,
    rough: roughIn(rows),
    lacking: lackingRefs(rows as TargetDecision[], paramsOn, weeks),
  };
}

/** Every row of the owner's that holds no `valueRef`, whatever its day (`energy` `fillValueRefs`). */
export async function readLackingRefs(
  db: Db,
  owner: Owner,
  costsOf: CostsOf,
  goalRows?: Promise<GoalRow[]>,
): Promise<LackingRef[]> {
  const [read, all] = await Promise.all([
    targetRows(
      db,
      owner,
      inArray(decisions.kind, ["day_targets", "week_targets"]),
      sql`${decisions.payload}->'valueRef' is null`,
    ),
    goalRows ?? readGoalRows(db, owner),
  ]);
  const rows = read as TargetDecision[];
  const weeks = await costsOf(autoWeeks(rows));
  return lackingRefs(rows, (d) => foodParams(inForce(all, d)), weeks);
}

/** The week's priors summed (bmr + everyday + steps + training + tef), when the decision has them. */
function priorSum(v: unknown): { priorKcal?: number } {
  if (!v || typeof v !== "object") return {};
  const parts = ["bmr", "everyday", "steps", "training", "tef"].map(
    (k) => (v as Record<string, unknown>)[k],
  );
  if (!parts.every((x) => typeof x === "number" && Number.isFinite(x))) return {};
  const sum = (parts as number[]).reduce((a, b) => a + b, 0);
  return sum > 0 ? { priorKcal: Math.round(sum) } : {};
}
