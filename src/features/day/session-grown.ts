/**
 * A session as its instrument (his §272–§282; target §8.4 (5), ATT-19/20, VIS-111): shut, the
 * minutes' tile filled to the exercises done of those it holds; open, the fill grown below as one
 * column per exercise, its volume (kg × reps of the working sets), under «Serie» and how many
 * exercises were done; its exercises one sideways row of tiles, each its sets in words. Null for a
 * session with no set yet (a previsto keeps «Inizia»).
 */
import type { AndamentoData, BoxEntry, Fact } from "@lifeos/kit";
import type { DayItem } from "@/core/day";
import { setsText } from "./details";

export type Grown = {
  gauge: NonNullable<BoxEntry["gauge"]>;
  at: AndamentoData;
  /** Its members as tiles, under the voto (his §281: one sideways row). */
  facts?: Fact[];
};

export function sessionGrown(i: DayItem): Grown | null {
  const ex = i.children;
  const work = (c: DayItem) => c.sets.filter((s) => !s.warmup);
  if (ex.length === 0 || !ex.some((c) => work(c).length > 0)) return null;
  const done = ex.filter((c) => work(c).length > 0);
  const sets = done.reduce((a, c) => a + work(c).length, 0);
  const volume = (c: DayItem) =>
    work(c).reduce((a, s) => a + (s.reps ?? 0) * Number(s.loadKg ?? 0), 0);
  const all = done.length + " esercizi su " + ex.length;
  return {
    gauge: { share: done.length / ex.length, label: all },
    at: {
      fam: "fam-train",
      name: "Serie",
      value: String(sets),
      say: all,
      levels: [
        {
          name: "oggi",
          panels: [{ p: "bars", cap: "volume per esercizio", values: ex.map(volume) }],
        },
      ],
    },
    facts: ex.map((c, k) => ({
      key: c.id + ":" + k,
      label: c.item?.name ?? "Esercizio",
      shown: setsText(c.sets) || "saltato",
    })),
  };
}
