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
 *                isolation 0–2), 0 two RIR outside; missing without RIR
 *   rests        each measured rest within ±30 % of the planned one, 0 at ±80 %
 *   holding      tenuta (Q-170 (a)): the reps' drop from the first to the last
 *                working set at one load, per side; ≤ 20 % full, 0 at 50 %
 *                (his 30 Nov export: median 11 %, p90 25 %)
 */
import { bandScore } from "../judgements";
import { repsAtLoad, RIR_BAND, vsExpected, type EffortRole } from "./expected";

export type ScoredExercise = {
  role: EffortRole;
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
};

export type SessionParts = {
  progression: number | null;
  volume: number | null;
  effort: number | null;
  rests: number | null;
  holding: number | null;
};

const mean = (xs: readonly number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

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

export function sessionParts(exercises: readonly ScoredExercise[]): SessionParts {
  const trained = exercises.filter((e) => e.done.some((d) => !d.warmup));
  const progressed = trained.flatMap((e) => {
    const work = e.done.filter((d) => !d.warmup);
    const diffs = work.flatMap((d, i) => {
      const p = e.proposed[i];
      if (d.reps === null || !p || p.reps === null) return [];
      const kg = (x: string | null | undefined) => (x == null ? null : Number(x));
      return [vsExpected(repsAtLoad(d.reps, kg(d.loadKg), kg(p.loadKg)), p.reps).diff];
    });
    if (diffs.length === 0) return [];
    return [bandScore(mean(diffs)!, { low: -1 }, 3)];
  });
  const planned = exercises.reduce((n, e) => n + e.proposed.length, 0);
  const done = exercises.reduce((n, e) => n + e.done.filter((d) => !d.warmup).length, 0);
  const efforts = trained.flatMap((e) => {
    const rir = e.done.filter((d) => !d.warmup).at(-1)?.rir ?? null;
    if (rir === null) return [];
    const [low, high] = RIR_BAND[e.role];
    return [bandScore(rir, { low, high }, 2)];
  });
  const rests = exercises.flatMap((e) =>
    e.restS > 0
      ? e.rests.map((r) => bandScore(r / e.restS, { low: 0.7, high: 1.3 }, 0.5))
      : [],
  );
  const holds = trained.flatMap((e) => {
    const drop = repDrop(e.done);
    return drop === null ? [] : [bandScore(drop, { high: 0.2 }, 0.3)];
  });
  return {
    progression: mean(progressed),
    volume: planned > 0 ? bandScore(done / planned, { low: 0.9, high: 1.2 }, 0.5) : null,
    effort: mean(efforts),
    rests: mean(rests),
    holding: mean(holds),
  };
}
