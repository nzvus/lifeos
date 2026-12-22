/**
 * An exercise's time chart (VIS-115; his Q-169 «quel grafico lo sostituisce alle barre?», Q-172
 * (a)): its sessions in the 90 days up to its newest, each with its Strength (the best e1RM, TR-21),
 * its Volume (working sets of it in the 7 days ending that day, TR-25: sets per week, never
 * tonnage) and its Score (that session's, one truth with the row's). A day with no Strength keeps
 * its best set, said as it was done: reps at the load, nothing estimated (Q-580 (a)). Pure.
 */
import { F, type TrendData } from "@lifeos/kit";
import { dayBest } from "@lifeos/core/engines/training/sets";
import type { ExerciseSession } from "@lifeos/core/training";
import { training } from "@/i18n/training";

/** A day's best set as done: reps at a load, reps alone, or seconds. */
type Best = { reps: number; kg?: number } | { s: number };
type Session = Omit<ExerciseSession, "sets"> & {
  sets: readonly (ExerciseSession["sets"][number] & { durationS?: number | null })[];
};

export type ExerciseTrend = {
  days: string[];
  forza: (number | null)[];
  /** Each day's best set (TR-21): what a day with no Strength says of itself. */
  best: (Best | null)[];
  volume: number[];
  voto: (number | null)[];
};

const DAY = 864e5;
export const TREND_DAYS = 90;

function bestOf(sets: Session["sets"]): Best | null {
  const loaded = dayBest(
    sets.flatMap((s) =>
      s.reps === null || s.loadKg === null
        ? []
        : [{ reps: s.reps, kg: Number(s.loadKg) }],
    ),
  );
  if (loaded) return loaded;
  const reps = Math.max(0, ...sets.map((s) => s.reps ?? 0));
  if (reps > 0) return { reps };
  const s = Math.max(0, ...sets.map((x) => x.durationS ?? 0));
  return s > 0 ? { s } : null;
}

export function exerciseTrend(
  /** Its sessions as the log reads them (any order; warm-ups already left out). */
  log: readonly Session[],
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
    best: shown.map((s) => bestOf(s.sets)),
    volume: shown.map((s) => {
      const t = Date.parse(s.day);
      return all
        .filter((o) => Date.parse(o.day) <= t && Date.parse(o.day) > t - 7 * DAY)
        .reduce((n, o) => n + o.sets.length, 0);
    }),
    voto: shown.map((s) => (s.sessionId ? (scores.get(s.sessionId) ?? null) : null)),
  };
}

/** What the Strength tile says of a day: its «forza stimata», else its best set as done; beside it
 * the session before, only where the two compare — both a Strength, or the same load (TR-22). */
function strengthSays(t: ExerciseTrend, i: number) {
  const now = t.forza[i] ?? null;
  const was = t.forza[i - 1] ?? null;
  if (now !== null)
    return { text: F.num(now, "kg"), ...(was !== null ? { was: F.n(was) } : {}) };
  const b = t.best[i];
  const p = t.best[i - 1];
  if (!b) return null;
  if ("s" in b)
    return { text: F.clock(b.s), ...(p && "s" in p ? { was: F.clock(p.s) } : {}) };
  return {
    text:
      b.kg === undefined
        ? F.num(b.reps, training.gym.repsShort)
        : b.reps + " × " + F.num(b.kg, "kg"),
    ...(p && "reps" in p && p.kg === b.kg ? { was: String(p.reps) } : {}),
  };
}

/** Its time chart's data with its words (VIS-115): Strength · Volume (dashed) · Score; its icon the
 * exercise's own (Q-250 (a)). */
export function trendData(t: ExerciseTrend, glyph: TrendData["glyph"]): TrendData {
  const w = training.exercise.box.chart;
  return {
    days: t.days,
    lines: [
      {
        key: "forza",
        name: w.forza,
        values: t.forza,
        says: t.days.map((_, i) => strengthSays(t, i)),
      },
      {
        key: "volume",
        name: w.volume,
        values: t.volume,
        dashed: true,
        says: t.volume.map((v) => ({ text: F.num(v, training.gym.weekUnit) })),
      },
      {
        key: "voto",
        name: w.voto,
        values: t.voto,
        // a score is its number alone (PAT-52)
        says: t.voto.map((v) => (v === null ? null : { text: F.n(v, 0) })),
      },
    ],
    windows: [7, 30, 90],
    words: { window: w.window, chart: w.name },
    glyph,
  };
}
