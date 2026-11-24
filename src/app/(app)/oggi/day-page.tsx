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
import { dayHero } from "@/features/day/day-hero";
import { withWhy } from "./elenco/meal-box";
import { notFound } from "next/navigation";
import { plan } from "@/i18n/plan";
import {
  Box,
  DateNav,
  F,
  Glyph,
  energyStrip,
  DayHero,
  Nutrients,
  NutrientsL0,
  PartsBand,
  weekOf,
  AreaFilter,
  type Area,
  type DayBars,
} from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { common } from "@/i18n/common";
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
import { dockRow, readDock } from "@/core/account/dock";
import { readPlace } from "@/core/account/place";
import { weatherChips } from "@/app/_server/weather";
import { WeatherCard } from "@/features/day/WeatherCard";
import { QuickIntakes } from "@/features/day/QuickIntakes";
import { doseWords } from "@/features/day/intake-words";
import { startGym } from "../palestra/actions";
import {
  readGoals,
  readNumbers,
  readSpans,
  SLEEP_KINDS,
  weightProgress,
} from "@/core/goals";
import { ensureWeekTargets, mondayOf, plannedSessionCost } from "@/core/energy";
import {
  burnText,
  dayBurnLine,
  dayPieces,
  dayTotalText,
  rowBurns,
  tuneOf,
} from "@/features/day/burn";
import { planTag, cycleWords, readDayPlans, writeDayPlan } from "@/core/plans";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { planRows } from "./plan-rows";
import { skipStep } from "./[[...day]]/plan-actions";
import { readExercises, readRoutines } from "@/core/training";
import { readFoodChoices, readFoodEstimates, readIntakeUses } from "@/core/food/catalog";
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
  waterBox,
  weighScore,
  type ScoreContext,
  mealWhen,
} from "@/features/day/score";
import { OpenBox } from "@/features/day/OpenBox";
import { readPricedDay } from "@/features/day/priced";
import { weekRhythm } from "@/features/day/rhythm";
import {
  caffeineDoses,
  compoundsOf,
  withCompounds,
  type CompoundContext,
} from "@/features/day/compounds";
import { details, hasDetails } from "@/features/day/details";
import { isRunning, present, servingsOf } from "@/features/day/present";
import { readSessionScores } from "@/features/training/session-score";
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
  addLine,
  removeLine,
  restoreLine,
  setServings,
  setTime,
  logIntake,
  removePlanned,
  saveDockPins,
} from "./[[...day]]/actions";
import { DayClose } from "@/features/day/DayClose";
import { goalLine } from "@/features/day/goal-line";
import { AREA_HREF, areaOf, areaOfFam, areaHrefs } from "@/features/places";
import { costWords, entryCost, sumCosts } from "@/core/food/cost";
import { areaBars } from "@/features/day/area-bars";
import { creatineWords } from "@/core/food/creatine";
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
  const kinds = await readFoodEstimates(db, owner, days.flatMap(foodIds));
  const items = [...day.timed, ...day.untimed];
  // The finished sessions' scores, as the gym gives them (TRAIN-36).
  const sessionScores = await readSessionScores(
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
  const row = (i: (typeof items)[number]) => {
    const l0 = mealL0(i, targets, kinds, weightOn(series, date), micros);
    // Its foods with amounts, kcal and cost: a meal shows them behind its «Cibi» door.
    const d = details(i);
    const shown = {
      ...withCompounds(present(i), i, ctx),
      // A night in pieces: its box speaks for the whole night.
      ...(nightWordsOf(i, items, sctx) ?? {}),
    };
    const burn = burnText(burns?.get(i.kind.key === "steps" ? "steps" : i.id), tune);
    // A previsto says where it comes from (PAT-97): a blocco, else he put it on this day only.
    // A previsto says its ritmo as a tag that opens it (proposal §32): the ciclo's step that
    // holds its blocco («PPLCR · Legs»), else its blocco; by hand: «solo questo giorno».
    const step = i.blockId
      ? plans.get(date)?.cycles.find((c) => c.blockIds.includes(i.blockId!))
      : undefined;
    const from: { t: string; href?: string } | null =
      i.status !== "planned"
        ? null
        : step
          ? {
              t: step.cycle + " · " + step.label,
              href: "/oggi/ciclo/" + step.cycleId + "?giorno=" + date,
            }
          : i.blockId
            ? { t: plan.day.fromPlan, href: "/oggi/blocco/" + i.blockId }
            : { t: plan.day.onlyThisDay };
    const pills = [
      ...(shown.pills ?? []),
      ...(burn ? [{ t: burn }] : []),
      ...(from ? [from] : []),
    ];
    return {
      ...shown,
      ...(pills.length > 0 ? { pills } : {}),
      ...withScore(
        // the criteria carry «Come valutiamo»'s words, as in the Elenco (his §251; PAT-105)
        mealWhy(
          mealScore(
            i,
            targets,
            kinds,
            micros,
            null,
            mealWhen(i, items, weightOn(series, date)),
            known.weights,
          ),
        ) ??
          weighScore(i, items, sctx) ??
          sleepScore(i, items, sctx) ??
          sessionScores.get(i.id),
      ),
      l0,
      details: hasDetails(d) ? d : null,
      servings: servingsOf(i),
      id: i.id,
      status: i.status,
      running: isRunning(i),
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
  const food = area === "oggi" || area === "cibo";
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
  const taken =
    food && date <= today ? await readIntakeUses(db, owner, addDays(today, -28)) : null;
  // «Al volo» (PAT-99): his pins first, then the «assunzioni» taken most in 28 days. With
  // neither there is no row (and no «Modifica»): the foods are not read for nothing.
  const pins = taken ? await readDock(db, owner) : [];
  // the cibi, read once: «Al volo» and the search that adds one to a voce (his §261)
  const choices = food ? await readFoodChoices(db, owner, today) : [];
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
  const quick = dockRow(pins, guesses, new Set(intakes.map((c) => c.foodId))).map((id) =>
    intakes.find((c) => c.foodId === id)!,
  );
  const water =
    date <= today && food
      ? {
          entry: waterBox(items, sctx),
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
      {/* The day is the title, the weather under it (ADR-0063, PAT-01; his O6, O8). An area's
          diary is the same page filtered: its chips lead back to «Tutto» (PAT-95). */}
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
          under={
            area === "oggi" ? (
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
          {/* Levels (VIS-40, «Oggi a livelli» step 3): closed = the verdict and where the energy
              comes from; open = kcal and the four macros; the limits and vitamins, then the
              energy, the goal, the cost and creatine, each behind a door. */}
          {/* the day's card as its own instrument (his §264, inbox 24 Nov): its sky by the
              hour, its energy building up against the target's pace, the voto, the andamenti;
              the levels and doors below it keep everything it had */}
          <DayHero
            d={{
              ...dayHero({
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
              }),
              macros: <NutrientsL0 data={whole.nutrients} />,
            }}
          />
          <OpenBox
            entry={{
              ...whole.entry,
              title: "Nutrienti e dettagli",
              // its criteria stay one tap away (PRD-19: nothing he had is lost)
              ...withScore(score),
              strip: energyStrip(whole.nutrients),
            }}
            levelKey="oggi.giorno.livelli"
            doors={[
              {
                key: "rest",
                label: common.doors.limits,
                panel: <Nutrients data={whole.nutrients} part="rest" />,
              },
              ...(priced ||
              line ||
              eatenCost ||
              plannedCost ||
              (creatine && !tookCreatine)
                ? [
                    {
                      key: "energy",
                      label: common.doors.energy,
                      ...(priced
                        ? { value: dayTotalText(priced, tune).replace(/\s*±.*/, "") }
                        : {}),
                      panel: (
                        <div className="k-stack g3">
                          {line && (
                            <a
                              className="k-line k-plain"
                              href="/oggi/andamento/obiettivi"
                            >
                              <Glyph of={{ fam: "goal" }} size="m" />
                              <span className="k-body">{line}</span>
                            </a>
                          )}
                          {priced && (
                            <div className="k-stack g2" aria-label="Energia del giorno">
                              <p className="k-body">
                                {dayBurnLine(
                                  priced,
                                  nowMinute === null ? null : nowMinute / 1440,
                                  plannedBurn,
                                  tune,
                                )}
                              </p>
                              {dayPieces(priced, tune).map((e) => (
                                <Box key={e.title} density="row" rail={false} entry={e} />
                              ))}
                              <a className="k-btn link" href="/oggi/andamento">
                                La settimana in Andamento ›
                              </a>
                            </div>
                          )}
                          {(eatenCost || plannedCost) && (
                            <p className="k-line g1 k-meta" aria-label="Costo del giorno">
                              <Glyph of={{ fam: "money" }} size="s" />
                              <span>
                                {[
                                  "Costo " + (eatenCost ?? "—"),
                                  plannedCost ? "ancora da mangiare " + plannedCost : "",
                                  wholeCost ? "a fine giornata " + wholeCost : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </p>
                          )}
                          {creatine && !tookCreatine && (
                            <p className="k-line g1 k-meta" aria-label="Creatina">
                              <Glyph of={{ fam: "drink", kind: "supplement" }} size="s" />
                              <span>Creatina · {creatineWords(creatine)}</span>
                            </p>
                          )}
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
          >
            <Nutrients data={whole.nutrients} part="main" />
            {thisWeek && targets?.basis?.expenditureKcal !== undefined && (
              <form action={recomputeTargets} className="k-line end">
                <button type="submit" className="k-btn link">
                  Ricalcola la settimana
                </button>
              </form>
            )}
          </OpenBox>
        </section>
      )}
      {food && whole && (
        // Scrolled past, the day shrinks to a band at the top: each meal a part, the one in view
        // lit (his §146, §150).
        <PartsBand
          data={dayByMeal(whole.nutrients, items, kinds, (i) => present(i).title)}
          anchor="oggi-giorno"
          label="Il giorno"
        />
      )}
      <section className="k-section g3" aria-label="La giornata">
        {empty && date <= today ? (
          <p className="k-empty k-meta">Niente in questa giornata.</p>
        ) : (
          <DayView
            actions={{
              changeStatus,
              swapTime,
              removeEntry,
              setLineQuantity,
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
      {(water || intakes.length > 0) && (
        <QuickIntakes
          day={date}
          items={quick}
          log={logIntake}
          remove={removeEntry}
          all={intakes}
          pins={pins}
          savePins={saveDockPins}
          water={
            water ? { label: String(water.entry.value ?? ""), add: water.add } : null
          }
        />
      )}
    </main>
  );
}
