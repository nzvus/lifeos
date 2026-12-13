/**
 * A saved serie as the gym and the day read it (ACT-13, TR-13): its numbers, its times, a pair's
 * two sides — one reader, so a serie changed on the day is the gym's own (W-129 (23)). Pure.
 */
import type { RepSet } from "@/core/engines/training/sides";
import type { SetRow } from "@/core/day/read";
import { WARMUP_REST } from "@/core/engines/training";
import type { DoneSet, GymExercise } from "./gym-types";

/** One saved serie; `prevEnd` the end (epoch ms) of the serie before it, for its pausa. */
export function doneSetOf(s: RepSet<SetRow>, prevEnd: number | null): DoneSet {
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
}

/**
 * Each esercizio's saved serie. The rest before one: from the previous serie's end to its start,
 * when both were timed; before an esercizio's first serie, from the sessione's serie that ended
 * last before it (W-129 (8): the change of esercizio is a pausa too).
 */
export function doneSetsOf(
  children: readonly { sets: readonly RepSet<SetRow>[] }[],
): DoneSet[][] {
  const ends = children
    .flatMap((c) => c.sets.map((x) => x.endedAt?.getTime() ?? null))
    .filter((t): t is number => t !== null);
  const endedBefore = (start: Date | null): number | null => {
    if (!start) return null;
    const before = ends.filter((t) => t <= start.getTime());
    return before.length ? Math.max(...before) : null;
  };
  return children.map((c) =>
    c.sets.map((s, k) =>
      doneSetOf(
        s,
        k > 0 ? (c.sets[k - 1]?.endedAt?.getTime() ?? null) : endedBefore(s.startedAt),
      ),
    ),
  );
}

/** An esercizio of a sessione as the day draws it like the gym (W-129 (23)): its row, its
 * load's step, its serie, and what the gym's card reads of it. */
export type SetPart = Pick<GymExercise, "of" | "unilateral" | "skipped" | "trend"> & {
  entryId: string;
  /** One tap of load, in kg as typed (one dumbbell's when the serie was typed so). */
  stepKg: number;
  /** The pausa planned after a working serie. */
  restS: number;
  sets: DoneSet[];
};

/** The pausa after a warm-up and the change of esercizio, as he takes them (his timing): the
 * warm-up's held in 60–120 s (TR-12, Q-353 (a); his median 57 s on 68). */
export const pausesOf = (t: { warmupRestS: number; transitionS: number }) => ({
  warmupRestS: Math.round(
    Math.min(WARMUP_REST.high, Math.max(WARMUP_REST.low, t.warmupRestS)),
  ),
  transitionS: Math.round(t.transitionS),
});
