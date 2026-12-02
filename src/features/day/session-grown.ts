/**
 * A session as its instrument (his §272–§285; target §8.4 (5), PAT-106, MOD-62): shut, the
 * minutes' tile filled to the exercises done of those it holds; open, the fill grown below as the
 * session's cube (`features/training/session-cube.ts`), its sets and reps drawn in its cuts. Null
 * for a session with no set yet (a previsto keeps «Inizia»).
 */
import type { AndamentoData, BoxEntry, CubeData, Fact, TrendData } from "@lifeos/kit";
import type { SessionTrend } from "@/features/training/session-score";
import { training } from "@/i18n/training";
import type { DayItem } from "@/core/day";

export type Grown = {
  gauge: NonNullable<BoxEntry["gauge"]>;
  /** The head's value, when the type's own line does not say it (a come stai's «5/5»). */
  value?: string;
  /** Its value grown as an Andamento… */
  at?: AndamentoData;
  /** …or as an activity's cube (PAT-106). */
  cube?: CubeData;
  /** …or as a reach over time, its goal a band (Q-183 (a)). */
  trend?: TrendData;
  /** Its members as tiles, under the voto (his §281: one sideways row). */
  facts?: Fact[];
};

export function sessionGrown(
  i: DayItem,
  cube: CubeData | undefined,
  /** Its scheda's sessions over time: the chart in place of «Nel tempo» (VIS-115, Q-182 (a)). */
  trend?: SessionTrend | null,
): Grown | null {
  const ex = i.children;
  const work = (c: DayItem) => c.sets.filter((s) => !s.warmup);
  if (!cube || ex.length === 0 || !ex.some((c) => work(c).length > 0)) return null;
  const done = ex.filter((c) => work(c).length > 0);
  return {
    gauge: {
      share: done.length / ex.length,
      label: done.length + " esercizi su " + ex.length,
    },
    cube: trend
      ? { ...cube, trend: trendOf(trend, { fam: i.family, kind: i.kind.key }) }
      : cube,
  };
}

/** Volume (dashed, as the esercizio's) · Voto, 7 · 30 · 90 (VIS-115). */
function trendOf(t: SessionTrend, glyph: TrendData["glyph"]): TrendData {
  const w = training.routine.chart;
  return {
    days: t.days,
    lines: [
      { key: "volume", name: w.volume, values: t.volume, dashed: true },
      { key: "voto", name: w.voto, values: t.voto },
    ],
    windows: [7, 30, 90],
    words: { window: training.exercise.box.chart.window, chart: w.name },
    glyph,
  };
}
