/**
 * features/training/session-score.ts — one session's score (E7 «Training
 * session»: progression, volume, effort, rests) built the same way for the
 * gym and for the session's box on Today and Body (ledger TRAIN-36: «la
 * palestra non sembra averne»). An exercise is scored against what E6
 * proposed for it from the sessions before (`adviseExercise`), one set
 * fewer on a tired day, with the rests measured between its working sets.
 */
import { hasParts } from "@lifeos/core/kinds/traits";
import type { Db } from "@lifeos/core/db/db";
import { kept } from "@lifeos/core/db/kept";
import type { DayItem } from "@lifeos/core/day";
import { score, SESSION, usualBand, type Score } from "@lifeos/core/engines/judgements";
import {
  constancy,
  learnTiming,
  sessionCuts,
  sessionParts,
  type MuscleDays,
  type ScoredExercise,
} from "@lifeos/core/engines/training";
import type { Owner } from "@lifeos/core/identity/owner";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { sizeSets } from "@lifeos/core/training/plan";
import { secondsLeft } from "./gym-control";
import type {
  HistoryRows,
  HistorySession,
  TrainingHistory,
} from "@lifeos/core/training/history";
import type { WeightBook } from "@lifeos/core/account/weights";
import type { Rack } from "@lifeos/core/engines/training";
import {
  adviseExercise,
  HISTORY_DAYS,
  historyOf,
  mainMuscle,
  placesOf,
  readExercises,
  readHistoryRows,
  readMuscleDays,
  readTrainingHistory,
  readWeekWork,
} from "@lifeos/core/training";
import type { CubeData } from "@lifeos/kit";
import { sessionCube } from "./session-cube";
import { rackOf, sessionBox, stepOf } from "./present";
import { doneSetsOf, pausesOf, type SetPart } from "./done-set";
import { exerciseTrend } from "./exercise-trend";
import { bestE1rm } from "@lifeos/core/training/log";

type Advice = ReturnType<typeof adviseExercise>;
/** An exercise's advice from its sessions before `now`, at its place in it (TR-20). */
type AdviseFor = (
  exerciseId: string,
  before: readonly HistorySession[],
  now: Pick<HistorySession, "place" | "day">,
) => Advice;
/** An exercise's main muscle's days (`readMuscleDays`), for its costanza's standard (TR-50). */
type MuscleOf = (exerciseId: string | undefined) => MuscleDays | null;

/** One exercise of the session as the score reads it, and the sets proposed for it. */
export function scoredExercise(
  c: DayItem,
  a: Advice,
  tired: boolean,
): { proposed: Advice["proposed"]; scored: ScoredExercise } {
  // Readiness 1–2 (v1 ADR-0049): the same load, one set fewer.
  const fewer = tired && a.proposed.length > 1 ? a.proposed.slice(0, -1) : a.proposed;
  // the set he set for today win over both (Q-379 (a))
  const set = Number(c.values["sets"] ?? NaN);
  const proposed = sizeSets(
    fewer,
    Number.isInteger(set) ? set : null,
    c.sets.filter((s) => !s.warmup).length,
  );
  // This session's measured rests between working sets (not from one side to the other).
  const work = c.sets.filter((s) => !s.warmup);
  const rests = work.slice(1).flatMap((s, i) => {
    const prev = work[i]!;
    if (prev.side && s.side && prev.side !== s.side) return [];
    return prev.endedAt && s.startedAt
      ? [(s.startedAt.getTime() - prev.endedAt.getTime()) / 1000]
      : [];
  });
  return {
    proposed,
    scored: {
      role: a.role,
      range: a.range,
      proposed,
      done: c.sets.map((s) => ({
        reps: s.reps,
        loadKg: s.loadKg,
        warmup: s.warmup,
        rir: s.rir,
        side: s.side,
      })),
      restS: a.afterPairS ?? a.restS,
      rests,
    },
  };
}

/** Each exercise's place today (TR-20), by its entry: the session's children in their order. */
export const placesToday = (
  children: readonly DayItem[],
  byId: ReadonlyMap<string, Parameters<typeof mainMuscle>[0]>,
  /** `openPlacesOf`: each as if it were the next one begun (W-221). */
  of: typeof placesOf = placesOf,
): Map<string, number> =>
  of(
    children.map((c, position) => {
      const e = c.item ? byId.get(c.item.id) : undefined;
      return {
        id: c.id,
        muscle: e ? mainMuscle(e) : null,
        position,
        skipped: c.status === "skipped",
        sets: c.sets.filter((s) => s.done),
      };
    }),
  );

