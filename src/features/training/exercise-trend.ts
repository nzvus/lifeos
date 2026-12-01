/**
 * An esercizio's time chart (VIS-115; his Q-169 «quel grafico lo sostituisce alle barre?», Q-172
 * (a)): its sessions in the 90 days up to its newest, each with its Forza (the best e1RM, TR-21),
 * its Volume (working sets of it in the 7 days ending that day, TR-25: sets per week, never
 * tonnage) and its Voto (that session's, one truth with the row's). Pure.
 */
import type { ExerciseSession } from "@/core/training";

export type ExerciseTrend = {
  days: string[];
  forza: (number | null)[];
  volume: number[];
  voto: (number | null)[];
};

const DAY = 864e5;
export const TREND_DAYS = 90;

export function exerciseTrend(
  /** Its sessions as the log reads them (any order; warm-ups already left out). */
  log: readonly ExerciseSession[],
  /** Each session's voto, by its sessione's id. */
  voti: ReadonlyMap<string, number | null>,
): ExerciseTrend | null {
  const all = [...log].sort((a, b) => a.day.localeCompare(b.day));
  const last = all.at(-1);
  if (!last) return null;
  const from = Date.parse(last.day) - TREND_DAYS * DAY;
  const shown = all.filter((s) => Date.parse(s.day) > from);
  // fewer than two sessions draw no line
  if (shown.length < 2) return null;
  return {
    days: shown.map((s) => s.day),
    forza: shown.map((s) => (s.best === null ? null : Math.round(s.best * 10) / 10)),
    volume: shown.map((s) => {
      const t = Date.parse(s.day);
      return all
        .filter((o) => Date.parse(o.day) <= t && Date.parse(o.day) > t - 7 * DAY)
        .reduce((n, o) => n + o.sets.length, 0);
    }),
    voto: shown.map((s) => (s.sessionId ? (voti.get(s.sessionId) ?? null) : null)),
  };
}
