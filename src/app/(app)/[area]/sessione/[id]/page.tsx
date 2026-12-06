/**
 * Gym mode for one session (`/corpo/sessione/<id>`, V-05; map D puts it in Corpo · Diario, architecture.md §10): the server reads the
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
import { readEntryWithDays } from "@/core/entries";
import { score, SESSION } from "@/core/engines/judgements";
import {
  DEFAULT_RAMP,
  learnRamp,
  learnTiming,
  missingVolume,
  opensGroup,
  rampHabit,
  rampsByLength,
  REST_FLOOR,
  sessionParts,
  warmupSets,
  weeklySets,
} from "@/core/engines/training";
import {
  adviseExercise,
  readExercises,
  readTrainingHistory,
  readWeekWork,
  readRoutines,
  readCreatineLines,
  sessionContext,
} from "@/core/training";
import { Gym, type GymExercise } from "@/features/training/Gym";
import { exerciseTrend } from "@/features/training/exercise-trend";
import { bestE1rm } from "@/core/training/log";
import { loadKey } from "@/features/training/gym-live";
import { sessionCube } from "@/features/training/session-cube";
import { scoredExercise } from "@/features/training/session-score";
import {
  contextFacts,
  MUSCLE_WORDS,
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
import { readCreatine } from "@/core/food/creatine-read";
import { readExerciseJudged } from "@/features/training/session-score";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  if (!session || session.kind.key !== "session") notFound();
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const ids = session.children.flatMap((c) => (c.item ? [c.item.id] : []));
  const [history, week, routines, judged] = await Promise.all([
    readTrainingHistory(db, owner, ids, id, session.day),
    readWeekWork(db, owner, session.day),
    session.item ? readRoutines(db, owner, session.day, catalog) : Promise.resolve([]),
    // each esercizio's sessions judged, as the Elenco reads them: the «+»'s rows with their voto
    // (W-117: the add's own boxes) and the time chart's Voto line (VIS-115)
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
  const scored: Parameters<typeof sessionParts>[0][number][] = [];
  const proposedAll: GymExercise["proposed"][] = [];
  // The person's own warm-up ramp from these exercises' past sessions, else the default.
  const pastSets = [...history.byExercise.values()].flat().map((h) => h.sets);
  const ramp = learnRamp(pastSets) ?? DEFAULT_RAMP;
  // Muscles already trained today (sets done): which groups are open, the heaviest loads.
  const musclesOf = (itemId: string | undefined) =>
    (itemId ? byId.get(itemId)?.muscles : undefined) ?? [];
  const startedGroups = session.children.filter((c) => c.sets.some((s) => !s.warmup));
  // every serie's end in the sessione: the wait before an esercizio's first serie (W-129 (8))
  const ends = session.children
    .flatMap((c) => c.sets.map((x) => x.endedAt?.getTime() ?? null))
    .filter((t): t is number => t !== null);
  const endedBefore = (start: Date | null): number | null => {
    if (!start) return null;
    const before = ends.filter((t) => t <= start.getTime());
    return before.length ? Math.max(...before) : null;
  };
  const exercises: GymExercise[] = session.children.map((c) => {
    const e = c.item ? byId.get(c.item.id) : undefined;
    const p = e?.pattern ?? null;
    const h = c.item ? (history.byExercise.get(c.item.id) ?? []) : [];
    const dumbbells = usesDumbbells(c.item?.name ?? "", e?.equipment ?? null);
    const step = stepOf(c.item?.name ?? "", e, h, known.rack);
    const a = adviseExercise({
      pattern: p,
      unilateral: e?.unilateral ?? false,
      step,
      history: h,
      timing,
      settings: { restS: e?.restS ?? undefined, setupS: e?.setupS ?? undefined },
    });
    const { proposed, scored: one } = scoredExercise(c, a, tired);
    // TR-20, TR-23: the last time set by set, the most reps at each load before today
    const lastSets = (h.at(-1)?.sets ?? [])
      .filter((t) => !t.warmup)
      .map((t) => ({ reps: t.reps, loadKg: t.loadKg }));
    const records: Record<string, number> = {};
    for (const past of h)
      for (const t of past.sets)
        if (!t.warmup && t.reps !== null && t.loadKg !== null) {
          const k = loadKey(t.loadKg);
          records[k] = Math.max(records[k] ?? 0, t.reps);
        }
    proposedAll.push(proposed);
    // Warm-ups (session.md §5.1): only before the first work set of this exercise.
    const muscles = musclesOf(c.item?.id);
    const others = startedGroups.filter((o) => o.id !== c.id);
    const workKg = proposed[0]?.loadKg != null ? Number(proposed[0].loadKg) : null;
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
          }).map((w) => ({ reps: w.reps, loadKg: String(w.loadKg) }));
    scored.push(one);
    const kgStep = workKg === null ? 1 : step(workKg);
    return {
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
      proposed,
      skipped: c.status === "skipped",
      warmups,
      // Q-112 (a): the ramp of each length, for «+ / − Riscaldamento»
      ramps:
        c.sets.some((t) => !t.warmup) || e?.warmup === false
          ? []
          : rampsByLength(workKg, kgStep, pastSets).map((r) =>
              r.map((w) => ({ reps: w.reps, loadKg: String(w.loadKg) })),
            ),
      lastSets,
      records,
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
      done: c.sets.map((s, k) => {
        // The rest before it: from the previous set's end to its start, when both were timed;
        // before an esercizio's first serie, from the sessione's serie that ended last before
        // it (W-129 (8): the change of esercizio is a pausa too).
        const prevEnd =
          k > 0 ? (c.sets[k - 1]?.endedAt?.getTime() ?? null) : endedBefore(s.startedAt);
        const rest =
          prevEnd !== null && s.startedAt
            ? Math.round((s.startedAt.getTime() - prevEnd) / 1000)
            : null;
        return {
          position: s.position,
          reps: s.reps,
          loadKg: s.loadKg,
          rir: s.rir,
          durationS: s.durationS,
          warmup: s.warmup,
          loadEntry: s.loadEntry,
          restBeforeS: rest !== null && rest >= 0 && rest < 1800 ? rest : null,
          startedAt: s.startedAt?.getTime() ?? null,
          endedAt: s.endedAt?.getTime() ?? null,
          // a pair sx · dx (TR-13): when sx ended and dx began
          sides:
            s.sides?.[0].endedAt && s.sides[1].startedAt
              ? {
                  leftEnd: s.sides[0].endedAt.getTime(),
                  rightStart: s.sides[1].startedAt.getTime(),
                  left: s.sides[0].reps ?? s.sides[0].durationS,
                  right: s.sides[1].reps ?? s.sides[1].durationS,
                }
              : null,
        };
      }),
    };
  });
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
  // The box's head: the scheda, the minutes, the voto on what is done so far (TR-50).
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
  const cube = sessionCube(
    session,
    history,
    new Map(catalog.map((e) => [e.id, e.muscles])),
    week,
    session.day,
    proposedAll,
  );
  const done = session.status === "done";
  return (
    <Gym
      session={{
        id,
        entry,
        startedAt: session.start?.getTime() ?? null,
        done,
        readiness,
        // The person's rest after a warm-up set (59 s in the export of 29 Oct), at least the floor.
        warmupRestS: Math.round(
          Math.min(120, Math.max(REST_FLOOR.warmup, timing.warmupRestS)),
        ),
        transitionS: Math.round(timing.transitionS),
        secPerRep: timing.secPerRep,
        before: context ? contextFacts(context) : [],
        cube,
        toAdd,
        routine,
      }}
      exercises={exercises}
      // the «+»'s rows: each esercizio's own closed box, as the Elenco and Oggi's add draw it
      // (W-117, PAT-109): its icon, its name, its last session's voto; his most used first
      catalog={catalog.map((e) => {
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
      })}
      actions={{
        tick: tickSet,
        change: changeGymSet,
        side: changeGymSide,
        untick: untickSet,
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