/** Its main muscle's days with this session's, from its first working set: in corso, its
 * exercises are not done yet, so `readMuscleDays` does not hold them. */
export function muscleNow(
  c: DayItem,
  day: string,
  muscleOf: MuscleOf,
): MuscleDays | null {
  const m = muscleOf(c.item?.id);
  return m && c.sets.some((t) => !t.warmup) ? { ...m, days: [...m.days, day] } : m;
}

/** Past sessions read for his usual progressione (R-298 (3)). */
const USUAL_SESSIONS = 6;

/**
 * His progressione in each of his last sessions (R-298 (3), MOD-43 history reference): every
 * exercise of a past session against what would have been proposed from the sessions before it,
 * scored as today's is. Oldest first; null where nothing could be compared. Pure.
 */
export function pastProgressions(
  byExercise: ReadonlyMap<string, readonly HistorySession[]>,
  adviseFor: AdviseFor,
): (number | null)[] {
  const sessions = new Map<string, { day: string; exercises: string[] }>();
  for (const [ex, list] of byExercise)
    for (const h of list) {
      const s = sessions.get(h.sessionId) ?? { day: h.day, exercises: [] };
      s.exercises.push(ex);
      sessions.set(h.sessionId, s);
    }
  return [...sessions]
    .sort((a, b) => a[1].day.localeCompare(b[1].day))
    .slice(-USUAL_SESSIONS)
    .map(([id, s]) => {
      const scored: ScoredExercise[] = s.exercises.map((ex) => {
        const all = byExercise.get(ex)!;
        const own = all.find((h) => h.sessionId === id)!;
        const a = adviseFor(
          ex,
          all.filter((h) => h.day < s.day),
          own,
        );
        const sets = own.sets;
        return {
          role: a.role,
          range: a.range,
          proposed: a.proposed,
          done: sets.map((t) => ({
            reps: t.reps,
            loadKg: t.loadKg,
            warmup: t.warmup,
            rir: t.rir,
          })),
          restS: a.restS,
          rests: [],
        };
      });
      return sessionParts(scored).progression;
    });
}

/**
 * The scores of a day's finished sessions with sets, as their boxes show them
 * (the gym's «La sessione»): session id → the box's score. A session with no
 * working set has none.
 */
export async function readSessionScores(
  db: Db,
  owner: Owner,
  sessions: readonly (DayItem & { day: string })[],
  known: { weights: WeightBook; rack: Rack | null },
): Promise<Map<string, NonNullable<ReturnType<typeof sessionBox>["score"]>>> {
  const views = await readSessionViews(db, owner, sessions, known);
  return new Map(
    [...views].flatMap(([id, v]) => (v.score ? [[id, v.score] as const] : [])),
  );
}

type BoxScore = NonNullable<ReturnType<typeof sessionBox>["score"]>;

/** Each past session's text once an object, as a small number: two that differ never share one. */
const sessionNumbers = new Map<string, number>();
const numberOf = new WeakMap<HistorySession, number>();
let lastNumber = 0;
function numbered(h: HistorySession): number {
  let n = numberOf.get(h);
  if (n === undefined) {
    const text = JSON.stringify(h);
    n = sessionNumbers.get(text);
    if (n === undefined) {
      if (sessionNumbers.size >= 4_000) sessionNumbers.clear();
      sessionNumbers.set(text, (n = lastNumber += 1));
    }
    numberOf.set(h, n);
  }
  return n;
}
/**
 * The advices given last, by the text of all they come from: a past session is judged again for its
 * chart, its exercises' and the usual progressione, on every day drawn after it (W-237 A1). An
 * advice is a function of these alone, so an old one is never wrong. `pace`: his seconds per
 * rep, when the exercise had too few of its own and they were read; null: any day's gives the same.
 */
const advised = new Map<string, { advice: Advice; pace: number | null }>();

