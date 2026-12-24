/** TRIAL, never merged: what the redrawn day's tile is drawn from (server side). */
import type { EnergyRows } from "@lifeos/core/energy";

type Meals = {
  pasti: { key: string; kcal: number; sub?: string | null }[];
};

export function redrawDay(
  e: Meals | null | undefined,
  rows: EnergyRows | null,
  day: string,
) {
  const days = (rows?.closed ?? []).filter((d) => d !== day);
  return {
    meals: (e?.pasti ?? []).map((p) => ({
      key: p.key,
      kcal: p.kcal,
      moment: p.sub ?? null,
    })),
    past: days
      .map((d) => rows!.meals.filter((m) => m.day === d).reduce((a, m) => a + m.kcal, 0))
      .filter((v) => v > 0),
  };
}
