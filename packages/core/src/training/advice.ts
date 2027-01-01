/**
 * core/training/advice.ts — what gym mode proposes for one exercise, from
 * its history (dossiers/training.md §5), pure:
 *   sets     E6's double progression says whether the load moves. It stays:
 *            his last time set by set, one more rep on the weakest set
 *            (TR-31). It moves: the first set, the next ones losing the reps
 *            this exercise usually loses per set at one load. As many sets
 *            as the more of the last two sessions (one cut short does not
 *            lower the next). «Last» is the last session at today's place among the
 *            exercises for its main muscle (TR-20, `comparable`), else the last one
 *   rest     the person's median for it (within floors), adapted to the
 *            last sessions' rep drops and RIR; unilateral: after both sides,
 *            less the other side's time
 *   trend    the 6-week trend of its best e1RM (reps or seconds without a
 *            load), with the hard sets before it as the order
 *   timing   seconds per rep (its own, else the person's) and the set's
 *            expected length
 * A value set on the exercise (its rest, its setup) wins over what is learnt.
 */
import {
  adaptRest,
  backOff,
  exerciseTrend,
  expectedSetS,
  learntDrop,
  learntRest,
  median,
  unilateralRests,
  type LastSet,
  type RestSource,
  type Role,
  type Timing,
  type Trend,
  type TrendPoint,
} from "../engines/training";
import type { HistorySession, HistorySet } from "./history";
import { bestE1rm } from "./log";
import { comparable } from "./place";
import { asLastTime, guideOf, proposeSets, type ProposedSet } from "./plan";

export type ExerciseSettings = {
  restS?: number | undefined;
  setupS?: number | undefined;
};

export type ExerciseAdvice = {
  proposed: ProposedSet[];
  /** «L'ultima volta» (TR-20): the sets of the session the proposal starts from. */
  last: readonly HistorySet[];
  /** Its day; null: never done. */
  lastDay: string | null;
  role: Role;
  /** The guide's working reps, for the effort mark (Q-553 (a)); null when unknown. */
  range: readonly [number, number] | null;
  restS: number;
  restSource: RestSource | "set";
  /** Seconds the last sessions moved the rest by (+30, −15, 0). */
  restChange: number;
  /** Unilateral: the rest after both sides. */
  afterPairS: number | null;
  trend: Trend;
  secPerRep: number;
  setupS: number;
  /** The first proposed set's expected seconds (the set clock's «prevista»); unilateral: both sides. */
  setS: number | null;
  /** Unilateral: one side's seconds and the change between sides. */
  sideS: number | null;
  betweenS: number | null;
  /** The reps he loses from one set to the next at one load (`learntDrop`), for a forecast
   * of the next set from the one just done (Q-429 (a)). */
  drop: number;
};

const DROP_SESSIONS = 6;
const SETUP_DEFAULT_S = 5;

const asLast = (s: HistorySet): LastSet => ({
  reps: s.reps,
  loadKg: s.loadKg,
  durationS: s.durationS,
  warmup: s.warmup,
  rir: s.rir,
});
const kgOf = (s: HistorySet) => (s.loadKg === null ? null : Number(s.loadKg));

/** Reps lost from the first to the last working set at the session's top load. */
function dropOf(sets: readonly HistorySet[]): number | null {
  const at = sets.filter((s) => !s.warmup && s.reps !== null && s.loadKg !== null);
  if (at.length < 2) return null;
  const top = Math.max(...at.map((s) => kgOf(s)!));
  const same = at.filter((s) => kgOf(s) === top);
  return same.length < 2 ? null : same[0]!.reps! - same.at(-1)!.reps!;
}