/** What the gym proposes for an exercise from its sessions before (E6), as every reader asks. */
export const adviser = (
  byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
  timing: Pick<ReturnType<typeof learnTiming>, "secPerRep">,
  rack: Rack | null,
) => {
  const exercises = new Map<string | undefined, string>();
  return (
    id: string | undefined,
    h: readonly HistorySession[],
    now: Pick<HistorySession, "place" | "day">,
  ): Advice => {
    const e = id ? byId.get(id) : undefined;
    let of = exercises.get(id);
    if (of === undefined) {
      const { name, pattern, unilateral, equipment, loadStepKg, restS, setupS } = e ?? {};
      of = JSON.stringify([
        [name, pattern, unilateral, equipment, loadStepKg, restS, setupS],
        rack,
      ]);
      exercises.set(id, of);
    }
    const key = `${of} ${now.place} ${now.day} ${h.map(numbered).join(" ")}`;
    const had = advised.get(key);
    if (had && (had.pace === null || had.pace === timing.secPerRep)) return had.advice;
    let pace: number | null = null;
    const advice = adviseExercise({
      pattern: e?.pattern ?? null,
      unilateral: e?.unilateral ?? false,
      step: stepOf(e?.name ?? "", e, h, rack),
      history: h,
      now,
      timing: {
        get secPerRep() {
          return (pace = timing.secPerRep);
        },
      },
      settings: { restS: e?.restS ?? undefined, setupS: e?.setupS ?? undefined },
    });
    if (advised.size >= 4_000) advised.clear();
    advised.set(key, { advice, pace });
    return advice;
  };
};

/** A session as its box draws it: its score and its cube. */
export type SessionView = {
  score: BoxScore | null;
  cube: CubeData;
  trend: SessionTrend | null;
  /** A routine of the day's expected minutes, as the gym counts the time left (Q-407 (a)). */
  minutes: number | null;
  /** Its exercises's set by the cube's part key, changed on the day (W-129 (23), ACT-13). */
  serie: Record<string, SetPart>;
  /** The pausa after a warm-up and the change of exercise (the gym card's bars). */
  pauses: ReturnType<typeof pausesOf>;
};

const isSession = (s: DayItem) => hasParts(s.kind);

/**
 * Which sessions get their score and cube: a finished one, and one in progress (begun, not ended —
 * «in corso · Riprendi», write.ts) — his 25 Nov: «quando interrompi la sessione gym per poi
 * riprendere, la tile è ancora della vecchia versione» (R-291 (a)). Either holds a working set.
 */
export function drawnAsCube(s: DayItem): boolean {
  const going = s.status === "planned" && s.start !== null && s.end === null;
  return (
    isSession(s) &&
    (s.status === "done" || going) &&
    s.children.some((c) => c.sets.some((t) => !t.warmup))
  );
}

/**
 * A session not done with no working set yet (put by the Piano, or begun and left): open, it
 * is the done box's own chart with every proposed set hatched — its routine of the day (PAT-106;
 * his W-139 «la scheda vera del giorno», Q-407 (a)).
 */
export function drawnAsRoutine(s: DayItem): boolean {
  return (
    isSession(s) && s.status === "planned" && s.children.length > 0 && !drawnAsCube(s)
  );
}

/**
 * A day's finished sessions as their boxes draw them, from one read of their history: the score
 * and the cube (PAT-106; his §284) — session id → both.
 */
export async function readSessionViews(
  db: Db,
  owner: Owner,
  sessions: readonly (DayItem & { day: string })[],
  /** What the day's clock read with the settings: his weights and his rack (Q-361 (a)). */
  known: { weights: WeightBook; rack: Rack | null },
): Promise<Map<string, SessionView>> {
  const done = sessions.filter((s) => drawnAsCube(s) || drawnAsRoutine(s));
  if (done.length === 0) return new Map();
  // not computed again while nothing it reads was written (DT-63): its inputs are these
  // sessions, his weights and rack, and what it reads; no clock (`done` holds each day)
  const { weights, rack } = known;
  return kept(db, owner, "sessionViews", { done, weights, rack }, () =>
    sessionViewsOf(db, owner, done, { weights, rack }),
  );
}

