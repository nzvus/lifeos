/**
 * A session as its instrument (his §272–§285; target §8.4 (5), PAT-106, MOD-62): shut, the
 * minutes' tile filled to the exercises done of those it holds; open, the fill grown below as the
 * session's cube (`features/training/session-cube.ts`), its sets and reps drawn in its cuts. Null
 * for a session with no set yet (a previsto keeps «Inizia»).
 */
import type { AndamentoData, BoxEntry, CubeData, Fact } from "@lifeos/kit";
import type { DayItem } from "@/core/day";

export type Grown = {
  gauge: NonNullable<BoxEntry["gauge"]>;
  /** The head's value, when the type's own line does not say it (a come stai's «5/5»). */
  value?: string;
  /** Its value grown as an Andamento… */
  at?: AndamentoData;
  /** …or as an activity's cube (PAT-106). */
  cube?: CubeData;
  /** Its members as tiles, under the voto (his §281: one sideways row). */
  facts?: Fact[];
};

export function sessionGrown(i: DayItem, cube: CubeData | undefined): Grown | null {
  const ex = i.children;
  const work = (c: DayItem) => c.sets.filter((s) => !s.warmup);
  if (!cube || ex.length === 0 || !ex.some((c) => work(c).length > 0)) return null;
  const done = ex.filter((c) => work(c).length > 0);
  return {
    gauge: {
      share: done.length / ex.length,
      label: done.length + " esercizi su " + ex.length,
    },
    cube,
  };
}
