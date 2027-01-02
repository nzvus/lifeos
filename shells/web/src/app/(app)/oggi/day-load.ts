/**
 * What Oggi draws a day from, whole, as data (ADR-0070, W-237 A1): every read of the day and all
 * that is computed from them, for the server's page (`day-page.tsx`) and for the device's worker
 * (`device-worker.ts`), each on its own database, by the same `core` functions: one loader, never
 * a second copy of the reading. The page adds only what a device cannot hold or a worker cannot
 * send: the session, the weather (the network's), the actions. The answer holds no function, so
 * a worker can post it.
 *
 * What it reads: the week once, up to today, each day's score computed from it, never stored;
 * the day's targets, foods, sessions, energy, the Piano; the add's things and the dock.
 * `write`: the server's page makes on its first open what the day lacks (today's Piano, the
 * week's targets and their «valore» reference). The device only reads (A1): two databases that
 * each wrote a blocco's entry would give it two ids (`entries_user_day_block_uq`), and the sync
 * refuses the second. Unwritten blocchi are then drawn as computed rows, a week with no targets
 * as one without.
 * Node-free and shell-free: no `next/*`, no `server-only`, no action (`day-load.test.ts`).
 */
import { withoutKept } from "@lifeos/core/band/items";
import { readUsualShares } from "@lifeos/core/food/portion-read";
import { dayCardOf } from "@/features/day/day-card";
import { waterHours } from "@lifeos/app/day/water-hours";
import { weekOf, type Area } from "@lifeos/kit";
import { kept, remembers } from "@lifeos/core/db/kept";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import {
  closureIn,
  dayMinute,
  readClosure,
  readRangeDecisions,
  alcoholLineOn,
  readMicroTargets,
  readUserKinds,
} from "@lifeos/core/day";
import { addDays, instantAt, localParts, logicalDay } from "@lifeos/core/engines/time";
import { dockLeft, usualADay } from "@lifeos/core/account/dock";
import { takenOn } from "@lifeos/core/food/taken";
import { longerOn } from "@/features/day/longer";
import {
  inForce,
  readGoalRows,
  numbersFrom,
  readNumberFields,
  weightProgress,
} from "@lifeos/core/goals";
import {
  ensureWeekTargets,
  fillValueRefs,
  plannedSessionCost,
  weekCostsReader,
} from "@lifeos/core/energy";
import { dayNow, rowBurns, tuneOf } from "@/features/day/burn";
import { planTag, cycleWords, readDayPlans, writeDayPlanAnd } from "@lifeos/core/plans";
import { planRows } from "./plan-rows";
import { readDayDock } from "./dock-data";
import { readExercises, readRoutines } from "@lifeos/core/training";
import {
  readFoodChoices,
  readFoodEstimates,
  readFoodIds,
} from "@lifeos/core/food/catalog";
import { foodIds } from "@lifeos/core/day/food-ids";
import { dayByMeal } from "@/features/day/nutrients";
import { keptScores, keptWeek } from "@/features/day/week-kept";
import { dayScore, weekBars, weekScores, weightOn } from "@/features/day/day-score";
import {
  nightOf,
  sleepOfDay,
  sleepScore,
  waterView,
  sleepGrown,
  type ScoreContext,
} from "@/features/day/score";
import { choiceIds, valueInputs, valueRefOf } from "@lifeos/core/food/value-ref";
import { readPricedDay } from "@/features/day/priced";
import { weekRhythm } from "@/features/day/rhythm";
import { readEntryGrown } from "@/features/day/entry-grown-read";
import {
  caffeineDoses,
  creatineDose,
  creatineTrend,
  type CompoundContext,
} from "@/features/day/compounds";
import { isRunning, present } from "@/features/day/present";
import { afterNight, rowToOpen } from "@/features/day/band-row";
import { atItsPart, inTheirPart } from "@/features/day/repeat-row";
import { dayAnchors } from "@/features/day/advised";
import { saidOf } from "@/features/day/said-day";
import { readSessionViews } from "@/features/training/session-score";
import { readDayBrands } from "./day-brands";
import { dayRows } from "./day-rows";
import { kindScores } from "./add-scores";
import { areaOf, areaOfFam } from "@/features/places";
import { costWords } from "@lifeos/core/food/cost";
import { foodCost } from "@/features/day/day-cost";
import { areaBars } from "@/features/day/area-bars";
import { readCreatineDoses } from "@lifeos/core/food/creatine-read";
import { CREATINE_WEIGHT_DAYS, creatineOf } from "@lifeos/core/food/creatine";
import { usualBedMinute } from "@lifeos/core/food/compounds";
import { partOf } from "@lifeos/core/kinds/signals";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import type { IsoDate } from "@lifeos/core/engines/time";
import type { readClock } from "@lifeos/core/day";
// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const mealPart = partOf("kcal_eaten", "meals");
const nightPart = partOf("night_sleep");
const waterPart = partOf("water_day");
const sessionPart = partOf("sessions_done");
const weighPart = partOf("weight_trend");

