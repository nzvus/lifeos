/** features/day/test-priced.ts — a day priced, for this folder's tests only. */
import type { PricedDay } from "@lifeos/core/energy";

export const r = (low: number, high: number) => ({ low, high });
// A day priced like 27 Oct: base, 15 000 steps, the Push (energy-day.md §8).
export const day: PricedDay = {
  day: "2026-10-27",
  feet: { hours: 3.5, source: "median" },
  sessions: [{ id: "push", burn: r(339, 503), prior: r(254, 377), tail: r(20, 40) }],
  steps: { total: 15000, readings: [{ at: null, steps: 15000 }], spans: [], usual: null },
  meals: [],
  sleeps: [],
  prior: {
    bmr: 1800,
    baseline: r(2115, 2313),
    tef: r(180, 220),
    steps: r(452, 598),
    training: r(274, 417),
    total: r(2841, 3328),
  },
};