async function sessionViewsOf(
  db: Db,
  owner: Owner,
  done: readonly (DayItem & { day: string })[],
  { weights, rack }: { weights: WeightBook; rack: Rack | null },
): Promise<Map<string, SessionView>> {
  const out = new Map<string, SessionView>();
  const catalog = await readExercises(db, owner);
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const muscles = new Map(catalog.map((e) => [e.id, e.muscles]));
  const weeks = new Map<string, Awaited<ReturnType<typeof readWeekWork>>>();
  for (const s of done) {
    const ids = s.children.flatMap((c) => (c.item ? [c.item.id] : []));
    const day = s.day as IsoDate;
    // one read for its history before it and, a finished one, with it (`judgedWith`; Q-617 (a))
    const rows = await readHistoryRows(
      db,
      owner,
      ids,
      addDays(day, -HISTORY_DAYS),
      s.status === "done" ? addDays(day, 1) : day,
    );
    const history = historyOf(rows, ids, s.id, day);
    // his sessions of these exercises and this one are judged on it; none at all: no read
    const muscleOf: MuscleOf =
      history.byExercise.size || drawnAsCube(s)
        ? await readMuscleDays(db, owner, day, catalog)
        : () => null;
    const timing = learnTiming(history.sessions);
    const readiness = Number(s.values["readiness"] ?? 0) || null;
    const tired = readiness !== null && readiness <= 2;
    // Every exercise, as the gym counts them (a skipped one lowers the volume).
    const advices: Advice[] = [];
    const advise = adviser(byId, timing, rack);
    const places = placesToday(s.children, byId);
    // each exercise as the gym's clock counts it: the time a routine of the day will take
    const todo: Parameters<typeof secondsLeft>[0][number][] = [];
    const scored = s.children.map((c) => {
      const a = advise(
        c.item?.id,
        c.item ? (history.byExercise.get(c.item.id) ?? []) : [],
        { place: places.get(c.id) ?? 0, day },
      );
      const made = scoredExercise(c, a, tired);
      advices.push(a);
      todo.push({
        skipped: c.status === "skipped",
        proposed: made.proposed,
        done: c.sets,
        restS: made.scored.restS,
      });
      // Costanza (Q-176 (a), Q-631 (a)): its past days and this one.
      const days = c.item
        ? [...(history.byExercise.get(c.item.id) ?? []).map((h) => h.day), s.day]
        : [];
      return {
        ...made.scored,
        constancy: c.item ? constancy(days, s.day, muscleNow(c, s.day, muscleOf)) : null,
      };
    });
    const sc: Score = score(
      SESSION,
      sessionParts(scored),
      weights["session"],
      undefined,
      sessionCuts(scored),
    );
    const plain = sessionBox(sc, null, [], true).score;
    // His usual progressione as the bracket over its bar, from four past sessions up (PRD-22).
    const band = usualBand(pastProgressions(history.byExercise, advise));
    const box =
      plain && band
        ? {
            ...plain,
            parts: plain.parts.map((p) =>
              p.key === "progression" ? { ...p, refBand: band } : p,
            ),
          }
        : plain;
    if (!weeks.has(s.day)) weeks.set(s.day, await readWeekWork(db, owner, s.day));
    out.set(s.id, {
      score: drawnAsRoutine(s) ? null : (box ?? null),
      cube: sessionCube(
        s,
        history,
        muscles,
        weeks.get(s.day)!,
        s.day,
        advices.map((a) => a.proposed),
        advices.map((a) => a.last),
        advices.map((a) => a.lastDay),
      ),
      serie: setOf(
        s,
        history,
        byId,
        rack,
        advices,
        // a finished one's charts as the gym draws them: its exercises's sessions with this one,
        // each judged (`readExerciseJudged`'s way, one read of its own exercises)
        s.status === "done" ? judgedWith(rows, s, byId, rack, weights, muscleOf) : null,
      ),
      pauses: pausesOf(timing),
      // its routine's sessions over time, from the same read (Q-182 (a))
      minutes: drawnAsRoutine(s) ? Math.round(secondsLeft(todo, timing) / 60) : null,
      trend: sessionTrend(history, s.item?.id ?? null, advise, muscleOf, weights, {
        day: s.day,
        work: s.children.reduce((n, c) => n + c.sets.filter((t) => !t.warmup).length, 0),
        voto: box?.value ?? null,
      }),
    });
  }
  return out;
}

/** Each exercise's set by its cube part's key (`session-cube.ts`), with its load's step. */
/** A session's exercises over time with it, each session judged: the gym card's time chart.
 * From the rows its views read, to its day included. Pure. */
function judgedWith(
  rows: HistoryRows,
  s: DayItem & { day: string },
  byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
  rack: Rack | null,
  weights: WeightBook,
  muscleOf: MuscleOf,
) {
  const ids = s.children.flatMap((c) => (c.item ? [c.item.id] : []));
  const h = historyOf(rows, ids, null, addDays(s.day as IsoDate, 1));
  return {
    history: h,
    voti: exerciseScores(
      h.byExercise,
      adviser(byId, learnTiming(h.sessions), rack),
      muscleOf,
      weights,
    ),
  };
}

