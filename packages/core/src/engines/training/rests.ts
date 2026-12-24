/**
 * E6 Training — rests, gym mode's timing, readiness and deloads (engines.md E6).
 * Rests (all editable per exercise):
 *   heavy compounds (≤ 6 reps or ≥ 85 % of 1RM)  2–3 min
 *   other compounds                               90–120 s
 *   isolation and core                            60–90 s
 *   between sides                                 0–15 s
 *   after a warm-up                               60–120 s (TR-12, Q-353 (a): the
 *                                                 studies used 60–120 s; he rests 57 s)
 * Sources: Schoenfeld 2016; Singer 2024.
 *
 * Learnt and adaptive (dossiers/training.md §5.4): the person's own median
 * rest for an exercise (≥ 5 measured), within evidence floors (60 s
 * working, 30 s warm-up); +30 s when reps fall ≥ 2 across sets at one load
 * in 2 of the last 3 sessions (up to ACSM's 3 min for compounds, 2 min
 * otherwise), −15 s when they never fall and the last set left ≥ 2 reps.
 * Unilateral: each side rests while the other works.
 */
import type { IsoDate } from "../time/date";
import { daysBetween } from "../time/date";
import { median } from "../stats";
import { slope } from "./stats";

export type Role = "compound" | "isolation" | "core" | "cardio";
export type RestS = { low: number; high: number };

/** The pausa after a warm-up set (TR-12, Q-353 (a)): his median held in this band, its floor
 * when he has fewer than 5 of his own. */
export const WARMUP_REST = { low: 60, high: 120 } as const;
/** The band of a working pausa (TR-63, Q-352 (a)), one for every exercise. The floor:
 * Singer 2024 (a small benefit over 60 s); the 3 min top is the app's (no gain seen over 90 s). */
export const REST_BAND = { low: 60, high: 180 } as const;

export type RestVerdict = "short" | "in" | "long";
/** TR-63: a measured working rest is «corta» under 60 s, «nella fascia» to 3 min, «lunga» over. */
export function restVerdict(
  seconds: number,
  band: { low: number; high: number } = REST_BAND,
): RestVerdict {
  return seconds < band.low ? "short" : seconds > band.high ? "long" : "in";
}

/**
 * TR-63's pace marks (Q-354 (a), Q-445 (a); Schoenfeld 2015: similar growth from 0,5 to 8 s a rep
 * with set to failure, worse over 10 s — few studies). The fixed band holds his usual (W-162).
 */
export const PACE = {
  fastSPerRep: 0.5,
  slowSPerRep: 10,
  fastShare: 0.7,
  learnMin: 5,
  usualLast: 20,
} as const;
export type PaceVerdict = "too_fast" | "slow" | "fast";
/**
 * A set's pace (TR-63). Against the fixed band first, whatever his usual: «troppo veloce» under
 * 0,5 s a rep, «lenta» over 10 s. Inside it, «più veloce del solito» under 70 % of his median seconds
 * a rep on that exercise (`usual`; one side's on a one-side exercise); slower than usual gets
 * no mark. «Usual» is his last 20 set that were inside the band (Q-442 (a), Q-445 (a)), from 5
 * of them: it follows a change of clock or of habit, and a habit outside the band never becomes
 * the measure.
 */
export function paceVerdict(p: {
  seconds: number;
  reps: number;
  /** His past seconds a rep on this exercise (this side's, when it has sides), oldest first. */
  usual: readonly number[];
}): PaceVerdict | null {
  if (!(p.seconds > 0) || !(p.reps > 0)) return null;
  const spr = p.seconds / p.reps;
  if (spr < PACE.fastSPerRep) return "too_fast";
  if (spr > PACE.slowSPerRep) return "slow";
  const ok = p.usual
    .filter((x) => x >= PACE.fastSPerRep && x <= PACE.slowSPerRep)
    .slice(-PACE.usualLast);
  return ok.length >= PACE.learnMin && spr < PACE.fastShare * median(ok) ? "fast" : null;
}