export function adviseExercise(p: {
  pattern: string | null;
  unilateral: boolean;
  /** One tap of load on the total (TR-02): `stepFor` of the exercise; else TR-02's default. */
  step?: ((kg: number) => number) | undefined;
  history: readonly HistorySession[];
  /** The session it is for: its day and the exercise's place in it (TR-20); without it, the
   * last session whatever its place. */
  now?: Pick<HistorySession, "place" | "day"> | undefined;
  /** His seconds per rep: read only when the exercise has too few of its own. */
  timing: Pick<Timing, "secPerRep">;
  settings?: ExerciseSettings | undefined;
}): ExerciseAdvice {
  const h = p.history;
  // the sets start from a session like this one; rest, drop and trend read them all
  const like = p.now ? comparable(h, p.now) : h;
  const last = like.at(-1)?.sets.map(asLast);
  const before = like.at(-2)?.sets.map(asLast);
  const plan = proposeSets(p.pattern, last, before, p.step);
  const range = guideOf(p.pattern)?.reps;
  // The load stays (TR-31): his last time, set by set; no rep more after a set too hard.
  const kept =
    range &&
    last &&
    (plan.reason === "add_reps" ||
      plan.reason === "hold" ||
      plan.reason === "hold_effort")
      ? asLastTime(last, before, range[1], plan.reason !== "hold_effort")
      : null;
  // A step up after a back-off (Q-344 (a)): the heavier sets go up, the lighter ones stay as
  // he did them, at the end.
  const tail =
    plan.reason === "add_load" && last ? backOff(last.filter((s) => !s.warmup)) : [];
  const proposal =
    kept ??
    (tail.length ? plan.sets.slice(0, plan.sets.length - tail.length) : plan.sets);
  // A session cut short does not lower the next one: as many sets as the more of the last two.
  const most =
    Math.max(0, ...like.slice(-2).map((x) => x.sets.filter((y) => !y.warmup).length)) -
    tail.length;
  const base =
    proposal.length > 0 && proposal.length < most
      ? [
          ...proposal,
          ...Array.from({ length: most - proposal.length }, () => proposal.at(-1)!),
        ]
      : proposal;
  const recent = h.slice(-DROP_SESSIONS);
  const drop = learntDrop(
    recent.map((s) =>
      s.sets.filter((x) => !x.warmup).map((x) => ({ reps: x.reps, kg: kgOf(x) })),
    ),
  );
  // His own sets already hold his drop; a new load loses it from the first set on.
  const dropped = kept
    ? base
    : base.map((s, i) =>
        s.reps === null ? s : { ...s, reps: Math.max(1, s.reps - Math.round(drop * i)) },
      );
  // «Back to the bottom» (TR-30) is the LAST set at the bottom of the range: the first starts
  // higher by his drop, never over the top (decided by Claude, 17 Nov). The same after a step
  // down (R-291 (b): 6 · 4 · 2 came out); never on a hold, where he is under the range by his
  // own sets (lateral raises 12 · 10 · 9 would be asked 14 · 13 · 12).
  const lastReps = dropped.at(-1)?.reps ?? null;
  const firstReps = dropped[0]?.reps ?? null;
  const lift =
    (plan.reason === "add_load" || plan.reason === "reduce") &&
    range &&
    lastReps !== null &&
    firstReps !== null
      ? Math.max(0, Math.min(range[0] - lastReps, range[1] - firstReps))
      : 0;
  const proposed = [
    ...dropped.map((s) => (s.reps === null ? s : { ...s, reps: s.reps + lift })),
    ...tail.map((s) => ({ reps: s.reps, loadKg: s.loadKg, durationS: null })),
  ];
  const role: Role = guideOf(p.pattern)?.role ?? "compound";

  // This exercise's measured rests: between working sets, not from one side to the other.
  const measured: number[] = [];
  const perRep: number[] = [];
  for (const s of h) {
    const work = s.sets.filter((x) => !x.warmup);
    for (let i = 1; i < work.length; i++) {
      const a = work[i - 1]!;
      const b = work[i]!;
      if (a.side && b.side && a.side !== b.side) continue;
      if (a.endedAt !== null && b.startedAt !== null)
        measured.push((b.startedAt - a.endedAt) / 1000);
    }
    for (const x of s.sets)
      if (x.reps && x.startedAt !== null && x.endedAt !== null) {
        const sec = (x.endedAt - x.startedAt) / 1000;
        if (sec > 0 && sec < 600) perRep.push(sec / x.reps);
      }
  }
  const reps0 = proposed[0]?.reps ?? 10;
  const learnt = learntRest({ role, reps: reps0, measured });
  const drops = [...h]
    .reverse()
    .map((s) => dropOf(s.sets))
    .filter((d): d is number => d !== null);
  const lastWork = h.at(-1)?.sets.filter((x) => !x.warmup) ?? [];
  const adapted = adaptRest({
    role,
    seconds: learnt.seconds,
    drops,
    usual: drops.length >= 3 ? median(drops) : 0,
    lastRir: lastWork.at(-1)?.rir ?? null,
  });
  const restS = p.settings?.restS ?? adapted.seconds;
  const secPerRep = perRep.length >= 5 ? median(perRep) : p.timing.secPerRep;
  const setupS = p.settings?.setupS ?? SETUP_DEFAULT_S;
  const oneSide =
    proposed[0]?.durationS ??
    (proposed[0]?.reps
      ? expectedSetS({
          reps: proposed[0].reps,
          role,
          timed: [{ reps: 1, seconds: secPerRep }],
          setupS: 0,
        }).seconds
      : null);

  const points: TrendPoint[] = h.flatMap((s) => {
    const work = s.sets.filter((x) => !x.warmup);
    // a loaded day with no «forza stimata» (its best set over 10 reps) is a gap, never reps
    // among kg (TR-21 round 2, Q-443 (a))
    const loaded = work.some((x) => x.loadKg !== null && Number(x.loadKg) > 0);
    const best =
      bestE1rm(work) ??
      (loaded
        ? 0
        : work.some((x) => x.reps !== null)
          ? Math.max(...work.map((x) => x.reps ?? 0))
          : Math.max(0, ...work.map((x) => x.durationS ?? 0)));
    return best > 0 ? [{ day: s.day, value: best, before: s.before }] : [];
  });

  const pair =
    p.unilateral && oneSide !== null
      ? unilateralRests({ setRestS: restS, otherSideS: oneSide, setupS })
      : null;
  const setS = oneSide !== null && pair ? oneSide * 2 + pair.betweenSidesS : oneSide;

  return {
    proposed,
    last: like.at(-1)?.sets ?? [],
    lastDay: like.at(-1)?.day ?? null,
    role,
    range: range ?? null,
    restS,
    restSource: p.settings?.restS !== undefined ? "set" : learnt.source,
    restChange: p.settings?.restS !== undefined ? 0 : adapted.change,
    afterPairS: pair?.afterPairS ?? null,
    sideS: pair ? oneSide : null,
    betweenS: pair?.betweenSidesS ?? null,
    trend: exerciseTrend(points),
    secPerRep,
    setupS,
    setS,
    drop,
  };
}