function setOf(
  s: DayItem,
  history: TrainingHistory,
  byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
  rack: Rack | null,
  advices: readonly Advice[],
  judged: ReturnType<typeof judgedWith> | null,
): Record<string, SetPart> {
  const done = doneSetsOf(s.children);
  return Object.fromEntries(
    s.children.map((c, k) => {
      const id = c.item?.id ?? "";
      const work = c.sets.filter((t) => !t.warmup && t.loadKg !== null);
      const kg = Math.max(0, ...work.map((t) => Number(t.loadKg)));
      const step =
        kg > 0
          ? stepOf(c.item?.name ?? "", byId.get(id), history.byExercise.get(id), rack)(kg)
          : 1;
      const perDb = c.sets.some((t) => t.loadEntry === "per_dumbbell");
      const e = byId.get(id);
      const pairs = rackOf(c.item?.name ?? "", e, rack);
      const h = history.byExercise.get(id) ?? [];
      const a = advices[k]!;
      return [
        id + ":" + k,
        {
          entryId: c.id,
          of: {
            ...(e?.pattern ? { pattern: e.pattern } : {}),
            ...(e?.equipment ? { equipment: e.equipment } : {}),
          },
          unilateral: e?.unilateral ?? false,
          skipped: c.status === "skipped",
          // its time chart as the gym's card draws it: with this session, each score
          trend: exerciseTrend(
            (judged?.history.byExercise.get(id) ?? h).map((x) => {
              const sets = x.sets.filter((t) => !t.warmup);
              return { day: x.day, sessionId: x.sessionId, sets, best: bestE1rm(sets) };
            }),
            new Map(
              (judged?.voti.get(id) ?? []).map((x) => [
                x.sessionId,
                x.score.value ?? null,
              ]),
            ),
          ),
          restS: a.afterPairS ?? a.restS,
          stepKg: step / (perDb ? 2 : 1),
          ...(pairs ? { rack: pairs } : {}),
          sets: done[k]!,
        },
      ];
    }),
  );
}

/**
 * One exercise in one of its past sessions, as the session's criteria read it: what the gym
 * would have proposed from the sessions before, what was done, its rests and costanza. Pure.
 */
function scoredAt(
  ex: string,
  list: readonly HistorySession[],
  i: number,
  adviseFor: AdviseFor,
  muscleOf: MuscleOf,
) {
  const h = list[i]!;
  const a = adviseFor(ex, list.slice(0, i), h);
  const work = h.sets.filter((t) => !t.warmup);
  const rests = work.slice(1).flatMap((t, k) => {
    const prev = work[k]!;
    if (prev.side && t.side && prev.side !== t.side) return [];
    return prev.endedAt !== null && t.startedAt !== null
      ? [(t.startedAt - prev.endedAt) / 1000]
      : [];
  });
  return {
    work: work.length,
    input: {
      role: a.role,
      proposed: a.proposed,
      done: h.sets.map((t) => ({
        reps: t.reps,
        loadKg: t.loadKg,
        warmup: t.warmup,
        rir: t.rir,
        side: t.side,
      })),
      restS: a.afterPairS ?? a.restS,
      rests,
      constancy: constancy(
        list.slice(0, i + 1).map((x) => x.day),
        h.day,
        muscleOf(ex),
      ),
    },
  };
}

/** A session's time chart (VIS-115; Q-182 (a), his «yc» 1 Dec). */
export type SessionTrend = { days: string[]; volume: number[]; voto: (number | null)[] };
export const SESSION_TREND_DAYS = 90;

/**
 * A session's time chart (VIS-115, Q-182 (a)): its routine's sessions in the 90 days up to it,
 * each with its Volume (its working sets, every exercise of it; TR-25) and its Score — scored on
 * the exercises it shares with this one (the history holds those), the readiness not kept (as
 * `exerciseVoti`). This one last, its own — once it holds a working set: before, it has no
 * point (a routine of the day is not a session of zero, Q-407 (a)). Null without a routine or
 * under two points. Pure.
 */
