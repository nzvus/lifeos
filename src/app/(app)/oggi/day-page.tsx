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
import { mealPortion } from "@/core/food/portion-day";
import { readUsualShares } from "@/core/food/portion-read";
import { dayHero } from "@/features/day/day-hero";
import { withWhy } from "./elenco/meal-box";
import { notFound } from "next/navigation";
import {
  Box,
  DateNav,
  F,
  CriteriaPick,
  DayHero,
  DayHeroLead,
  skyStyle,
  Nutrients,
  NutrientsL0,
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
  readDayTargets,
  readMicroTargets,
} from "@/core/day";
import { addDays, instantAt, localParts, logicalDay } from "@/core/engines/time";
import { readSettings } from "@/core/account/settings";
import { DOCK_STEPS, dockLeft, dockRow, readDock, usualADay } from "@/core/account/dock";
import { readPlace } from "@/core/account/place";
import { weatherChips } from "@/app/_server/weather";
import { WeatherCard } from "@/features/day/WeatherCard";
import { skyOf } from "@/core/engines/environment";
import { DayDock } from "@/features/day/DayDock";
import { common } from "@/i18n/common";
import { dayReadings } from "@/features/day/readings";
import { takenOn } from "@/core/food/taken";
import { doseWords } from "@/features/day/intake-words";
import { startGym } from "../palestra/actions";
import { ADD_ACTS, AddHead, AddHeadTile } from "../aggiungi/add-acts";
import {
  readGoals,
  readNumbers,
  readSpans,
  SLEEP_KINDS,
  weightProgress,
} from "@/core/goals";
import { ensureWeekTargets, mondayOf, plannedSessionCost } from "@/core/energy";
import { burnText, dayNow, rowBurns, tuneOf, withSpend } from "@/features/day/burn";
import { planTag, cycleWords, readDayPlans, writeDayPlan } from "@/core/plans";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { planRows } from "./plan-rows";
import { skipStep } from "./[[...day]]/plan-actions";
import { readExercises, readRoutines } from "@/core/training";
import { readFoodChoices, readFoodEstimates, readIntakeDays } from "@/core/food/catalog";
import { dayByMeal, foodIds, mealL0 } from "@/features/day/nutrients";
import {
  dayScore,
  presentWeek,
  weekBars,
  weekScores,
  weightOn,
} from "@/features/day/day-score";
import {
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
import { DayEnergy } from "@/features/day/DayEnergy";
import { readPricedDay } from "@/features/day/priced";
import { weekRhythm } from "@/features/day/rhythm";
import { sessionGrown, type Grown } from "@/features/day/session-grown";
import { readVoceGrown } from "@/features/day/voce-grown-read";
import { fromTag } from "@/features/day/from-tag";
import {
  caffeineDoses,
  compoundsOf,
  intakeDose,
  withCompounds,
  type CompoundContext,
} from "@/features/day/compounds";
import { details, hasDetails } from "@/features/day/details";
import { isRunning, present, servingsOf } from "@/features/day/present";
import { readSessionViews } from "@/features/training/session-score";
import { DayView } from "@/features/day/DayView";
import {
  addWater,
  setDrinkMl,
  bringBack,
  bringBackAll,
  changeStatus,
  swapTime,
  closeDay,
  recomputeTargets,
  removeEntry,
  setLineQuantity,
  setVoceNum,
  addLine,
  removeLine,
  restoreLine,
  setServings,
  setTime,
  logIntake,
  logSteps,
  removePlanned,
  saveDockPins,
} from "./[[...day]]/actions";
import { DayClose } from "@/features/day/DayClose";
import { goalLine } from "@/features/day/goal-line";
import { AREA_HREF, areaOf, areaOfFam } from "@/features/places";
import { areaHrefs } from "@/features/area-chips";
import { costWords, entryCost, sumCosts } from "@/core/food/cost";
import { areaBars } from "@/features/day/area-bars";
import { readCreatine } from "@/core/food/creatine-read";
import { usualBedMinute } from "@/core/food/compounds";
import { isEaten } from "@/core/kinds";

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
  const thisWeek = mondayOf(date) === mondayOf(today);
  // Today's Piano written as previsti on its first read (PL-40): never a day to come or gone.
  if (date === today) await writeDayPlan(db, owner, today, clock);
  const [days, micros, plans, , closed] = await Promise.all([
    loadDays(db, owner, week[0]!, to, known),
    readMicroTargets(db, owner, date),
    readDayPlans(db, owner, week[0]!, week[6]!, today),
    date <= today ? ensureWeekTargets(db, owner, date, clock) : null,
    date <= today ? readClosure(db, owner, date) : null,
  ]);
  // Each day's targets: its own decision, else the week's with the food goals (PL-61).
  const dayTargets = new Map(
    await Promise.all(
      [...new Set([...scored, date])].map(
        async (d) => [d, await readDayTargets(db, owner, d)] as const,
      ),
    ),
  );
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
  const [weighings, goals, nights, profile] = await Promise.all([
    readNumbers(db, owner, "weigh_in", "weightKg", addDays(date, -27), to),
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
  const spent = whole && withSpend(whole.nutrients, priced, at, plannedBurn, tune);
  const progress = goal
    ? weightProgress(series, { value: goal.value!, since: goal.since, by: goal.by }, date)
    : null;
  const line = progress ? goalLine(progress, goal!.by) : null;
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
  // A day with a dose says it on the dose's row; the others in «Il giorno».
  const tookCreatine = items.some(
    (i) => i.status === "done" && compoundsOf(i, kinds).creatine > 0,
  );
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
    const l0 = mealL0(i, targets, kinds, kg, micros, mp);
    // Its foods with amounts, kcal and cost: a meal shows them behind its «Cibi» door.
    const made = stepOf.get(i.id);
    const d0 = details(i);
    // a reading's step from the one before, a tile in its box (ATT-160)
    const d =
      made === undefined
        ? d0
        : {
            ...d0,
            stats: [
              ...d0.stats,
              { key: "step", label: common.slots.step!, value: "+" + F.num(made, "") },
            ],
          };
    const shown = {
      ...withCompounds(present(i), i, ctx),
      // A night in pieces: its box speaks for the whole night.
      ...(nightWordsOf(i, items, sctx) ?? {}),
    };
    // the day's passi burn once, on the reading the day's count is read from (BD-40)
    const burn = burnText(
      i.kind.key === "steps"
        ? i.id === lastReading
          ? burns?.get("steps")
          : undefined
        : burns?.get(i.id),
      tune,
    );
    const from = fromTag(i, plans.get(date)?.cycles, date);
    // An assunzione's dose (§273) or a weigh-in (§277) is its instrument: its words live in it,
    // not as pills or meta; only a previsto's ritmo tag stays.
    const own: Grown | null =
      intakeDose(i, ctx) ??
      weighGrown(i, sctx) ??
      sleepGrown(i, items, sctx) ??
      sessionGrown(i, sessionViews.get(i.id)?.cube);
    const dose: Grown | null = own ?? rowGrownOf(i);
    const pills = [
      ...(dose ? [] : (shown.pills ?? [])),
      // a builder of its own says its burn in its panel; a row-grown voce keeps the pill
      ...(burn && !own ? [{ t: burn }] : []),
      ...(from ? [from] : []),
    ];
    const { meta, pills: _p, members, ...bare } = shown;
    return {
      ...bare,
      ...(meta && !dose ? { meta } : {}),
      // a session's drawings of its exercises: its tiles name them when grown (§283)
      ...(members && !dose?.facts && !dose?.cube ? { members } : {}),
      ...(dose ? { gauge: dose.gauge } : {}),
      ...(dose?.value && !bare.value ? { value: dose.value } : {}),
      ...(pills.length > 0 ? { pills } : {}),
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
      details: hasDetails(d) ? d : null,
      servings: servingsOf(i),
      grown: dose?.at ?? null,
      cube: dose?.cube ?? null,
      grownFacts: dose?.facts ?? [],
      id: i.id,
      status: i.status,
      running: isRunning(i),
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
  const costOf = (...status: string[]) =>
    costWords(
      sumCosts(
        items
          .filter((i) => isEaten(i.kind.key) && status.includes(i.status))
          .map((i) =>
            entryCost(
              i.lines,
              typeof i.values["servings"] === "string" ? i.values["servings"] : null,
              typeof i.values["priceCents"] === "string"
                ? Number(i.values["priceCents"])
                : null,
            ),
          ),
      ),
    );
  const eatenCost = food ? costOf("done") : null;
  const plannedCost = food ? costOf("planned") : null;
  // With something still planned, the day's end too: «previsto» alone read as a total
  // lower than what was already spent (his screenshot, 3 Nov).
  const wholeCost = food && plannedCost ? costOf("done", "planned") : null;
  const hero = dayHero({
    items,
    date,
    clock,
    score,
    targets,
    nowMinute,
    priced,
    tune,
    night,
    creatine,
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
  // «Al volo» (FOOD-44): his most used «assunzioni», one tap each, on Oggi and Cibo.
  const intakeDays =
    food && date <= today ? await readIntakeDays(db, owner, addDays(today, -28)) : null;
  const taken = intakeDays && new Map<string, number>();
  for (const d of intakeDays ?? [])
    taken!.set(d.itemId, (taken!.get(d.itemId) ?? 0) + d.n);
  // «Al volo» (PAT-99): his pins first, then the «assunzioni» taken most in 28 days, the
  // passi, the water; what is done for the day leaves the row.
  const dock =
    date <= today && (food || area === "corpo") ? await readDock(db, owner) : null;
  const pins = dock?.pins ?? [];
  const cibi = choices.flatMap((c) =>
    c.foodId && !c.productId ? [{ id: c.key, name: c.name, uses: c.uses }] : [],
  );
  const intakes =
    taken && (taken.size > 0 || pins.length > 0)
      ? choices
          .filter((c) => c.intake && c.foodId)
          .map((c) => ({
            foodId: c.foodId!,
            name: c.name,
            dose: doseWords(c.intake!.dose, c.unit, c.intake!.doseName),
            ...(c.drawing ? { of: c.drawing } : {}),
          }))
          .sort((a, b) => a.name.localeCompare(b.name, "it"))
      : [];
  const guesses = intakes
    .filter((c) => taken!.has(c.foodId))
    .sort((a, b) => taken!.get(b.foodId)! - taken!.get(a.foodId)!)
    .map((c) => c.foodId);
  const dockWhole = dockRow(
    pins,
    guesses,
    new Set(intakes.map((c) => c.foodId)),
    dock?.off ?? [],
    // an area's Diario holds its own things only: the passi are not Cibo's
  ).filter((id) => id !== DOCK_STEPS || area !== "cibo");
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
      {/* The day is the title, «+» beside it adds in place (Q-58 (a)); an area: its chips (PAT-95) */}
      <AddHead acts={ADD_ACTS} asked={{ giorno: date, ...(area !== "oggi" && { area }) }}>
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
              add: <AddHeadTile />,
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
      </AddHead>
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
          {/* the day's card as its own instrument (his §264, inbox 24 Nov), with levels (his §267
              (b), VIS-70): 0 the hero · 1 the macros with their zones, the criteria · 2 every
              nutrient, the energy, the cost; the old «Nutrienti e dettagli» box is gone into them */}
          <DayHero
            d={{
              ...hero,
              ...(weather && {
                weather: {
                  sky: skyOf(weather.w.code).icon,
                  temp: weather.w.nowC === null ? "–" : Math.round(weather.w.nowC) + "°",
                  word: skyOf(weather.w.code).word || weather.p.name,
                  panel: (
                    <WeatherCard w={weather.w} place={weather.p.name} hour={wxHour} />
                  ),
                },
              }),
              macros: <NutrientsL0 data={whole.nutrients} />,
              levelKey: "oggi.giorno.hero",
              levels: [
                <>
                  <Nutrients data={spent || whole.nutrients} part="main" />
                  {thisWeek && targets?.basis?.expenditureKcal !== undefined && (
                    <form action={recomputeTargets} className="k-line end">
                      <button type="submit" className="k-btn link">
                        Ricalcola la settimana
                      </button>
                    </form>
                  )}
                  {score && <CriteriaPick data={score} />}
                </>,
                <>
                  <Nutrients data={whole.nutrients} part="rest" />
                  <DayEnergy
                    line={line}
                    priced={priced}
                    tune={tune}
                    eatenCost={eatenCost}
                    plannedCost={plannedCost}
                    wholeCost={wholeCost}
                    creatine={tookCreatine ? null : creatine}
                  />
                </>,
              ],
            }}
          />
        </section>
      )}
      {food && whole && (
        // Scrolled past, the day shrinks to a band at the top: each meal a part, the one in view
        // lit (his §146, §150).
        <PartsBand
          data={dayByMeal(whole.nutrients, items, kinds, (i) => present(i).title)}
          anchor="oggi-giorno"
          label="Il giorno"
          lead={<DayHeroLead d={hero} />}
          sky={skyStyle(nowMinute)}
        />
      )}
      <section className="k-section g3" aria-label="La giornata">
        {empty && date <= today ? (
          <p className="k-empty k-meta">Niente in questa giornata.</p>
        ) : (
          <DayView
            add={ADD_ACTS}
            actions={{
              changeStatus,
              swapTime,
              removeEntry,
              setLineQuantity,
              setVoceNum,
              addLine,
              removeLine,
              restoreLine,
              setServings,
              setTime,
              bringBack,
              removePlanned,
              bringBackAll,
            }}
            water={water}
            cibi={cibi}
            fromPlan={planned}
            arrived={arrived}
            rows={rows}
            untimed={untimed}
            now={
              nowMinute === null ? null : { minute: nowMinute, label: F.time(nowMinute) }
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
      {/* The dock (PAT-99): the water's steps and his pins, stuck above the bar on every scroll
          position; the water's own box is in the day's times (it was at the top since P4). */}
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
    </main>
  );
}
