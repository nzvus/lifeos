/**
 * A session as its instrument (his §272–§285; target §8.4 (5), PAT-106, MOD-62): shut, the
 * minutes' tile filled to the exercises done of those it holds; open, the fill grown below as the
 * session's cube (`features/training/session-cube.ts`), its sets and reps drawn in its cuts. A
 * session not done with no set yet draws the same cube, every proposed set dashed, and says
 * its expected minutes in the head (Q-407 (a)). Null for a done one with no working set.
 */
import {
  F,
  type ProgressData,
  type BoxEntry,
  type CubeData,
  type Fact,
  type TrendData,
} from "@lifeos/kit";
import type { SessionTrend } from "@/features/training/session-score";
import { training } from "@/i18n/training";
import type { DayItem } from "@lifeos/core/day";

export type Grown = {
  gauge: NonNullable<BoxEntry["gauge"]>;
  /** The head's value, when the type's own line does not say it (a come stai's «5/5»). */
  value?: string;
  /** Its value grown as a Progress… */
  at?: ProgressData;
  /** …or as an activity's cube (PAT-106). */
  cube?: CubeData;
  /** …or as a reach over time, its goal a band (Q-183 (a)). */
  trend?: TrendData;
  /** Its members as tiles, under the score (his §281: one sideways row). */
  facts?: Fact[];
};

export function sessionGrown(
  i: DayItem,
  cube: CubeData | undefined,
  /** Its routine's sessions over time: the chart in place of «Nel tempo» (VIS-115, Q-182 (a)). */
  trend?: SessionTrend | null,
  /** A routine of the day's expected minutes (`readSessionViews`). */
  minutes?: number | null,
): Grown | null {
  const ex = i.children;
  const work = (c: DayItem) => c.sets.filter((s) => !s.warmup);
  if (!cube || ex.length === 0) return null;
  if (i.status !== "planned" && !ex.some((c) => work(c).length > 0)) return null;
  const done = ex.filter((c) => work(c).length > 0);
  return {
    gauge: {
      share: done.length / ex.length,
      label: done.length + " esercizi su " + ex.length,
    },
    ...(minutes ? { value: training.gym.left(F.num(minutes, "min")) } : {}),
    cube: trend
      ? { ...cube, trend: trendOf(trend, { fam: i.family, kind: i.kind.key }) }
      : cube,
  };
}

/** Volume (dashed, as the exercise's) · Score, 7 · 30 · 90 (VIS-115). */
function trendOf(t: SessionTrend, glyph: TrendData["glyph"]): TrendData {
  const w = training.routine.chart;
  return {
    days: t.days,
    lines: [
      {
        key: "volume",
        name: w.volume,
        values: t.volume,
        dashed: true,
        sign: { unit: training.gym.weekUnit },
      },
      { key: "voto", name: w.voto, values: t.voto },
    ],
    windows: [7, 30, 90],
    words: { window: training.exercise.box.chart.window, chart: w.name },
    glyph,
  };
}