export function restAfter(p: {
  role: Role;
  reps: number;
  /** Load ÷ e1RM, when known. */
  intensity?: number | null | undefined;
  /** A warm-up set: its place in the ramp (0 first) and the ramp's length. */
  warmup?: { index: number; of: number } | undefined;
  /** The next set is the other side of a unilateral exercise. */
  otherSide?: boolean | undefined;
}): RestS {
  if (p.otherSide) return { low: 0, high: 15 };
  if (p.warmup) return { low: WARMUP_REST.low, high: WARMUP_REST.high };
  if (p.role === "compound") {
    const heavy = p.reps <= 6 || (p.intensity ?? 0) >= 0.85;
    return heavy ? { low: 120, high: 180 } : { low: 90, high: 120 };
  }
  if (p.role === "cardio") return { low: 0, high: 0 };
  return { low: 60, high: 90 };
}

/** Seconds per rep when this exercise has no timed history (tempo by role). */
const DEFAULT_S_PER_REP: Record<Role, number> = {
  compound: 3.5,
  isolation: 2.75,
  core: 2.75,
  cardio: 0,
};
const SETUP_S = 10;

/**
 * A set's expected duration = reps × this exercise's learnt seconds per
 * rep (the median of its timed sets), plus the setup delay.
 */
export function expectedSetS(p: {
  reps: number;
  role: Role;
  timed: readonly { reps: number; seconds: number }[];
  setupS?: number | undefined;
}): { seconds: number; learnt: boolean } {
  const perRep = p.timed
    .filter((t) => t.reps > 0 && t.seconds > 0)
    .map((t) => t.seconds / t.reps);
  const spr = perRep.length ? median(perRep) : DEFAULT_S_PER_REP[p.role];
  return {
    seconds: Math.round(p.reps * spr + (p.setupS ?? SETUP_S)),
    learnt: perRep.length > 0,
  };
}

/**
 * How ready the body is today (v1 ADR-0049): a short night (< 6 h), the check-in's energy 1–2
 * or stress 4–5 of 5. Any of them: keep the load, one set fewer. A hint, never applied by itself.
 * The 6 h are the app's own number (W-162): a short night alone was not significant (Craven 2022).
 */
export type ReadinessReason = "short_night" | "low_energy" | "high_stress";
export function readiness(p: {
  sleptHours: number | null;
  energy: number | null;
  stress: number | null;
}): ReadinessReason[] {
  const out: ReadinessReason[] = [];
  if (p.sleptHours !== null && p.sleptHours < 6) out.push("short_night");
  if (p.energy !== null && p.energy <= 2) out.push("low_energy");
  if (p.stress !== null && p.stress >= 4) out.push("high_stress");
  return out;
}

export type DeloadReason =
  { type: "falling"; exercises: string[] } | { type: "volume"; weeks: number };

const FALLING_DAYS = 14;
const FALLING_MIN_EXERCISES = 3;
/** The usual length of a block of rising volume before a lighter week. */
export const RISING_WEEKS = 6;

/**
 * A deload is suggested (never applied) when the e1RM has been falling on several exercises for
 * two weeks or more with low recovery, or after `risingWeeks` of rising weekly volume.
 */
