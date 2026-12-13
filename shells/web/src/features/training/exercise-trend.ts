/**
 * An exercise's time chart (VIS-115; his Q-169 «quel grafico lo sostituisce alle barre?», Q-172
 * (a)): its sessions in the 90 days up to its newest, each with its Strength (the best e1RM, TR-21),
 * its Volume (working sets of it in the 7 days ending that day, TR-25: sets per week, never
 * tonnage) and its Score (that session's, one truth with the row's). Pure.
 */
import type { TrendData } from "@lifeos/kit";
import type { ExerciseSession } from "@lifeos/core/training";
import { training } from "@/i18n/training";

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
  /** Each session's score, by its session's id. */
  scores: ReadonlyMap<string, number | null>,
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
    voto: shown.map((s) => (s.sessionId ? (scores.get(s.sessionId) ?? null) : null)),
  };
}

/** Its time chart's data with its words (VIS-115): Strength · Volume (dashed) · Score; its icon the
 * exercise's own (Q-250 (a)). */
export function trendData(t: ExerciseTrend, glyph: TrendData["glyph"]): TrendData {
  const w = training.exercise.box.chart;
  return {
    days: t.days,
    lines: [
      { key: "forza", name: w.forza, values: t.forza },
      { key: "volume", name: w.volume, values: t.volume, dashed: true },
      { key: "voto", name: w.voto, values: t.voto },
    ],
    windows: [7, 30, 90],
    words: { window: w.window, chart: w.name },
    glyph,
  };
}
