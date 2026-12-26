/**
 * Gym mode for one session (`/corpo/sessione/<id>`, V-05; map D puts it in Body · Diario, architecture.md §10): the server reads the
 * session with its exercises and sets, each exercise's history of 120 days
 * and the person's timing, and E6's advice (dossiers/training.md §5): the
 * proposed sets with the learnt drop, the rest and where it comes from, the
 * trend, the timers; a readiness of 1–2 takes one set off each exercise.
 * The client trains and ticks.
 */
import { notFound, redirect } from "next/navigation";
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import type { DayItem } from "@lifeos/core/day";
import { readEntryWithDays } from "@lifeos/core/entries";
import { score, SESSION } from "@lifeos/core/engines/judgements";
import {
  DEFAULT_RAMP,
  learnRamp,
  learnTiming,
  missingVolume,
  opensGroup,
  rampHabit,
  rampsByLength,
  sessionParts,
  warmupSets,
  weeklySets,
} from "@lifeos/core/engines/training";
import {
  adviseExercise,
  openPlacesOf,
  readExercises,
  readTrainingHistory,
  readWeekWork,
  readRoutines,
  readCreatineLines,
  sessionContext,
} from "@lifeos/core/training";
import type { GymExercise } from "@/features/training/Gym";
import { HeldGym } from "@/features/training/HeldGym";
import { held } from "@/app/_server/held";
import { doneSetsOf, pausesOf } from "@/features/training/done-set";
import { exerciseTrend } from "@/features/training/exercise-trend";
import { bestE1rm } from "@lifeos/core/training/log";
import { loadKey } from "@/features/training/gym-live";
import { sessionCube } from "@/features/training/session-cube";
import { placesToday, scoredExercise } from "@/features/training/session-score";
import { changedOf } from "@/features/training/gym-opened";
import {
  contextFacts,
  MUSCLE_WORDS,
  rackOf,
  sessionBox,
  restSourceText,
  stepOf,
  usesDumbbells,
} from "@/features/training/present";
import {
  addGymExercise,
  changeGymSet,
  changeGymSide,
  finishGym,
  reopenGym,
  skipGymExercise,
  dropGymExercise,
  swapGym,
  saveRoutineGym,
  removeGym,
  readinessGym,
  setsGym,
  restGym,
  setupGym,
  tickSet,
  untickSet,
} from "../../../palestra/actions";
import { revertChange } from "@/app/(app)/oggi/[[...day]]/actions";
import { readCreatine } from "@lifeos/core/food/creatine-read";
import { readExerciseJudged } from "@/features/training/session-score";
import { hasParts } from "@lifeos/core/kinds/traits";
import { UUID } from "@lifeos/core/shapes";

