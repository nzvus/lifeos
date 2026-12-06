/**
 * A saved serie as the gym and the day read it (ACT-13, TR-13): its numbers, its times, a pair's
 * two sides — one reader, so a serie changed on the day is the gym's own (W-129 (23)). Pure.
 */
import type { Serie } from "@/core/engines/training/sides";
import type { SetRow } from "@/core/day/read";
import type { DoneSet } from "./gym-types";

/** One saved serie; `prevEnd` the end (epoch ms) of the serie before it, for its pausa. */
export function doneSetOf(s: Serie<SetRow>, prevEnd: number | null): DoneSet {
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

/** An esercizio of a sessione as the day changes its serie: its row, its load's step, its serie. */
export type SeriePart = {
  entryId: string;
  /** One tap of load, in kg as typed (one dumbbell's when the serie was typed so). */
  stepKg: number;
  sets: DoneSet[];
};