export function deloadSuggestion(p: {
  today: IsoDate;
  /** Best e1RM per session, by exercise. */
  e1rm: ReadonlyMap<string, readonly { day: IsoDate; kg: number }[]>;
  /** Days in the last two weeks with a readiness reason. */
  lowRecoveryDays: number;
  /** Working sets per ISO week, oldest first, the current week last. */
  weeklySets: readonly number[];
  risingWeeks?: number | undefined;
}): DeloadReason | null {
  const falling: string[] = [];
  for (const [ex, pts] of p.e1rm) {
    const recent = pts.filter((x) => daysBetween(x.day, p.today) <= FALLING_DAYS);
    if (
      recent.length < 3 ||
      daysBetween(recent[0]!.day, recent.at(-1)!.day) < FALLING_DAYS - 2
    )
      continue;
    const s = slope(
      recent.map((x) => ({ x: daysBetween(recent[0]!.day, x.day), y: x.kg })),
    );
    if (s !== null && s < 0) falling.push(ex);
  }
  // Low recovery: at least a third of the two weeks.
  if (falling.length >= FALLING_MIN_EXERCISES && p.lowRecoveryDays >= 5)
    return { type: "falling", exercises: falling.sort() };
  const n = p.risingWeeks ?? RISING_WEEKS;
  let rising = 0;
  for (
    let i = p.weeklySets.length - 1;
    i > 0 && p.weeklySets[i]! > p.weeklySets[i - 1]!;
    i--
  )
    rising++;
  return rising >= n ? { type: "volume", weeks: rising } : null;
}

export const REST_FLOOR = { working: 60, warmup: WARMUP_REST.low } as const;
const REST_CAP: Record<Role, number> = {
  compound: 180,
  isolation: 120,
  core: 120,
  cardio: 0,
};
const LEARN_MIN = 5;

export type RestSource = "learnt" | "default";

/** The rest to propose: the person's median for this exercise (≥ 5 measured, clamped), else the role's. */
export function learntRest(p: {
  role: Role;
  reps: number;
  measured: readonly number[];
  warmup?: boolean | undefined;
}): { seconds: number; source: RestSource } {
  const floor = p.warmup ? REST_FLOOR.warmup : REST_FLOOR.working;
  const ok = p.measured.filter((s) => s > 0 && s < 1200);
  if (ok.length >= LEARN_MIN)
    return {
      seconds: Math.round(
        Math.max(floor, Math.min(REST_CAP[p.role] || floor, median(ok))),
      ),
      source: "learnt",
    };
  const d = restAfter({
    role: p.role,
    reps: p.reps,
    ...(p.warmup ? { warmup: { index: 0, of: 1 } } : {}),
  });
  return { seconds: d.low, source: "default" };
}

/**
 * The rest adapted to the last sessions: `drops` are the reps lost from the
 * first to the last set at one load, newest first; `lastRir` the last
 * set's reps in reserve, when said.
 */
export function adaptRest(p: {
  role: Role;
  seconds: number;
  drops: readonly number[];
  lastRir: number | null;
  /**
   * His usual drop (the median of `drops`): the +30 s is for a session worse than usual, never
   * for his normal 10 · 9 · 8 (Q-48 (a1), 25 Nov: it fired every session and, as he rests what
   * the timer says, the learnt rest climbed 79 → 124 s). Absent = 0, the old rule.
   */
  usual?: number | undefined;
}): { seconds: number; change: number } {
  const recent = p.drops.slice(0, 3);
  const cap = REST_CAP[p.role];
  const over = Math.max(2, (p.usual ?? 0) + 2);
  if (recent.filter((d) => d >= over).length >= 2 && p.seconds < cap) {
    const s = Math.min(cap, p.seconds + 30);
    return { seconds: s, change: s - p.seconds };
  }
  if (recent.length >= 3 && recent.every((d) => d <= 0) && (p.lastRir ?? 0) >= 2) {
    const s = Math.max(REST_FLOOR.working, p.seconds - 15);
    return { seconds: s, change: s - p.seconds };
  }
  return { seconds: p.seconds, change: 0 };
}

/**
 * A unilateral exercise: between the two sides only the setup (at most
 * 10 s); after the pair, the set rest less the other side's set time, at
 * least 30 s — each side already rested while the other worked.
 */
export function unilateralRests(p: {
  setRestS: number;
  otherSideS: number;
  setupS?: number;
}): {
  betweenSidesS: number;
  afterPairS: number;
} {
  return {
    betweenSidesS: Math.min(10, Math.max(0, p.setupS ?? 5)),
    afterPairS: Math.max(30, Math.round(p.setRestS - p.otherSideS)),
  };
}
