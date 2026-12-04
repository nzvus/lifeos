/**
 * V-01, Oggi (screens.md): one logical day, `/oggi` for today and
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
import { kindKey } from "@/core/things";
import { DOCK_WATER } from "@/core/account/dock-row";
import { mealPortion } from "@/core/food/portion-day";
import { readUsualShares } from "@/core/food/portion-read";
import { dayCardOf } from "@/features/day/day-card";
import { withWhy } from "./elenco/meal-box";
import { notFound } from "next/navigation";
import {
  Box,
  DateNav,
  F,
  DayCard,
  skyStyle,
  PageSwipe,
  PartsBand,
  weekOf,
  AreaFilter,
  type Area,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import {
  dayMinute,
  loadDays,
  readClosure,
  readRangeTargets,
  readMicroTargets,
} from "@/core/day";
import { addDays, instantAt, localParts, logicalDay } from "@/core/engines/time";
import { readSettings } from "@/core/account/settings";
import { dockLeft, usualADay } from "@/core/account/dock";
import { readPlace } from "@/core/account/place";
import { weatherChips } from "@/app/_server/weather";
import { WeatherCard } from "@/features/day/WeatherCard";
import { stimaWaits } from "@/features/day/details";
import { skyOf } from "@/core/engines/environment";
import { DayDock } from "@/features/day/DayDock";
import { PendingVoci } from "@/features/add/pending";
import { common } from "@/i18n/common";
import { dayReadings, withStep } from "@/features/day/readings";
import { takenOn } from "@/core/food/taken";
import { startGym } from "../palestra/actions";
import {
  readGoals,
  readNumberFields,
  readSpans,
  SLEEP_KINDS,
  weightProgress,
} from "@/core/goals";
import { ensureWeekTargets, plannedSessionCost } from "@/core/energy";
import { burnText, dayNow, rowBurns, tuneOf } from "@/features/day/burn";
import { planTag, cycleWords, readDayPlans, writeDayPlan } from "@/core/plans";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { planRows } from "./plan-rows";
import { readDayDock } from "./dock-data";
import { skipStep } from "./[[...day]]/plan-actions";
import { readExercises, readRoutines } from "@/core/training";
import {
  readFoodChoices,
  readFoodEstimates,
  readPacks,
  type Pack,
} from "@/core/food/catalog";
import { dayByMeal, foodIds, mealL0 } from "@/features/day/nutrients";
import {
  dayScore,
  presentWeek,
  weekBars,
  weekScores,
  weightOn,
} from "@/features/day/day-score";
import {
  foodScore,
  lineScores,
  mealScore,
  nightOf,
  nightWordsOf,
  sleepScore,
  waterOf,
  waterGrown,
  weighGrown,
  sleepGrown,
  weighScore,
  type ScoreContext,
} from "@/features/day/score";
import { choiceIds, valueRefOf } from "@/features/day/value";
import { readPricedDay } from "@/features/day/priced";
import { weekRhythm } from "@/features/day/rhythm";
import { sessionGrown, type Grown } from "@/features/day/session-grown";
import { readVoceGrown } from "@/features/day/voce-grown-read";
import { fromTag } from "@/features/day/from-tag";
import { voceFace } from "@/features/day/voce-face";
import { rowValue } from "@/features/day/voce-grown";
import {
  caffeineDoses,
  intakeDose,
  creatineDose,
  creatineTrend,
  withCompounds,
  type CompoundContext,
} from "@/features/day/compounds";
import { details, hasDetails } from "@/features/day/details";
import { isRunning, present, servingsOf } from "@/features/day/present";
import { readSessionViews } from "@/features/training/session-score";
import { DayView } from "@/features/day/DayView";
import type { Brands } from "@/features/day/EntryRow";
import { weighed as asBought } from "@/core/food/choices";
import { lineEstimates } from "@/core/food/kinds";
import {
  addWater,
  setDrinkMl,
  bringBack,
  bringBackAll,
  changeStatus,
  swapTime,
  closeDay,
  removeEntry,
  setLineQuantity,
  setVoceNum,
  addLine,
  removeLine,
  restoreLine,
  setLineBrand,
  putLineBrand,
  setServings,
  setTime,
  logIntake,
  logSteps,
  removePlanned,
  saveDockPins,
} from "./[[...day]]/actions";
import { DayClose } from "@/features/day/DayClose";
import { AREA_HREF, areaOf, areaOfFam } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { costWords } from "@/core/food/cost";
import { foodCost } from "@/features/day/day-cost";
import { areaBars } from "@/features/day/area-bars";
import { readCreatine } from "@/core/food/creatine-read";
import { usualBedMinute } from "@/core/food/compounds";

/** A meal's score on its box, when it has one (exactOptionalPropertyTypes: no `score: undefined`). */
const mealWhy = <S extends { parts: { key?: string; why?: string }[] }>(
  s: S | null | undefined,
) => (s ? withWhy(s) : undefined);
const withScore = <T,>(s: T | undefined) => (s === undefined ? {} : { score: s });

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One day's Diario (map D, ADR-0059): Oggi shows every area; Corpo, Cibo,
 * Mente and Soldi show only their own kinds, with the same week, times and
 * actions. The day's nutrition box, water, weather, the plan bar, «Salva come
 * modello» and the day's closing belong to Oggi (and Cibo for food and water).
 */
