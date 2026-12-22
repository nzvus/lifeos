/**
 * E6 → E7 — a session's parts for the "session" scoring model (engines.md
 * E7; dossiers/training.md §5.3), each 0–1, null when it cannot be computed
 * (left out and named by `score`). Graded, never pass/fail (MOD-43, Q-157 (a)):
 * an exercise's grade, then the mean over the exercises.
 *   progression  its working sets' reps against the proposal, a set at another
 *                load brought to the proposed one (Epley): full from −1 on
 *                average, 0 at −4
 *   volume       working sets done against those proposed: 90–120 % is
 *                full, falling to 0 half a plan beyond
 *   effort       its last working set's RIR in the role's band (compound 1–3,
 *                isolation 0–2), 0 two RIR outside; missing without RIR. RIR 0
 *                with the reps inside the range is in the band (Q-553 (a), his
 *                16 Dec: TR-32's «a failure inside the range is the plan working»)
 *   rests        each measured working rest «nella fascia» (TR-63, 60 s – 3 min; TR-50, Q-352 (a)),
 *                0 at 30 s and at 5 min
 *   holding      tenuta (Q-170 (a)): the reps' drop from the first to the last
 *                working set at one load, per side; ≤ 20 % full, 0 at 50 %
 *                (his 30 Nov export: median 11 %, p90 25 %)
 *   constancy    costanza, the worse of two (Q-631 (a), Q-176 (a)): its main muscle
 *                trained in each of the last 4 weeks (ACSM 2026, WHO 2020: every
 *                major muscle, every week), and the weeks of those 4 with the
 *                exercise done against his usual share of the 12 before
 */
import { bandScore, gradeOf, shareCut } from "../judgements";
import { daysBetween, type IsoDate } from "../time/date";
import { repsAtLoad, RIR_BAND, vsExpected, type EffortRole } from "./expected";
import { REST_BAND } from "./rests";

export type ScoredExercise = {
  role: EffortRole;
  /** The working reps' range (the guide's); RIR 0 at or over its bottom is in the band. */
  range?: readonly [number, number] | null | undefined;
  proposed: readonly { reps: number | null; loadKg?: string | null | undefined }[];
  done: readonly {
    reps: number | null;
    loadKg?: string | null | undefined;
    warmup: boolean;
    rir: number | null;
    side?: string | null | undefined;
  }[];
  restS: number;
  /** Measured gaps between this exercise's working sets, in seconds. */
  rests: readonly number[];
  /** Its costanza, from `constancy` (needs its past days); absent = not known. */
  constancy?: number | null | undefined;
};

export type SessionParts = {
  progression: number | null;
  volume: number | null;
  effort: number | null;
  rests: number | null;
  holding: number | null;
  constancy: number | null;
};

/** A working rest against TR-63's band, 0–1: full inside, 0 half the floor under it (30 s) and
 * two minutes over it (5 min) — graded, as every part (MOD-43; the edges Claude's, 11 Dec). */
export const restScore = (seconds: number) =>
  seconds < REST_BAND.low
    ? bandScore(seconds, { low: REST_BAND.low }, REST_BAND.low / 2)
    : bandScore(seconds, { high: REST_BAND.high }, 120);

const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

/** The days a muscle was trained, and the first day of the log: before it nothing is known. */
export type MuscleDays = { days: readonly string[]; first: string | null };

/** The rolling weeks back from `day` that hold one of `days`: 0 = the last 7 days, to 15. */
const weeksWith = (days: readonly string[], day: string) =>
  new Set(
    days.flatMap((d) => {
      const back = daysBetween(d as IsoDate, day as IsoDate);
      return back >= 0 && back < 16 * 7 ? [Math.floor(back / 7)] : [];
    }),
  );
/** Of the last 4 weeks, the share in the set. */
const lastFour = (weeks: ReadonlySet<number>) =>
  [0, 1, 2, 3].filter((w) => weeks.has(w)).length / 4;

/**
 * Costanza (MOD-43, two references, the worse counts). `days`: the exercise done, the scored
 * session's own included; `day`: the scored one.
 *   the standard  (Q-631 (a); ACSM 2026, WHO 2020: every major muscle trained every week) the
 *                 share of the last 4 weeks with its main muscle trained, by any exercise;
 *                 not known without a muscle, or when the log began inside those weeks
 *   his rhythm    (Q-176 (a)) the share of the last 4 weeks with the exercise, against the
 *                 share of the 12 before; not known when the 12 hold none
 * Null when neither is known.
 */