export type DayAt = {
  date: IsoDate;
  now: Date;
  area: Area;
  /** The clock row (`readClock`), read before: the day «today» comes from it. */
  known: Awaited<ReturnType<typeof readClock>>;
  /** Today's Piano and the week's targets written when missing (the server's page alone). */
  write: boolean;
  /** The entry just logged from ⊕ (`fatto=<id>`), named for its toast. */
  arrivedId?: string | undefined;
  /** The type whose row the address opens (`apri=<type>`, `band/door`). */
  openType?: string | string[] | undefined;
};
export type DayRead = Awaited<ReturnType<typeof loadDay>>;

/**
 * The foods to ask the estimates of beside his (`held`): those of the days' lines. A device that
 * remembers asks every such food at once, so on another day it is the same answer, and the pieces
 * built on it stand (W-237 A1); a piece looks a food up by its id, so the ones no line names say
 * nothing. One not in the catalog's list (in the trash): only the lines' own.
 */
async function restOf(
  db: Db,
  owner: Owner,
  ids: string[],
  held: ReadonlySet<string>,
): Promise<string[]> {
  if (ids.length === 0 || !remembers(db)) return ids;
  const every = (await readFoodIds(db, owner)).filter((id) => !held.has(id));
  const there = new Set(every);
  return ids.every((id) => there.has(id)) ? every : ids;
}

type Estimates = Map<string, Record<string, string>>;
/** The two as one, the same object while the two are: what is kept by it is not keyed again. */
const joined = new WeakMap<Estimates, { rest: Estimates; both: Estimates }>();
function bothOf(his: Estimates, rest: Estimates): Estimates {
  if (rest.size === 0) return his;
  const had = joined.get(his);
  if (had?.rest === rest) return had.both;
  const both = new Map([...his, ...rest]);
  joined.set(his, { rest, both });
  return both;
}