export async function DayPage({
  area = "oggi",
  params,
  searchParams,
}: {
  area?: Area;
  params: Promise<{ day?: string[] }>;
  /** `fatto=<id>`: an entry ticked done from ⊕, its toast with «Annulla» (capture.md §6). */
  searchParams: Promise<{ fatto?: string | string[]; previsto?: string | string[] }>;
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
  // Today's Piano written as previsti on its first read (PL-40): never a day to come or gone.
  if (date === today) await writeDayPlan(db, owner, today, clock);
  // From 13 days before too, in the same read: the day card's cost grown (Q-241 (a), PRD-31)
  const [wide, micros, plans, , closed] = await Promise.all([
    loadDays(db, owner, [week[0]!, addDays(date, -13)].sort()[0]!, to, known),
    readMicroTargets(db, owner, date),
    readDayPlans(db, owner, week[0]!, week[6]!, today),
    date <= today ? ensureWeekTargets(db, owner, date, clock) : null,
    date <= today ? readClosure(db, owner, date) : null,
  ]);
  // Each day's targets: its own decision, else the week's with the food goals (PL-61); the
  // week in one read, not one per day (Q-266 (b): 14 statements were 2)
  const shown = [...scored, date].sort();
  const dayTargets = await readRangeTargets(db, owner, shown[0]!, shown.at(-1)!);
  const days = wide.filter((d) => d.day >= week[0]!);
  const day = days.find((d) => d.day === date)!;
  const targets = dayTargets.get(date) ?? null;
  const food = area === "oggi" || area === "cibo";
  // the cibi, read once: «Al volo», the search adding one to a voce (§261), «Valore per euro»
  const choices = food ? await readFoodChoices(db, owner, today) : [];
  // the day's lines' estimates and every cibo's (for the reference, §325), in one read
  const ids = [...new Set([...days.flatMap(foodIds), ...choiceIds(choices)])];
  const kinds = await readFoodEstimates(db, owner, ids);
  const valueRef = valueRefOf(choices, kinds, targets, micros);
  const items = [...day.timed, ...day.untimed];
  // The finished sessions' scores, as the gym gives them (TRAIN-36).
  const sessionViews = await readSessionViews(
    db,
    owner,
    items.filter((i) => i.kind.key === "session").map((i) => ({ ...i, day: date })),
    known.weights,
  );
  // The few rows the scores and the zones read: weigh-ins (the reference
  // weight, the weigh-in's score), the week's nights; goals only for a weigh-in.
  const weighed = items.some((i) => i.kind.key === "weigh_in" && i.status === "done");
  const [numbers, goals, nights, profile] = await Promise.all([
    // the weight, and the waist beside it in the day card's goal grown (Q-241 (a)): one read
    readNumberFields(
      db,
      owner,
      "weigh_in",
      ["weightKg", "waistCm"],
      addDays(date, -27),
      to,
    ),
    // The goal's line under the day box needs it on every day up to today.
    weighed || date <= today ? readGoals(db, owner, date) : null,
    // From 14 days before the day too: his usual bedtime (FOOD-40).
    readSpans(
      db,
      owner,
      SLEEP_KINDS,
      [addDays(week[0]!, -8), addDays(date, -14)].sort()[0]!,
      addDays(to, 1),
    ),
    date <= today ? readSettings(db, owner) : null,
  ]);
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
  const pd = await readPricedDay(db, owner, date, today, kgNow);
  // his usual share of the day by ruolo (FD-55, MOD-51)
  const usual = await readUsualShares(db, owner, date, clock);
  const energyRows = pd?.rows ?? null;
  const priced = pd?.priced ?? null;
  const burns = priced ? rowBurns(priced) : null;
  // One calibrated number per burn when the week learnt it (ledger BODY-30).
  const tune = tuneOf(targets?.basis);
  // Sessions still planned today (not begun): the day's end counts them at the person's usual length.
  const plannedCount = items.filter(
    (i) => i.kind.key === "session" && i.status === "planned" && !isRunning(i),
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
  const boxes = presentWeek({
    days,
    targets: dayTargets,
    estimates: kinds,
    micros,
    weighings: series,
  });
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
    sex: profile?.sex ?? null,
    now: nowMinute,
    weights: known.weights,
  };
  // The creatine stores every day once taken in the window (FOOD-40): one narrow read.
  const creatine = await readCreatine(db, owner, date);
  // Bedtime: the evening's sleep when logged on this day, else his usual (the
  // median of the 14 nights before, FOOD-40), else 23:30.
  const sleep = items.find(
    (i) => i.kind.key === "sleep" && i.start && (i.minute ?? 0) >= 18 * 60,
  );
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
    timeOf: (d) => F.time(localParts(d, clock.timeZone).minute),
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
          voci: items,
          cycles: plans.get(date)?.cycles ?? [],
          nowMinute,
        })
      : [],
    // The weather and the air of the day where the person lives (E11), when a city is set.
    readPlace(db, owner).then((p) =>
      p
        ? weatherChips(p, date, today, clock.timeZone, wxHour).then((w) =>
            w ? { p, w } : null,
          )
        : null,
    ),
  ]);
  const { stepOf, last: lastReading } = dayReadings(items);
  // A voce with no builder of its own grows its level-0 number by its ORCA row (PAT-108).
  const rowGrownOf = await readVoceGrown(db, owner, items, goals, date);
  const row = (i: (typeof items)[number]) => {
    // its ranges in its day and their score (FD-55): the chevrons and «porzione» read the same
    const kg = weightOn(series, date);
    const mp = mealPortion(i, items, targets, kg, usual, nowMinute);
    // a stima is the pasto's box once kcal and its three macros are typed: before, an unknown
    // would be drawn as 0 and judged (FOOD-41; Q-277 (a))
    const l0 = stimaWaits(i) ? null : mealL0(i, targets, kinds, kg, micros, mp);
    // Its foods with amounts, kcal and cost: a meal shows them behind its «Cibi» door.
    const made = stepOf.get(i.id);
    // a reading's step from the one before, a tile in its box (ATT-160)
    const step = {
      key: "step",
      label: common.slots.step!,
      value: "+" + F.num(made ?? 0, ""),
    };
    const d = withStep(details(i), made === undefined ? null : step);
    const shown = {
      ...withCompounds(present(i), i, ctx),
      // A night in pieces: its box speaks for the whole night.
      ...(nightWordsOf(i, items, sctx) ?? {}),
    };
    // the day's passi burn once, on the reading the day's count is read from (BD-40)
    const passi = i.id === lastReading ? "steps" : "";
    const burn = burnText(burns?.get(i.kind.key === "steps" ? passi : i.id), tune);
    const from = fromTag(i, plans.get(date)?.cycles, date);
    // An assunzione's dose (§273) or a weigh-in (§277) is its instrument: its words live in it,
    // not as pills or meta; only a previsto's ritmo tag stays.
    const own: Grown | null =
      intakeDose(i, ctx) ??
      weighGrown(i, sctx) ??
      sleepGrown(i, items, sctx) ??
      sessionGrown(i, sessionViews.get(i.id)?.cube, sessionViews.get(i.id)?.trend);
    // a builder of its own says its burn in its panel; a row-grown voce in its row's (ATT-98)
    const dose: Grown | null = own ?? rowGrownOf(i, burn);
    return {
      // no sentence, no pill: every fact a tile or in its panel (PAT-108, `voceFace`)
      ...voceFace(shown, { own: l0 !== null, dose, head: rowValue(i) }),
      ...withScore(
        // the criteria carry «Come valutiamo»'s words, as in the Elenco (his §251; PAT-105)
        mealWhy(
          mealScore(i, targets, kinds, micros, mp?.score, known.weights, valueRef),
        ) ??
          weighScore(i, items, sctx) ??
          sleepScore(i, items, sctx) ??
          sessionViews.get(i.id)?.score ??
          undefined,
      ),
      l0,
      // each ingrediente row its cibo's small voto (Q-184 (a), VIS-43)
      ...(l0
        ? { lineScores: lineScores(i, kinds, targets, micros, known.weights, valueRef) }
        : {}),
      details: hasDetails(d) ? d : null,
      servings: servingsOf(i),
      grown: dose?.at ?? null,
      cube: dose?.cube ?? null,
      trend: dose?.trend ?? null,
      grownFacts: dose?.facts ?? [],
      id: i.id,
      status: i.status,
      running: isRunning(i),
      // where a previsto comes from: the first tile of its action row (PAT-97, Q-180)
      origin: from,
      type: i.kind.key,
      session: i.kind.key === "session",
    };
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
  });
  const weekInput = {
    days,
    present: boxes,
    ctx: sctx,
    today,
    nowMinute: date === today ? nowMinute : dayMinute(now, today, clock),
    weighings: series,
  };
  const scores = weekScores(weekInput);
  const bars = weekBars(weekInput);
  // Water is one box in the timeline (WaterRow): its drinks are not rows of their own.
  // An area's Diario: its own kinds only (Oggi: all).
  const mine = (i: (typeof items)[number]) =>
    area === "oggi" || areaOf(i.kind.domain) === area;
  const notWater = (i: (typeof items)[number]) => i.kind.key !== "water" && mine(i);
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
    costDays: food ? wide : [],
  });
  // An entry ticked done from ⊕: its toast on arrival, with «Annulla».
  const { fatto, previsto } = await searchParams;
  const ticked =
    typeof fatto === "string"
      ? items.find((i) => i.id === fatto && i.status === "done")
      : undefined;
  const arrived = ticked
    ? { id: ticked.id, text: present(ticked).title + " · fatto" }
    : previsto === "1"
      ? // MOD-15: saved as «fatto» at a time or on a day after now.
        { text: "Salvato come previsto: è dopo adesso" }
      : null;
  const timedRows = day.timed
    .filter(notWater)
    .map((i) => ({ ...row(i), minute: i.minute! }));
  // Each meal its own box, a role's meals one after the other (his §205: «se ci sono altri pasti
  // sempre a cena questa cosa semplicemente si ripete»); no group box any more.
  const rows = timedRows;
  const untimed = day.untimed.filter(notWater).map(row);
  const drinks = items.filter((i) => i.kind.key === "water" && i.status === "done");
  const lastDrink = Math.max(-1, ...drinks.map((i) => i.minute ?? -1));
  // the dock (PAT-99) and the add it is, shut (Q-265 (a)); what is done for the day leaves it
  const {
    dock,
    intakeDays,
    intakes,
    whole: dockWhole,
    adds,
    cibi,
  } = await readDayDock(db, owner, {
    today,
    date,
    food,
    area,
    choices,
    judge: { targets, micros, estimates: kinds, valueRef, weights: known.weights },
  });
  // a kind's row in the add: the voto its shut box shows on the day (Q-291 (a): sonno, peso)
  const kindVoti = new Map(
    items.flatMap((i) => {
      const sc = weighScore(i, items, sctx) ?? sleepScore(i, items, sctx);
      return sc ? [[kindKey(i.kind.key), sc] as const] : [];
    }),
  );
  // the acqua's: the day's one acqua box (its glasses folded into it)
  const waterVoto = waterOf(items, sctx).box.score;
  if (waterVoto) kindVoti.set(kindKey(DOCK_WATER), waterVoto);
  adds.things = adds.things.map((t) =>
    kindVoti.has(t.key) && !t.entry.score
      ? { ...t, entry: { ...t.entry, score: kindVoti.get(t.key)! } }
      : t,
  );
  // the marche and packs of the cibi on this day's lines: each line's drop-down (Q-238 (a))
  const onDay = new Set(items.flatMap((i) => i.lines.flatMap((l) => l.itemId ?? [])));
  const marche = choices.filter((c) => c.productId && c.foodId && onDay.has(c.foodId));
  const packs =
    marche.length > 0 ? await readPacks(db, owner, date) : new Map<string, Pack[]>();
  const brands: Record<string, Brands[string][number][]> = {};
  for (const c of marche) {
    // its voto as its box in the Elenco: the same judge, per 100 kcal (Q-292 (a))
    const est = lineEstimates({ itemId: c.foodId, productId: c.productId }, kinds);
    const score = foodScore(
      asBought(c),
      est,
      targets,
      micros,
      est?.["group"],
      known.weights,
      valueRef,
    );
    (brands[c.foodId!] ??= []).push({
      id: c.productId!,
      name: c.brand ?? c.name,
      ...(score ? { score } : {}),
      packs: (packs.get(c.productId!) ?? []).map((k) => ({
        id: k.id,
        name: k.name,
        ...(k.cents ? { cents: k.cents } : {}),
        ...(k.size ? { size: k.size } : {}),
      })),
    });
  }
  // the water's value is its instrument, grown into the week's glasses when open (§276)
  const waterAt =
    date <= today && food
      ? waterGrown(
          days.map((d) => ({
            day: d.day,
            items: d.day === date ? items : [...d.timed, ...d.untimed],
          })),
          sctx,
        )
      : null;
  const waterNow = waterOf(items, sctx);
  const waterEntry = waterNow.box;
  // how many times each «assunzione» was taken on this day, against his usual (Q-96 (a))
  const takenToday = takenOn(items);
  const water =
    date <= today && food
      ? {
          entry: waterAt
            ? (({ strip: _s, pills: _p, ...e }) => ({ ...e, gauge: waterAt.gauge }))(
                waterEntry,
              )
            : waterEntry,
          grown: waterAt?.at ?? null,
          minute: lastDrink >= 0 ? lastDrink : (nowMinute ?? 12 * 60),
          drinks: drinks.map((i) => ({
            id: i.id,
            time: i.minute !== null ? F.time(i.minute) : "—",
            ml: Math.round(Number(i.values["ml"] ?? 0)),
          })),
          add: addWater.bind(null, date),
          setMl: setDrinkMl,
          remove: removeEntry,
        }
      : null;
  const planned = fromPlan.filter((r) => area === "oggi" || areaOfFam(r.fam) === area);
  const todayStep = (plans.get(date)?.cycles ?? []).find(
    (c) => !c.rest && !c.skipped,
  )?.label;
  // Corpo today, nothing running: the two routines trained most, to start now (map D:
  // Palestra's «Inizia» on top of Corpo · Diario, architecture.md §10).
  const routines =
    area === "corpo" &&
    date === today &&
    !items.some((i) => i.kind.key === "session" && isRunning(i))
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
    <main className="k-page has-bd">
      <PendingVoci>
        {/* The day is the title; the add is the dock open (Q-273 (a)); an area: its chips (PAT-95) */}
        <section className="k-block g3 k-top">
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
        </section>
        {routines.length > 0 && (
          <section className="k-section g2" aria-label="Allenati">
            <h2>Allenati</h2>
            {routines.map((r) => (
              <form key={r.id} action={startGym.bind(null, r.id)}>
                <button type="submit" className="k-pick">
                  <Box
                    density="row"
                    rail={false}
                    entry={{
                      fam: "train",
                      of: { kind: "session" },
                      title: r.name,
                      meta:
                        F.plural(r.exercises.length, "esercizio", "esercizi") +
                        (r.uses ? " · " + r.uses + " volte in 90 giorni" : "") +
                        " · inizia adesso",
                    }}
                  />
                </button>
              </form>
            ))}
            <a className="k-link" href="/palestra">
              Altre schede ›
            </a>
          </section>
        )}
        {food && whole && (
          <section className="k-block g3" aria-label="Il giorno" id="oggi-giorno">
            {/* the day's card without levels (W-47 task 4; his round 3): what is tapped grows in
              place; the old levels' goal and cost are small facts, «Ricalcola» at the hours' head
              (Q-233 (a)) */}
            <DayCard
              d={{
                title: "Il giorno",
                now: nowMinute,
                weather: weather
                  ? {
                      sky: skyOf(weather.w.code).icon,
                      temp:
                        weather.w.nowC === null ? "–" : Math.round(weather.w.nowC) + "°",
                      word: skyOf(weather.w.code).word || weather.p.name,
                      panel: (
                        <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                      ),
                    }
                  : undefined,
                score: score ?? null,
                energy: card?.e ?? null,
                hours: card?.hours ?? null,
                nutrients: whole.nutrients,
                facts,
              }}
            />
          </section>
        )}
        {food && whole && card?.e && (
          // Scrolled past, the card's two bars stay at the top, the pasto in view lit (his §146,
          // §150; his 2 Dec, Q-257)
          <PartsBand
            energy={card.e}
            anchor="oggi-giorno"
            label="Il giorno"
            sky={skyStyle(nowMinute)}
          />
        )}
        <section className="k-section g3" aria-label="La giornata">
          {empty && date <= today ? (
            <p className="k-empty k-meta">Niente in questa giornata.</p>
          ) : (
            <DayView
              add={adds}
              actions={{
                changeStatus,
                swapTime,
                removeEntry,
                setLineQuantity,
                setVoceNum,
                addLine,
                removeLine,
                restoreLine,
                setLineBrand,
                putLineBrand,
                setServings,
                setTime,
                bringBack,
                removePlanned,
                bringBackAll,
              }}
              water={water}
              cibi={cibi}
              brands={brands}
              fromPlan={planned}
              arrived={arrived}
              rows={rows}
              untimed={untimed}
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
                  .filter((i) => i.kind.key === "meal" && i.status !== "skipped")
                  .map((i) => String(i.values["role"] ?? i.subcategory ?? "")),
              }}
            />
          )}
          {area === "oggi" && date <= today && (
            <DayClose closed={closed} close={closeDay.bind(null, date)} />
          )}
        </section>
        {/* The dock (PAT-99), stuck above the bar; open, the add (Q-131 (a)) */}
        {dock && (
          <DayDock
            day={date}
            row={dockLeft(dockWhole, {
              taken: takenToday,
              usual: usualADay(intakeDays ?? []),
              water: water ? { drunk: waterNow.drunk, need: waterNow.need } : null,
            })}
            whole={dockWhole}
            all={intakes}
            dock={dock}
            steps={priced?.steps.total ?? null}
            water={!!water}
            add={{ ...adds, at: null }}
            actions={{
              logIntake,
              logSteps,
              addWater: addWater.bind(null, date),
              remove: removeEntry,
              setNum: setVoceNum,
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
      </PendingVoci>
    </main>
  );
}