export function sessionTrend(
  history: Pick<TrainingHistory, "byExercise" | "past">,
  routine: string | null,
  adviseFor: AdviseFor,
  muscleOf: MuscleOf,
  weights: WeightBook,
  now: { day: string; work: number; voto: number | null },
): SessionTrend | null {
  if (!routine) return null;
  const from = addDays(now.day as IsoDate, -SESSION_TREND_DAYS);
  const mine = [...history.past]
    .filter(([, p]) => p.routine === routine && p.day > from && p.day < now.day)
    .sort((a, b) => a[1].day.localeCompare(b[1].day));
  const own = now.work > 0;
  if (mine.length < (own ? 1 : 2)) return null;
  const want = new Set(mine.map(([id]) => id));
  const inputs = new Map<string, ReturnType<typeof scoredAt>["input"][]>();
  for (const [ex, list] of history.byExercise)
    list.forEach((h, i) => {
      if (!want.has(h.sessionId)) return;
      inputs.set(h.sessionId, [
        ...(inputs.get(h.sessionId) ?? []),
        scoredAt(ex, list, i, adviseFor, muscleOf).input,
      ]);
    });
  const scoreOf = (id: string) => {
    const xs = inputs.get(id);
    if (!xs) return null;
    const sc = sessionBox(
      score(SESSION, sessionParts(xs), weights["session"]),
      null,
      [],
      true,
    ).score;
    return sc?.value ?? null;
  };
  return {
    days: [...mine.map(([, p]) => p.day), ...(own ? [now.day] : [])],
    volume: [...mine.map(([, p]) => p.work), ...(own ? [now.work] : [])],
    voto: [...mine.map(([id]) => scoreOf(id)), ...(own ? [now.voto] : [])],
  };
}

/**
 * Each exercise's own score in each of its sessions (A5, his §141; Q-57 (a), his 27 Nov «da li
 * devi prendere voti e tutto»): the session's criteria — progressione, volume, sforzo, recuperi —
 * counted on it alone, against what the gym would have proposed from the sessions before (as
 * `pastProgressions`). Newest first. Not the tired day's one set fewer: the readiness is the
 * session's, not in the history (named in proposal §332). One read for the whole Library. Pure.
 */
export function exerciseScores(
  byExercise: ReadonlyMap<string, readonly HistorySession[]>,
  adviseFor: AdviseFor,
  muscleOf: MuscleOf,
  weights: WeightBook,
): Map<string, { sessionId: string; day: string; score: BoxScore }[]> {
  const out = new Map<string, { sessionId: string; day: string; score: BoxScore }[]>();
  for (const [ex, list] of byExercise) {
    const rows = list.flatMap((h, i) => {
      const { input, work } = scoredAt(ex, list, i, adviseFor, muscleOf);
      const sc = sessionBox(
        score(SESSION, sessionParts([input]), weights["session"]),
        null,
        [],
        true,
      ).score;
      return sc && work > 0 ? [{ sessionId: h.sessionId, day: h.day, score: sc }] : [];
    });
    out.set(ex, rows.reverse());
  }
  return out;
}

/** Every exercise's scores by session (`exerciseVoti`) from one read of its history, for the
 * Library: its box shut shows the last one, open each session's (his 27 Nov). */
export async function readExerciseScores(
  db: Db,
  owner: Owner,
  catalog: Awaited<ReturnType<typeof readExercises>>,
  today: string,
  weights: WeightBook,
  rack: Rack | null,
): Promise<ReturnType<typeof exerciseScores>> {
  return (await readExerciseJudged(db, owner, catalog, today, weights, rack)).voti;
}

/** The same read, with the history it judged (the add on Today: each exercise's sessions are
 * its uses for «Adesso», Q-296 (a)): one read for both. */
export async function readExerciseJudged(
  db: Db,
  owner: Owner,
  catalog: Awaited<ReturnType<typeof readExercises>>,
  today: string,
  weights: WeightBook,
  rack: Rack | null,
): Promise<{ history: TrainingHistory; voti: ReturnType<typeof exerciseScores> }> {
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const day = addDays(today as IsoDate, 1);
  const history = await readTrainingHistory(db, owner, [...byId.keys()], null, day);
  const timing = learnTiming(history.sessions);
  // nothing done yet: nothing to judge, no read
  const muscleOf: MuscleOf = history.byExercise.size
    ? await readMuscleDays(db, owner, today as IsoDate, catalog)
    : () => null;
  return {
    history,
    voti: exerciseScores(
      history.byExercise,
      adviser(byId, timing, rack),
      muscleOf,
      weights,
    ),
  };
}