export async function loadDay(db: Db, owner: Owner, of: DayAt) {
  const { date, now, area, known, write, arrivedId, openType } = of;
  const { clock } = known;
  const today = logicalDay(now, clock);
  // The week up to today (and the viewed day, when it is ahead): one set of queries.
  const week = weekOf(date);
  const to = [date, week[6]! < today ? week[6]! : today].sort().at(-1)!;
  const scored = week.filter((d) => d <= today);
  // The viewed week's automatic targets, made on its first open (core/energy, dossiers/targets.md).
  // Today's Piano written as planned on its first read (PL-40): never a day to come or gone.
  // His goal rows read once, for the week's targets, each day's and the weigh-in's (PRD-31).
  // Its input handed on to the rows it still plans: read once (read-door 5f, Q-616 (a)).
  const todayPlan =
    write && date === today ? await writeDayPlanAnd(db, owner, today, clock) : null;
  const goalRows = readGoalRows(db, owner);
  // his kinds read once, for the week's days and the add (read-door 5e, Q-614 (a)); a promise
  // made once: the query itself runs again on each await
  const userKinds = Promise.resolve(readUserKinds(db, owner));
  // The water box's read, the device's too (FD-72, acqua-local slice 3), widened: the days from
  // 13 before, the day card's cost grown (Q-241 (a), PRD-31); the nights from 14 before, his
  // usual bedtime (FOOD-40). His body, city and dock ride on the clock's row (read-door 5e)
  const alcoholLine = alcoholLineOn(known.body, date);
  const [wide, micros, plans] = await Promise.all([
    readWaterWeek(db, owner, date, {
      known,
      kinds: userKinds,
      days: { from: addDays(date, -13), to },
      nights: { from: addDays(date, -14), to: addDays(to, 1) },
    }),
    readMicroTargets(db, owner, date, known.body),
    readDayPlans(db, owner, week[0]!, week[6]!, today),
    write && date <= today
      ? ensureWeekTargets(db, owner, date, clock, goalRows, known.body)
      : null,
  ]);
  // Each day's targets: its own decision, else the week's with the food goals (PL-61); the
  // week in one read, not one per day (Q-266 (b): 14 statements were 2)
  const span = [...scored, date].sort();
  // BD-31: each day's share of its week's kcal, by the sessions it holds
  const {
    targets: dayTargets,
    rough,
    lacking,
  } = await readRangeDecisions(
    db,
    owner,
    span[0]!,
    span.at(-1)!,
    goalRows,
    weekCostsReader(db, owner, today),
  );
  const days = wide.days.filter((d) => d.day >= week[0]!);
  const day = days.find((d) => d.day === date)!;
  const targets = dayTargets.get(date) ?? null;
  const food = area === "oggi" || area === "cibo";
  // the foods, read once: «Al volo», the search adding one to an entry (§261), «Valore per euro»
  // kept (DT-63): the pieces below then take the very same objects, and are not keyed again
  const choices = food
    ? await kept(db, owner, "choices", { today, known }, () =>
        readFoodChoices(db, owner, today, undefined, known),
      )
    : [];
  // every food's estimates (for the reference, §325), the same on every day, and apart from them
  // those of the days' lines that no choice holds (a food archived since): another day then reads
  // and keys only these, most days none (W-237 A1)
  const his = [...new Set(choiceIds(choices))];
  const held = new Set(his);
  const others = await restOf(
    db,
    owner,
    [...new Set(days.flatMap(foodIds))].filter((id) => !held.has(id)),
    held,
  );
  const estimatesOf = async (ids: string[]) =>
    ids.length === 0
      ? new Map<string, Record<string, string>>()
      : kept(db, owner, "estimates", { ids, choices }, () =>
          readFoodEstimates(db, owner, ids, choices),
        );
  const [ofHis, ofOthers] = await Promise.all([his, others].map(estimatesOf));
  const kinds = bothOf(ofHis!, ofOthers!);
  // the two below read nothing and take no clock: kept by their inputs alone (DT-63, task 5b)
  const refIn = { foods: valueInputs(choices), kinds, targets, micros };
  // — the day's own once its week holds it (W-286): a price changed today moves no day eaten
  const refOf = (t: typeof targets) => valueRefOf(refIn.foods, kinds, t, micros);
  const valueRef =
    targets?.valueRef ??
    (await kept(db, owner, "valueRef", refIn, async () => refOf(targets)));
  const items = [...day.timed, ...day.untimed];
  // The finished sessions' scores, as the gym gives them (TRAIN-36).
  const sessionViews = await readSessionViews(
    db,
    owner,
    items.filter(sessionPart).map((i) => ({ ...i, day: date })),
    known,
  );
  // The few rows the scores and the zones read: weigh-ins (the reference
  // weight, the weigh-in's score); goals only for a weigh-in.
  const weighed = items.some((i) => weighPart(i) && i.status === "done");
  const [weighIns, goals] = await Promise.all([
    // the weight, and the waist beside it in the day card's goal grown (Q-241 (a)): one read,
    // from the creatine's 28 days, so its stores are sized by the same rows (read-door 5b)
    readNumberFields(
      db,
      owner,
      "weigh_in",
      ["weightKg", "waistCm"],
      addDays(date, -CREATINE_WEIGHT_DAYS),
      to,
    ),
    // The goal's line under the day box needs it on every day up to today.
    weighed || date <= today ? goalRows.then((rows) => inForce(rows, date)) : null,
  ]);
  const nights = wide.nights;
  // the day card, the goal and the week read the 27 days before (as before 5b)
  const numbers = numbersFrom(weighIns, addDays(date, -27));
  const weighings = numbers["weightKg"] ?? [];
  // The week strip names each day by its ciclo's step (PL-33).
  const tags = Object.fromEntries(
    week.flatMap((d) => (planTag(plans.get(d)) ? [[d, planTag(plans.get(d))]] : [])),
  );
  const cycleLine = cycleWords(plans.get(date), date === today);
  const goal = goals?.find(
    (g) => g.source === "weight" && g.target === "reach" && g.value !== null,
  );
  const nowMinute = date === today ? dayMinute(now, date, clock) : null;
  const series = weighings
    .map((w) => ({ day: w.day, kg: w.n }))
    .sort((a, b) => a.day.localeCompare(b.day));
  // The day's burn piece by piece (energy-day.md §5): 15 days of rows, for the median hours on feet.
  const kgNow =
    weightOn(series, date) ??
    [...series].reverse().find((w) => w.day <= date)?.kg ??
    null;
  const pd = await readPricedDay(db, owner, date, today, kgNow, known.body);
  // the day's closure: in the priced day's closures when it read them (its 15 days end on the
  // day), else its own read (read-door 5e, Q-614 (a))
  const closed =
    date > today
      ? null
      : pd
        ? closureIn(pd.rows, date)
        : await readClosure(db, owner, date);
  // his usual share of the day by ruolo (FD-55, MOD-51)
  const usual = await readUsualShares(db, owner, date, clock);
  const energyRows = pd?.rows ?? null;
  const priced = pd?.priced ?? null;
  const burns = priced ? rowBurns(priced) : null;
  // One calibrated number per burn when the week learnt it (ledger BODY-30).
  const tune = tuneOf(targets?.basis);
  // Sessions still planned today (not begun): the day's end counts them at the person's usual length.
  const plannedCount = items.filter(
    (i) => sessionPart(i) && i.status === "planned" && !isRunning(i),
  ).length;
  const plannedBurn =
    priced && energyRows && kgNow !== null && date === today && plannedCount > 0
      ? (() => {
          const c = plannedSessionCost(energyRows.sessions, kgNow);
          return {
            count: plannedCount,
            prior: { low: c.prior.low * plannedCount, high: c.prior.high * plannedCount },
          };
        })()
      : null;
  const weekIn = {
    days,
    targets: dayTargets,
    estimates: kinds,
    micros,
    alcoholLine,
    weighings: series,
    rough,
  };
  // each day kept by its own inputs: a write to today computes today's box alone (task 5c)
  const boxes = await keptWeek(db, owner, weekIn);
  const whole = boxes.get(date) ?? null;
  // The day's spend on its kcal bar, as the balance (his W-14, Q-61 (a); bars-study §22.1).
  const at = dayNow(nowMinute, date, clock);
  const progress = goal
    ? weightProgress(series, { value: goal.value!, since: goal.since, by: goal.by }, date)
    : null;
  const sctx: ScoreContext = {
    date,
    clock,
    weighings: weighed ? series.filter((w) => w.day <= date) : null,
    weightGoal: goal ? { value: goal.value!, since: goal.since, by: goal.by } : null,
    nights,
    // a day to come draws no water box: no sex, as when it was read only up to today
    sex: date <= today ? wide.sex : null,
    foods: kinds,
    now: nowMinute,
    weights: known.weights,
  };
  // The creatine stores every day once taken in the window (FOOD-40): one narrow read, sized by
  // the weigh-ins read above (read-door 5b)
  const creatine = creatineOf(
    await readCreatineDoses(db, owner, date),
    weighIns["weightKg"] ?? [],
    date,
  );
  // Bedtime: the evening's sleep when logged on this day, else his usual (the
  // median of the 14 nights before, FOOD-40), else 23:30.
  const sleep = withoutKept(items).find((i) => nightPart(i));
  const usualBed = sleep?.start
    ? null
    : usualBedMinute(
        // The nights of the 14 days before: started in the evening or the small
        // hours and at least 3 h long (not a nap).
        nights
          .filter(
            (n) =>
              n.day >= addDays(date, -14) &&
              n.day < date &&
              n.end.getTime() - n.start.getTime() >= 3 * 3_600_000,
          )
          .map((n) => n.start)
          .filter((d) => {
            const m = localParts(d, clock.timeZone).minute;
            return m >= 18 * 60 || m < 6 * 60;
          }),
        (d) => localParts(d, clock.timeZone).minute,
      );
  const ctx: CompoundContext = {
    compounds: kinds,
    doses: caffeineDoses(items, kinds),
    bed: sleep?.start
      ? { at: sleep.start, known: true }
      : usualBed !== null
        ? { at: instantAt(date, usualBed, clock), known: false, usual: true }
        : { at: instantAt(date, 23 * 60 + 30, clock), known: false },
    // his zone as data, so the rows are kept by it (task 5e)
    timeZone: clock.timeZone,
    creatine,
  };
  // Today and the days to come: what the Piano still plans, each opening its flow (PL-40).
  const fromPlan =
    date >= today
      ? await planRows(db, owner, {
          day: date,
          clock,
          entries: items,
          cycles: plans.get(date)?.cycles ?? [],
          nowMinute,
          input: todayPlan?.input,
        })
      : [];
  // which pasti keep longer than his own like them (W-268): the 13 days before are the day card's
  // above, and a food no one asked the estimates of is not asked for here
  const longer = longerOn(
    items,
    wide.days.filter((d) => d.day <= date),
    kinds,
    new Set([...his, ...days.flatMap(foodIds)]),
  );
  // the rows, a function of data (task 5e): kept by it, nothing written in the minute
  const rowsIn = {
    date,
    items,
    series,
    targets,
    usual,
    nowMinute,
    kinds,
    micros,
    alcoholLine,
    sctx,
    ctx,
    burns,
    tune,
    cycles: plans.get(date)?.cycles,
    sessionViews,
    grown: await readEntryGrown(db, owner, items, goals, date),
    weights: known.weights,
    valueRef,
    longer,
    // «the advised» hours' anchors (Q-503 (a)): read from what the page holds, no read of its own
    anchors: dayAnchors(sleepOfDay(items, sctx).night?.wake ?? null, ctx.bed, items),
  };
  const night = nightOf(items, sctx);
  const nightScore = night ? (sleepScore(night, items, sctx)?.value ?? null) : null;
  const score = dayScore({
    weights: known.weights,
    day,
    nutrients: whole?.nutrients ?? null,
    night: nightScore,
    now: nowMinute,
    weightKg: weightOn(series, date),
    rough: rough.has(date),
  });
  const weekInput = {
    days,
    present: boxes,
    ctx: sctx,
    today,
    nowMinute: date === today ? nowMinute : dayMinute(now, today, clock),
    weighings: series,
    rough,
  };
  // each day's score once for the strip's numbers and bars, kept by its inputs (task 5d)
  const dayScores = await keptScores(db, owner, weekInput);
  const scores = weekScores(weekInput, dayScores);
  const bars = weekBars(weekInput, dayScores);
  // Water is one box in the timeline (WaterRow): its drinks are not rows of their own. A
  // planned water is not drunk yet: a row as every planned entry (Q-440 (a): before, one
  // picked later today or on a day to come was saved and drawn nowhere).
  // An area's Diario: its own kinds only (Today: all).
  const mine = (i: (typeof items)[number]) =>
    area === "oggi" || areaOf(i.kind.domain) === area;
  const notWater = (i: (typeof items)[number]) =>
    (!waterPart(i) || i.status === "planned") && mine(i);
  // What the day's food costs (dossiers/costs.md §6): eaten apart from planned, always «≈».
  const costOf = (...status: string[]) => costWords(foodCost(items, ...status));
  const eatenCost = food ? costOf("done") : null;
  const plannedCost = food ? costOf("planned") : null;
  // With something still planned, the day's end too: «previsto» alone read as a total
  // lower than what was already spent (his screenshot, 3 Nov).
  const wholeCost = food && plannedCost ? costOf("done", "planned") : null;
  // The day's card (W-47 task 4): the two energy bars and their hours, the small facts.
  const byMeal =
    whole && dayByMeal(whole.nutrients, items, kinds, (i) => present(i).title);
  const { card, facts } = dayCardOf({
    byMeal: food ? byMeal : null,
    rough: closed === "complete" ? undefined : rough.get(date),
    items,
    date,
    clock,
    energy: {
      priced,
      now: at,
      planned: plannedBurn,
      tune,
      targets,
      doses: ctx.doses,
      ahead: date > today,
    },
    water: (frame) => (food ? waterHours(items, sctx, frame) : null),
    night,
    nights,
    sleepAt: night ? (sleepGrown(night, items, sctx)?.at ?? null) : null,
    creatine: creatine
      ? {
          level: creatine.stores,
          at: creatineDose(creatine).at,
          trend: creatineTrend(creatine, date),
        }
      : null,
    goal:
      progress && goal
        ? { progress, goal, series, waist: numbers["waistCm"] ?? [] }
        : null,
    cost: wholeCost ?? eatenCost,
    costDays: food ? wide.days : [],
  });
  // A thing logged from ⊕, done on this day: its name for the toast.
  const ticked = arrivedId
    ? items.find((i) => i.id === arrivedId && i.status === "done")
    : undefined;
  const {
    timed: pickT,
    untimed: pickU,
    minuteOf,
  } = inTheirPart(
    ...afterNight(day.timed.filter(notWater), day.untimed.filter(notWater), night),
    { boundaryMin: clock.boundaryMin, roleBounds: known.roleBounds, now: nowMinute },
    // the body's day has no hour: it stands at its night's (`afterNight`)
    (i) => i.minute ?? night!.minute!,
  );
  const opens = rowToOpen(openType, [...pickT, ...pickU], items, night);
  const [rowsT = [], untimed = []] = await Promise.all(
    [pickT, pickU].map((pick) =>
      kept(db, owner, "dayRows", { rowsIn, pick }, async () => dayRows(rowsIn, pick)),
    ),
  );
  const timedRows = rowsT.map((r, k) => ({
    ...r,
    minute: minuteOf(pickT[k]!),
  }));
  // Each meal its own box, a role's meals one after the other (his §205: «se ci sono altri pasti
  // sempre a cena questa cosa semplicemente si ripete»); no group box any more.
  const rows = timedRows;
  // what the day judges its lines with: the add and the brands judged the same (Q-291 (a))
  const judge = {
    targets,
    micros,
    alcoholLine,
    estimates: kinds,
    valueRef,
    weights: known.weights,
  };
  // the dock (PAT-99) and the add it is, shut (Q-265 (a)); what is done for the day leaves it
  const {
    dock,
    intakeDays,
    intakes,
    whole: dockWhole,
    adds,
  } = await readDayDock(db, owner, {
    today,
    date,
    food,
    area,
    choices,
    judge,
    known,
    now,
    kinds: await userKinds,
  });
  // the brands and packs of the foods on this day's lines: each line's drop-down (Q-238 (a))
  const brands = await readDayBrands(db, owner, date, items, choices, judge);
  // the water's value is its instrument, grown into the week's glasses when open (§276); the
  // same view the device draws when it holds his data (acqua-local slice 8)
  const waterNow = date <= today && food ? waterView(days, sctx) : null;
  // how many times each «assunzione» was taken on this day, against his usual (Q-96 (a))
  const takenToday = takenOn(items);
  const planned = fromPlan
    .filter((r) => area === "oggi" || areaOfFam(r.fam) === area)
    .map(atItsPart({ boundaryMin: clock.boundaryMin, roleBounds: known.roleBounds }));
  const todayStep = (plans.get(date)?.cycles ?? []).find(
    (c) => !c.rest && !c.skipped,
  )?.label;
  // Body today, nothing running: the two routines trained most, to start now (map D:
  // Gym's «Inizia» on top of Body · Diario, architecture.md §10).
  const routines =
    area === "corpo" &&
    date === today &&
    !items.some((i) => sessionPart(i) && isRunning(i))
      ? (await readRoutines(db, owner, today, await readExercises(db, owner)))
          // The cycle's step for today first («Legs»), then the most trained.
          .map((r, i) => ({ r, i, step: r.name === todayStep ? 0 : 1 }))
          .sort((a, b) => a.step - b.step || a.i - b.i)
          .map(({ r }) => r)
          .slice(0, 2)
      : [];

  // last, once a week: the day above is read and judged, by the very numbers stored here
  if (write && food) await fillValueRefs(db, owner, lacking, refOf, today, goalRows);

  return {
    date,
    today,
    area,
    nowMinute,
    // where the person lives: a device asks the day's weather by it (`locale/weather-here.ts`)
    place: known.place,
    // the day's title: the week's strip and the ciclo's step
    scores,
    tags,
    bars: areaBars(bars, area),
    rhythm: weekRhythm(days, (d) => ({ ...sctx, date: d, now: null }), clock),
    cycleLine,
    steps: (plans.get(date)?.cycles ?? [])
      .filter((c) => !c.rest)
      .map((c) => ({ cycleId: c.cycleId, label: c.label, skipped: c.skipped })),
    // Food's and Today's box: the day's card (null: no food yet, or another area)
    food,
    nutrients: food && whole ? whole.nutrients : null,
    score: score ?? null,
    energy: card?.e ?? null,
    hours: card?.hours ?? null,
    facts,
    routines,
    // the timeline
    rows,
    untimed,
    planned,
    brands,
    water: waterNow,
    opens,
    arrivedTitle: ticked ? present(ticked).title : null,
    said: saidOf(closed, rough.get(date)),
    boundaryMin: clock.boundaryMin,
    roleBounds: known.roleBounds,
    roles: items
      .filter((i) => mealPart(i) && i.status !== "skipped")
      .map((i) => String(i.values["role"] ?? i.subcategory ?? "")),
    // the add and the dock
    adds,
    voti: kindScores(items, sctx),
    dock,
    dockRow: dockLeft(dockWhole, {
      taken: takenToday,
      usual: usualADay(intakeDays ?? []),
      water: waterNow ? { had: waterNow.had, need: waterNow.need } : null,
    }),
    dockWhole,
    intakes,
    stepsToday: priced?.steps.total ?? null,
    stepsGuessed: !!priced?.steps.usual,
  };
}
