/**
 * V-01, Today (screens.md): one logical day, `/oggi` for today and
 * `/oggi/2026-10-15` for any other. The server reads and composes the day
 * (core/day), presents each item as a kit Box (features/day) and hands the
 * client plain rows and the row actions (./actions.ts); the client holds the
 * filters, the rail's mode and the toast.
 * So far: the day as a Box (Nutrients L1 against the targets in force),
 * the filters by domain and state, the timeline (water as one box in it,
 * drunk of the need with its score and +250/+500 ml) and the untimed items; meals,
 * weigh-ins and the night scored (features/day/score.ts); the day's own
 * score behind its box and on the week strip (features/day/day-score.ts,
 * dossiers/ranges.md). The week is read once, up to today: each day's
 * score is computed from it, never stored.
 */
import { withoutKept } from "@lifeos/core/band/items";
import { startEntry } from "@/features/training/present";
import { readUsualShares } from "@lifeos/core/food/portion-read";
import { dayCardOf } from "@/features/day/day-card";
import { notFound } from "next/navigation";
import {
  Box,
  DateNav,
  F,
  PageSwipe,
  PartsBand,
  weekOf,
  AreaFilter,
  type Area,
  Key,
  Page,
  Say,
  Section,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { held } from "@/app/_server/held";
import { getDb } from "@/app/_server/runtime";
import { kept } from "@lifeos/core/db/kept";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import {
  closureIn,
  dayMinute,
  readClosure,
  readRangeDecisions,
  readMicroTargets,
  readUserKinds,
} from "@lifeos/core/day";
import { addDays, instantAt, localParts, logicalDay } from "@lifeos/core/engines/time";
import { dockLeft, usualADay } from "@lifeos/core/account/dock";
import { weatherChips } from "@/app/_server/weather";
import { WeatherCard } from "@/features/day/WeatherCard";
import { skyOf } from "@lifeos/core/engines/environment";
import { DayDock } from "@/features/day/DayDock";
import { PendingEntries } from "@/features/add/pending";
import { takenOn } from "@lifeos/core/food/taken";
import { startGym } from "../palestra/actions";
import {
  inForce,
  readGoalRows,
  numbersFrom,
  readNumberFields,
  weightProgress,
} from "@lifeos/core/goals";
import {
  ensureWeekTargets,
  plannedSessionCost,
  usualFor,
  weekCostsReader,
} from "@lifeos/core/energy";
import { dayNow, rowBurns, tuneOf } from "@/features/day/burn";
import { planTag, cycleWords, readDayPlans, writeDayPlanAnd } from "@lifeos/core/plans";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { planRows } from "./plan-rows";
import { readDayDock } from "./dock-data";
import { skipStep } from "./[[...day]]/plan-actions";
import { readExercises, readRoutines } from "@lifeos/core/training";
import { readFoodChoices, readFoodEstimates } from "@lifeos/core/food/catalog";
import { dayByMeal, foodIds } from "@/features/day/nutrients";
import { keptScores, keptWeek } from "@/features/day/week-kept";
import { dayScore, weekBars, weekScores, weightOn } from "@/features/day/day-score";
import {
  nightOf,
  sleepOfDay,
  sleepScore,
  waterView,
  WATER_SAY,
  sleepGrown,
  type ScoreContext,
} from "@/features/day/score";
import { choiceIds, valueInputs, valueRefOf } from "@/features/day/value";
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
import { readSessionViews } from "@/features/training/session-score";
import { DayView } from "@/features/day/DayView";
import { readDayBrands } from "./day-brands";
import { HeldDayCard, type CardField } from "@/features/day/HeldDayCard";
import { dayRows } from "./day-rows";
import { kindScores } from "./add-scores";
import {
  addWater,
  setDrinkMl,
  closeDay,
  sayDay,
  removeEntry,
  revertChange,
  setTime,
  entryBand,
  logIntake,
  logSteps,
  saveDockPins,
} from "./[[...day]]/actions";
import { dayActions } from "./day-actions";
import { DayClose } from "@/features/day/DayClose";
import { DayRough } from "@/features/day/DayRough";
import { RedrawDay } from "@/features/day/RedrawDay";
import { AREA_HREF, areaOf, areaOfFam } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { costWords } from "@lifeos/core/food/cost";
import { foodCost } from "@/features/day/day-cost";
import { areaBars } from "@/features/day/area-bars";
import { readCreatineDoses } from "@lifeos/core/food/creatine-read";
import { CREATINE_WEIGHT_DAYS, creatineOf } from "@lifeos/core/food/creatine";
import { usualBedMinute } from "@lifeos/core/food/compounds";
import { partOf } from "@lifeos/core/kinds/signals";

// The entries each engine reads, declared once on their signal (MOD-65, Q-541 (a)).
const mealPart = partOf("kcal_eaten", "meals");
const nightPart = partOf("night_sleep");
const waterPart = partOf("water_day");
const sessionPart = partOf("sessions_done");
const weighPart = partOf("weight_trend");

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One day's Diario (map D, ADR-0059): Today shows every area; Body, Food,
 * Mind and Money show only their own kinds, with the same week, times and
 * actions. The day's nutrition box, water, weather, the plan bar, «Salva come
 * modello» and the day's closing belong to Today (and Food for food and water).
 */
export async function DayPage({
  area = "oggi",
  params,
  searchParams,
}: {
  area?: Area;
  params: Promise<{ day?: string[] }>;
  /** `fatto=<id>`: a thing logged from ⊕, its toast with «Annulla», the token `undo`
   *  (capture.md §6, Q-544 (a)); `apri=<type>`: its row open and in sight (`band/door`). */
  searchParams: Promise<{
    fatto?: string | string[];
    undo?: string | string[];
    previsto?: string | string[];
    apri?: string | string[];
  }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { day: segments = [] } = await params;
  if (segments.length > 1 || (segments[0] !== undefined && !ISO.test(segments[0])))
    notFound();
  const known = await ownerClock();
  const { clock } = known;
  const now = new Date();
  const today = logicalDay(now, clock);
  const date = segments[0] ?? today;
  // The week up to today (and the viewed day, when it is ahead): one set of queries.
  const week = weekOf(date);
  const to = [date, week[6]! < today ? week[6]! : today].sort().at(-1)!;
  const scored = week.filter((d) => d <= today);
  // The viewed week's automatic targets, made on its first open (core/energy, dossiers/targets.md).
  // Today's Piano written as planned on its first read (PL-40): never a day to come or gone.
  // His goal rows read once, for the week's targets, each day's and the weigh-in's (PRD-31).
  // Its input handed on to the rows it still plans: read once (read-door 5f, Q-616 (a)).
  const todayPlan =
    date === today ? await writeDayPlanAnd(db, owner, today, clock) : null;
  const goalRows = readGoalRows(db, owner);
  // his kinds read once, for the week's days and the add (read-door 5e, Q-614 (a)); a promise
  // made once: the query itself runs again on each await
  const userKinds = Promise.resolve(readUserKinds(db, owner));
  // The water box's read, the device's too (FD-72, acqua-local slice 3), widened: the days from
  // 13 before, the day card's cost grown (Q-241 (a), PRD-31); the nights from 14 before, his
  // usual bedtime (FOOD-40). His body, city and dock ride on the clock's row (read-door 5e)
  const [wide, micros, plans, energyWeek] = await Promise.all([
    readWaterWeek(db, owner, date, {
      known,
      kinds: userKinds,
      days: { from: addDays(date, -13), to },
      nights: { from: addDays(date, -14), to: addDays(to, 1) },
    }),
    readMicroTargets(db, owner, date, known.body),
    readDayPlans(db, owner, week[0]!, week[6]!, today),
    date <= today
      ? ensureWeekTargets(db, owner, date, clock, goalRows, known.body)
      : null,
  ]);
  // Each day's targets: its own decision, else the week's with the food goals (PL-61); the
  // week in one read, not one per day (Q-266 (b): 14 statements were 2)
  const span = [...scored, date].sort();
  // BD-31: each day's share of its week's kcal, by the sessions it holds
  const { targets: dayTargets, rough } = await readRangeDecisions(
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
  const choices = food ? await readFoodChoices(db, owner, today, undefined, known) : [];
  // the day's lines' estimates and every food's (for the reference, §325), in one read
  const ids = [...new Set([...days.flatMap(foodIds), ...choiceIds(choices)])];
  const kinds = await readFoodEstimates(db, owner, ids, choices);
  // the two below read nothing and take no clock: kept by their inputs alone (DT-63, task 5b)
  const refIn = { foods: valueInputs(choices), kinds, targets, micros };
  const valueRef = await kept(db, owner, "valueRef", refIn, async () =>
    valueRefOf(refIn.foods, kinds, targets, micros),
  );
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
  // The hour the weather card speaks of: now today, midday on another day.
  const wxHour =
    date === today ? Math.floor(localParts(now, clock.timeZone).minute / 60) : 12;
  const [fromPlan, weather] = await Promise.all([
    // Today and the days to come: what the Piano still plans, each opening its flow (PL-40).
    date >= today
      ? planRows(db, owner, {
          day: date,
          clock,
          entries: items,
          cycles: plans.get(date)?.cycles ?? [],
          nowMinute,
          input: todayPlan?.input,
        })
      : [],
    // The weather and the air of the day where the person lives (E11), when a city is set.
    Promise.resolve(known.place).then((p) =>
      p
        ? weatherChips(p, date, today, clock.timeZone, wxHour).then((w) =>
            w ? { p, w } : null,
          )
        : null,
    ),
  ]);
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
    sctx,
    ctx,
    burns,
    tune,
    cycles: plans.get(date)?.cycles,
    sessionViews,
    grown: await readEntryGrown(db, owner, items, goals, date),
    weights: known.weights,
    valueRef,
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
    items,
    date,
    clock,
    energy: { priced, now: at, planned: plannedBurn, tune, targets, doses: ctx.doses },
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
  // A thing logged from ⊕: its toast on arrival, with «Annulla» of its token.
  const {
    fatto: done,
    undo,
    previsto: plannedParam,
    apri: openType,
  } = await searchParams;
  const ticked =
    typeof done === "string"
      ? items.find((i) => i.id === done && i.status === "done")
      : undefined;
  const arrived = ticked
    ? {
        text: present(ticked).title + " · fatto",
        undo: typeof undo === "string" ? undo : null,
      }
    : plannedParam === "1"
      ? // MOD-15: saved as «fatto» at a time or on a day after now.
        { text: "Salvato come previsto: è dopo adesso" }
      : null;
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
  const judge = { targets, micros, estimates: kinds, valueRef, weights: known.weights };
  // the dock (PAT-99) and the add it is, shut (Q-265 (a)); what is done for the day leaves it
  const {
    dock,
    intakeDays,
    intakes,
    whole: dockWhole,
    adds,
    cibi: dayFoods,
  } = await readDayDock(db, owner, {
    today,
    date,
    food,
    area,
    choices,
    judge,
    dock: known.dock,
    kinds: await userKinds,
  });
  // a tap's answer brings these lists' marks alone when the phone holds them (DT-62); a kind's
  // score on the day (Q-291 (a)) beside them, so the things are the same on every day (task 6)
  const add = {
    ...adds,
    voti: await held(kindScores(items, sctx)),
    things: await held(adds.things),
  };
  const heldFoods = await held(dayFoods);
  // the brands and packs of the foods on this day's lines: each line's drop-down (Q-238 (a))
  const brands = await readDayBrands(db, owner, date, items, choices, judge);
  // the water's value is its instrument, grown into the week's glasses when open (§276); the
  // same view the device draws when it holds his data (acqua-local slice 8)
  const waterNow = date <= today && food ? waterView(days, sctx) : null;
  // how many times each «assunzione» was taken on this day, against his usual (Q-96 (a))
  const takenToday = takenOn(items);
  const water = waterNow
    ? {
        day: date,
        say: WATER_SAY,
        entry: waterNow.entry,
        grown: waterNow.grown,
        minute: waterNow.minute,
        drinks: waterNow.drinks,
        add: addWater.bind(null, date),
        setMl: setDrinkMl,
        remove: removeEntry,
        // a drink's time, «Annulla» of its removal, its hours (Q-511 (a))
        setTime,
        revert: revertChange,
        band: entryBand,
      }
    : null;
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
  const empty =
    rows.length === 0 && untimed.length === 0 && water === null && planned.length === 0;

  return (
    <Page>
      <PendingEntries>
        {/* The day is the title; the add is the dock open (Q-273 (a)); an area: its chips (PAT-95) */}
        <Section ground="none" first>
          <DateNav
            day={date}
            today={today}
            hrefBase={AREA_HREF[area] + "/"}
            // Every day opens here, a day to come too (his «yc» on §38, 1A): Piano holds
            // only what repeats.
            scores={scores}
            tags={tags}
            bars={areaBars(bars, area)}
            levelKey="oggi.settimana"
            rhythm={weekRhythm(days, (d) => ({ ...sctx, date: d, now: null }), clock)}
            nowMinute={nowMinute}
            page={{
              of: { place: "oggi" },
              context: area === "oggi" ? cycleLine : "",
              extra: area === "oggi" && (
                <DayPlanBar
                  steps={(plans.get(date)?.cycles ?? [])
                    .filter((c) => !c.rest)
                    .map((c) => ({
                      cycleId: c.cycleId,
                      label: c.label,
                      skipped: c.skipped,
                    }))}
                  skip={skipStep.bind(null, date)}
                />
              ),
            }}
            // the weather lives in the day's card (his §267 (f)); an area keeps its filter
            under={
              area === "oggi" ? (
                // a day without the card (no food yet) keeps the weather here: nothing is lost
                !(food && whole) &&
                weather && (
                  <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                )
              ) : (
                <AreaFilter
                  area={area}
                  hrefs={areaHrefs("", date === today ? "" : "/" + date)}
                />
              )
            }
          />
        </Section>
        {routines.length > 0 && (
          <Section title="Allenati" holds="rows">
            {routines.map((r) => (
              <Key key={r.id} rank="whole" does={startGym.bind(null, r.id)}>
                <Box density="row" rail={false} entry={startEntry(r)} />
              </Key>
            ))}
            <Key rank="go" href="/palestra">
              Altre schede ›
            </Key>
          </Section>
        )}
        {food && whole && (
          <Section ground="none" label="Il giorno" id="oggi-giorno">
            {/* the day's card without levels (W-47 task 4; his round 3): what is tapped grows in
              place; the old levels' goal and cost are small facts, «Ricalcola» at the hours' head
              (Q-233 (a)) */}
            <HeldDayCard
              // its fields as a held list: a tap brings again only those changed (task 3)
              fields={await held<CardField>([
                ["title", "Il giorno"],
                ["now", nowMinute],
                ["score", score ?? null],
                ["energy", card?.e ?? null],
                ["hours", card?.hours ?? null],
                ["nutrients", whole.nutrients],
                ["facts", facts],
              ])}
              weather={
                weather
                  ? {
                      sky: skyOf(weather.w.code).icon,
                      temp:
                        weather.w.nowC === null ? "–" : Math.round(weather.w.nowC) + "°",
                      word: skyOf(weather.w.code).word || weather.p.name,
                      panel: (
                        <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                      ),
                    }
                  : undefined
              }
            />
          </Section>
        )}
        {food && whole && card?.e && (
          // Scrolled past, the card's score and eaten bar stay at the top, the meal in view lit
          // (his §146, §150; Q-481 (a))
          <PartsBand
            energy={card.e}
            anchor="oggi-giorno"
            label="Il giorno"
            voto={score?.value ?? null}
          />
        )}
        <Section label="La giornata">
          {empty && date <= today ? (
            <Say as="empty">Niente in questa giornata.</Say>
          ) : (
            <DayView
              // another row asked for by the address: the day drawn anew, that one open
              key={opens}
              {...(opens ? { opens } : {})}
              add={add}
              actions={dayActions}
              water={await held(water ? [water] : [])}
              cibi={heldFoods}
              brands={await held(Object.entries(brands))}
              fromPlan={planned}
              arrived={arrived}
              rows={await held(rows)}
              untimed={await held(untimed)}
              now={
                nowMinute === null
                  ? null
                  : { minute: nowMinute, label: F.time(nowMinute) }
              }
              clock={{
                date,
                gone: date < today,
                boundaryMin: clock.boundaryMin,
                roleBounds: known.roleBounds,
                roles: items
                  .filter((i) => mealPart(i) && i.status !== "skipped")
                  .map((i) => String(i.values["role"] ?? i.subcategory ?? "")),
              }}
            />
          )}
          {area === "oggi" && date <= today && (
            <RedrawDay
              eaten={whole?.nutrients.kcal?.v ?? 0}
              usual={usualFor(energyWeek, energyRows, date)}
              meals={(card?.e?.pasti ?? []).map((p) => ({
                key: p.key,
                kcal: p.kcal,
                tone: p.sub ? `var(--moment-${p.sub})` : (card?.e?.tone ?? "var(--ink)"),
              }))}
              closed={closed}
              said={rough.get(date) ?? null}
            >
              <DayClose closed={closed} close={closeDay.bind(null, date)} />
              {!closed && (
                <DayRough
                  usual={usualFor(energyWeek, energyRows, date)}
                  eaten={whole?.nutrients.kcal?.v ?? 0}
                  said={rough.get(date) ?? null}
                  say={sayDay.bind(null, date)}
                />
              )}
            </RedrawDay>
          )}
        </Section>
        {/* The dock (PAT-99), stuck above the bar; open, the add (Q-131 (a)) */}
        {dock && (
          <DayDock
            day={date}
            row={dockLeft(dockWhole, {
              taken: takenToday,
              usual: usualADay(intakeDays ?? []),
              water: waterNow ? { drunk: waterNow.drunk, need: waterNow.need } : null,
            })}
            whole={dockWhole}
            all={intakes}
            dock={dock}
            steps={priced?.steps.total ?? null}
            guess={!!priced?.steps.usual}
            water={!!water}
            add={{ ...add, at: null }}
            actions={{
              logIntake,
              logSteps,
              addWater: addWater.bind(null, date),
              revert: revertChange,
              save: saveDockPins,
            }}
          />
        )}
        {/* a sideways swipe anywhere goes to the day before or after (his §267 (e), PAT-54);
          last, so it never sits between two cards (VIS-04) */}
        <PageSwipe
          prev={AREA_HREF[area] + "/" + addDays(date, -1)}
          next={AREA_HREF[area] + "/" + addDays(date, 1)}
          prevLabel={F.dayShort(addDays(date, -1))}
          nextLabel={F.dayShort(addDays(date, 1))}
        />
      </PendingEntries>
    </Page>
  );
}