export function constancy(
  days: readonly string[],
  day: string,
  muscle: MuscleDays | null,
): number | null {
  const weeks = weeksWith(days, day);
  const usual = [...weeks].filter((w) => w >= 4).length / 12;
  const rhythm = usual > 0 ? Math.min(1, lastFour(weeks) / usual) : null;
  const known =
    muscle?.first != null &&
    daysBetween(muscle.first as IsoDate, day as IsoDate) >= 4 * 7;
  const standard = known ? lastFour(weeksWith(muscle.days, day)) : null;
  if (rhythm === null || standard === null) return rhythm ?? standard;
  return Math.min(rhythm, standard);
}

/** The reps' drop at one load, first → last working set, per side; the load with most sets. */
export function repDrop(done: ScoredExercise["done"]): number | null {
  const runs = new Map<string, number[]>();
  for (const d of done) {
    if (d.warmup || d.reps === null) continue;
    const k = `${d.loadKg ?? ""}|${d.side ?? ""}`;
    runs.set(k, [...(runs.get(k) ?? []), d.reps]);
  }
  const best = [...runs.values()]
    .filter((r) => r.length >= 2 && r[0]! > 0)
    .sort((a, b) => b.length - a.length)[0];
  return best ? Math.max(0, (best[0]! - best.at(-1)!) / best[0]!) : null;
}

/**
 * The session's criteria by esercizio (MOD-61), keyed by its place in the list: five are the mean
 * of the exercises' grades (recuperi: of the pauses'), volume one grade from the sets done.
 */
export function sessionCuts(exercises: readonly ScoredExercise[]) {
  const by = (grades: (e: ScoredExercise) => readonly number[]) => ({
    by: "exercise" as const,
    kind: "mean" as const,
    parts: exercises.map((e, i) => ({ key: String(i), grades: grades(e) })),
  });
  const work = (e: ScoredExercise) => e.done.filter((d) => !d.warmup);
  return {
    progression: by((e) => {
      const diffs = work(e).flatMap((d, i) => {
        const p = e.proposed[i];
        if (d.reps === null || !p || p.reps === null) return [];
        const kg = (x: string | null | undefined) => (x == null ? null : Number(x));
        return [vsExpected(repsAtLoad(d.reps, kg(d.loadKg), kg(p.loadKg)), p.reps).diff];
      });
      return diffs.length ? [bandScore(mean(diffs)!, { low: -1 }, 3)] : [];
    }),
    volume: shareCut(
      "exercise",
      exercises.map((e, i) => ({ key: String(i), amount: work(e).length })),
    ),
    effort: by((e) => {
      const last = work(e).at(-1);
      const rir = last?.rir ?? null;
      if (rir === null) return [];
      const [low, high] = RIR_BAND[e.role];
      // Q-553 (a): a failure inside the range is the plan working (TR-32), never marked down
      const inRange = !!e.range && last!.reps !== null && last!.reps >= e.range[0];
      return [bandScore(rir === 0 && inRange ? low : rir, { low, high }, 2)];
    }),
    rests: by((e) => e.rests.map(restScore)),
    holding: by((e) => {
      const drop = repDrop(e.done);
      return drop === null ? [] : [bandScore(drop, { high: 0.2 }, 0.3)];
    }),
    constancy: by((e) => (e.constancy == null ? [] : [e.constancy])),
  };
}

export function sessionParts(exercises: readonly ScoredExercise[]): SessionParts {
  const cuts = sessionCuts(exercises);
  const planned = exercises.reduce((n, e) => n + e.proposed.length, 0);
  const done = exercises.reduce((n, e) => n + e.done.filter((d) => !d.warmup).length, 0);
  return {
    progression: gradeOf(cuts.progression),
    volume: planned > 0 ? bandScore(done / planned, { low: 0.9, high: 1.2 }, 0.5) : null,
    effort: gradeOf(cuts.effort),
    rests: gradeOf(cuts.rests),
    holding: gradeOf(cuts.holding),
    constancy: gradeOf(cuts.constancy),
  };
}