export default async function GymPage({
  params,
}: {
  params: Promise<{ area: string; id: string }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { area, id } = await params;
  if (area !== "corpo") redirect("/corpo/sessione/" + id);
  if (!UUID.test(id)) notFound();
  const known = await ownerClock();
  // The session's day and the one before (the night, the 24 h: «Prima:») in one read.
  const [read, catalog] = await Promise.all([
    readEntryWithDays(db, owner, id, { before: 1, known }),
    readExercises(db, owner),
  ]);
  const session = read?.item;
  if (!session || !hasParts(session.kind)) notFound();
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const ids = session.children.flatMap((c) => (c.item ? [c.item.id] : []));
  const [history, week, routines, judged] = await Promise.all([
    readTrainingHistory(db, owner, ids, id, session.day),
    readWeekWork(db, owner, session.day),
    session.item ? readRoutines(db, owner, session.day, catalog) : Promise.resolve([]),
    // each exercise's sessions judged, as the Library reads them: the «+»'s rows with their score
    // (W-117: the add's own boxes) and the time chart's Score line (VIS-115)
    readExerciseJudged(db, owner, catalog, session.day, known.weights, known.rack),
  ]);
  // «Salva nella routine» only when today's exercises or order differ from it.
  const own = routines.find((r) => r.id === session.item?.id);
  const routine =
    own && own.exercises.map((e) => e.exerciseId).join() !== ids.join()
      ? { name: own.name }
      : null;
  // «Cosa aggiungere» (session.md §5.4): muscles under 10 weekly sets, with an exercise of theirs.
  const usedThisMonth = week.flatMap((w) => {
    const e = byId.get(w.exerciseId);
    return e ? [e] : [];
  });
  const toAdd = missingVolume(
    weeklySets(
      week.flatMap((w) =>
        Array.from({ length: w.sets }, () => ({ exercise: w.exerciseId })),
      ),
      new Map(
        usedThisMonth.map((e) => [
          e.id,
          { direct: e.muscles.slice(0, 1), indirect: e.muscles.slice(1) },
        ]),
      ),
    ),
    usedThisMonth,
  ).map(
    (x) =>
      (MUSCLE_WORDS[x.muscle] ?? x.muscle) +
      ": " +
      F.plural(x.sets, "serie", "serie") +
      " in 7 giorni · " +
      x.exercise.name,
  );
  const timing = learnTiming(history.sessions);
  const readiness = Number(session.values["readiness"] ?? 0) || null;
  const tired = readiness !== null && readiness <= 2;
  // How many warm-ups and their reps from these exercises' past sessions, else the default.
  const pastSets = [...history.byExercise.values()].flat().map((h) => h.sets);
  const ramp = learnRamp(pastSets) ?? DEFAULT_RAMP;
  // Muscles already trained today (sets done): which groups are open, the heaviest loads.
  const musclesOf = (itemId: string | undefined) =>
    (itemId ? byId.get(itemId)?.muscles : undefined) ?? [];
  const startedGroups = session.children.filter((c) => c.sets.some((s) => !s.warmup));
  // every set's end in the session: the wait before an exercise's first set (W-129 (8))
  const doneOf = doneSetsOf(session.children);
  const places = placesToday(session.children, byId);
  const openPlaces = placesToday(session.children, byId, openPlacesOf);
  // each exercise as proposed at a place among its main muscle's (TR-20)
  const readAt = (c: DayItem, ci: number, place: number) => {
    const e = c.item ? byId.get(c.item.id) : undefined;
    const p = e?.pattern ?? null;
    const h = c.item ? (history.byExercise.get(c.item.id) ?? []) : [];
    const dumbbells = usesDumbbells(c.item?.name ?? "", e?.equipment ?? null);
    const step = stepOf(c.item?.name ?? "", e, h, known.rack);
    const rack = rackOf(c.item?.name ?? "", e, known.rack);
    const a = adviseExercise({
      pattern: p,
      unilateral: e?.unilateral ?? false,
      step,
      history: h,
      now: { place, day: session.day },
      timing,
      settings: { restS: e?.restS ?? undefined, setupS: e?.setupS ?? undefined },
    });
    const { proposed, scored: one } = scoredExercise(c, a, tired);
    // TR-20, TR-23: the last time at this place set by set, the most reps at each load before today
    const lastSets = a.last
      .filter((t) => !t.warmup)
      .map((t) => ({ reps: t.reps, loadKg: t.loadKg }));
    const records: Record<string, number> = {};
    for (const past of h)
      for (const t of past.sets)
        if (!t.warmup && t.reps !== null && t.loadKg !== null) {
          const k = loadKey(t.loadKg);
          records[k] = Math.max(records[k] ?? 0, t.reps);
        }
    // Warm-ups (session.md §5.1): only before the first work set of this exercise.
    const muscles = musclesOf(c.item?.id);
    const others = startedGroups.filter((o) => o.id !== c.id);
    const workKg = proposed[0]?.loadKg != null ? Number(proposed[0].loadKg) : null;
    // his rack as the stored load's unit, a pair's total (W-222): warm-ups only on dumbbells he has
    const pairs = rack?.map((x) => x * 2) ?? null;
    const heaviest = others
      .filter((o) => musclesOf(o.item?.id).some((m) => muscles.includes(m)))
      .flatMap((o) => o.sets.filter((t) => !t.warmup).map((t) => Number(t.loadKg ?? 0)));
    // TR-03; «Riscaldamento: no» on the exercise (target.md §7.4) proposes none.
    const warmups =
      c.sets.some((t) => !t.warmup) || e?.warmup === false
        ? []
        : warmupSets({
            workKg,
            step: workKg === null ? 1 : step(workKg),
            ramp,
            opens: opensGroup(
              muscles[0] ?? null,
              new Set(others.map((o) => musclesOf(o.item?.id)[0] ?? "")),
            ),
            heaviestToday: heaviest.length ? Math.max(...heaviest) : null,
            habit: rampHabit(h.map((x) => x.sets.filter((t) => t.warmup).length)),
            loads: pairs,
          }).map((w) => ({ reps: w.reps, loadKg: String(w.loadKg) }));
    const kgStep = workKg === null ? 1 : step(workKg);
    const exercise: GymExercise = {
      entryId: c.id,
      exerciseId: c.item?.id ?? null,
      name: c.item?.name ?? "Esercizio",
      pattern: p,
      of: {
        ...(p ? { pattern: p } : {}),
        ...(e?.equipment ? { equipment: e.equipment } : {}),
      },
      unilateral: e?.unilateral ?? false,
      dumbbells,
      stepKg: kgStep / (dumbbells ? 2 : 1),
      ...(rack ? { rack } : {}),
      proposed,
      skipped: c.status === "skipped",
      warmups,
      // Q-112 (a): the ramp of each length, for «+ / − Riscaldamento»
      ramps:
        c.sets.some((t) => !t.warmup) || e?.warmup === false
          ? []
          : rampsByLength(workKg, kgStep, pastSets, pairs).map((r) =>
              r.map((w) => ({ reps: w.reps, loadKg: String(w.loadKg) })),
            ),
      lastSets,
      records,
      dropReps: a.drop,
      restS: a.afterPairS ?? a.restS,
      restWords:
        restSourceText(a.restSource, a.restChange) +
        (a.afterPairS !== null ? " · dopo i due lati" : ""),
      sideS: a.sideS,
      betweenS: a.betweenS,
      setupS: a.setupS,
      // its time chart (VIS-115, W-111): the 90 days before today, warm-ups left out
      trend: exerciseTrend(
        h.map((x) => {
          const sets = x.sets.filter((t) => !t.warmup);
          return { day: x.day, sessionId: x.sessionId, sets, best: bestE1rm(sets) };
        }),
        new Map(
          (c.item ? (judged.voti.get(c.item.id) ?? []) : []).map((x) => [
            x.sessionId,
            x.score.value ?? null,
          ]),
        ),
      ),
      // each by its row's id: the gym knows a set by it, never by its place (ADR-0070)
      done: doneOf[ci]!.map((d, k) => ({ ...d, id: c.sets[k]!.id })),
    };
    return { exercise, proposed, last: a.last, scored: one };
  };
  const planned = session.children.map((c, ci) => readAt(c, ci, places.get(c.id) ?? 0));
  // one opened before another planned earlier (W-221): what it is when it is the next begun
  const opened = session.children.map((c, ci) => {
    const place = openPlaces.get(c.id) ?? 0;
    return place === (places.get(c.id) ?? 0) ? null : readAt(c, ci, place);
  });
  const scored = planned.map((x) => x.scored);
  // The night and the 24 h need two days; creatine its own narrow read.
  const days = read!.days;
  const [creatine, stores] = session.start
    ? await Promise.all([
        readCreatineLines(db, owner, session.day),
        // The stores it was done at (FOOD-21, dossiers/compounds.md).
        readCreatine(db, owner, session.day).then((c) => c?.stores ?? null),
      ])
    : [[], null];
  const context = session.start
    ? sessionContext(days, session.start, session.day, readiness, creatine, stores)
    : null;
  // The session so far (the board): its score on what is done — the exercise
  // in progress counts only the sets reached — and where its sets went.
  const finished = session.status === "done";
  const touched = scored.filter((x) => x.done.some((d) => !d.warmup));
  const soFar = finished
    ? scored
    : touched.map((x, i) =>
        i === touched.length - 1
          ? {
              ...x,
              proposed: x.proposed.slice(
                0,
                Math.max(1, x.done.filter((d) => !d.warmup).length),
              ),
            }
          : x,
      );
  // A finished session: its logged minutes; in progress: since it began.
  const logged = Number(session.values["durationMin"] ?? NaN);
  const elapsed =
    finished && Number.isFinite(logged)
      ? Math.round(logged)
      : session.start
        ? Math.round(
            ((finished && session.end ? session.end : new Date()).getTime() -
              session.start.getTime()) /
              60_000,
          )
        : null;
  // The box's head: the routine, the minutes, the score on what is done so far (TR-50).
  const scoredBox =
    touched.length > 0
      ? sessionBox(
          score(SESSION, sessionParts(soFar), known.weights["session"]),
          elapsed,
          [],
          finished,
        )
      : null;
  const entry = {
    fam: "train" as const,
    sub: "strength",
    title: session.item?.name ?? "Sessione",
    ...(elapsed !== null ? { value: F.num(elapsed, "min") } : {}),
    ...(scoredBox?.score ? { score: scoredBox.score } : {}),
  };
  // The session as its cube (PAT-106): what is done solid, what is proposed dashed.
  const cubeOf = (list: readonly ReturnType<typeof readAt>[]) =>
    sessionCube(
      session,
      history,
      new Map(catalog.map((e) => [e.id, e.muscles])),
      week,
      session.day,
      list.map((x) => x.proposed),
      list.map((x) => x.last),
    );
  const cube = cubeOf(planned);
  const openParts = opened.some(Boolean)
    ? cubeOf(planned.map((x, i) => opened[i] ?? x)).parts
    : [];
  const exercises = planned.map(({ exercise }, i): GymExercise => {
    const o = opened[i];
    return o
      ? {
          ...exercise,
          opened: { exercise: changedOf(exercise, o.exercise), part: openParts[i]! },
        }
      : exercise;
  });
  const done = session.status === "done";
  return (
    <HeldGym
      // its four lists held: a set changed brings again only its pieces (DT-62, task 4)
      session={{
        id,
        entry,
        startedAt: session.start?.getTime() ?? null,
        done,
        readiness,
        ...pausesOf(timing),
        secPerRep: timing.secPerRep,
        before: context ? contextFacts(context) : [],
        cube: {
          ...cube,
          parts: await held(cube.parts),
          sessions: await held(cube.sessions),
        },
        toAdd,
        routine,
      }}
      exercises={await held(exercises)}
      // the «+»'s rows: each exercise's own closed box, as the Library and Today's add draw it
      // (W-117, PAT-109): its icon, its name, its last session's score; his most used first
      catalog={await held(
        catalog.map((e) => {
          const score = judged.voti.get(e.id)?.[0]?.score;
          return {
            id: e.id,
            name: e.name,
            aliases: e.aliases,
            uses: e.life.uses,
            entry: {
              fam: "train",
              of: {
                ...(e.pattern ? { pattern: e.pattern } : {}),
                ...(e.equipment ? { equipment: e.equipment } : {}),
              },
              title: e.name,
              ...(score ? { score } : {}),
            },
          };
        }),
      )}
      actions={{
        tick: tickSet,
        change: changeGymSet,
        side: changeGymSide,
        untick: untickSet,
        revert: revertChange,
        add: addGymExercise,
        finish: finishGym,
        reopen: reopenGym,
        skip: skipGymExercise,
        drop: dropGymExercise,
        swap: swapGym,
        saveRoutine: saveRoutineGym,
        remove: removeGym.bind(null, session.day),
        readiness: readinessGym,
        sets: setsGym,
        rest: restGym,
        setup: setupGym,
      }}
    />
  );
}
