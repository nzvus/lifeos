/**
 * The day's hours, pure (W-47 round 5–6; VIS-64, VIS-103, MOD-65): sampled every 10 minutes, the
 * consumo's pieces as rates (kcal/h, stacked below the axis) and the eaten as running totals
 * (steps at each pasto's minute: what was logged, no absorption curve until its model lands —
 * proposal §3 fault 4). Totals = parts: the layers stack to the totals at every sample.
 */
import { MACRO_KEYS } from "./energy";

export const STEP_MIN = 10;

/** The minutes sampled, from `from` to `to` (both in). */
export function samples(from: number, to: number, step = STEP_MIN): number[] {
  const M: number[] = [];
  for (let m = from; m < to; m += step) M.push(m);
  M.push(to);
  return M;
}

/** A running total read at minute `m`, straight between its points, flat past its ends. */
export function valueAt(pts: readonly (readonly [number, number])[], m: number): number {
  if (pts.length === 0) return 0;
  if (m <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [b, kb] = pts[i]!;
    if (b >= m) {
      const [a, ka] = pts[i - 1]!;
      return ka + ((kb - ka) * (m - a)) / (b - a || 1);
    }
  }
  return pts.at(-1)![1];
}

/** A running total's rate at each sample, kcal/h (the first sample takes the second's). */
export function rates(totals: number[], M: number[]): number[] {
  return totals.map((_, i) => {
    const j = Math.max(1, i);
    const dm = M[j]! - M[j - 1]! || 1;
    return ((totals[j]! - totals[j - 1]!) / dm) * 60;
  });
}

export type Meal = { m: number; kcal: number; c: string; mk?: Record<string, number> };

/** The eaten as layers of running totals: one per pasto, or one per macro (each pasto's kcal
 * split by its macros' share) with the picked one lit. */
export function eatenLayers(
  meals: Meal[],
  M: number[],
  macro: string | null,
): { key: string; c: string; dim: boolean; c2: number[] }[] {
  if (macro === null)
    return meals.map((q, j) => ({
      key: "p" + j,
      c: q.c,
      dim: false,
      c2: M.map((m) => (m >= q.m ? q.kcal : 0)),
    }));
  const share = (q: Meal, k: string) => {
    const tot = Object.values(q.mk ?? {}).reduce((a, b) => a + b, 0);
    return tot ? (q.mk?.[k] ?? 0) / tot : 0;
  };
  return MACRO_KEYS.map((k) => ({
    key: k,
    c: `var(--macro-${k})`,
    dim: macro !== k,
    c2: M.map((m) =>
      meals.reduce((a, q) => a + (m >= q.m ? q.kcal * share(q, k) : 0), 0),
    ),
  }));
}

/** Layers stacked from zero: each its low and high edge at every sample. */
export function stacked(layers: number[][]): { lo: number[]; hi: number[] }[] {
  const n = layers[0]?.length ?? 0;
  let acc = Array.from({ length: n }, () => 0);
  return layers.map((l) => {
    const lo = acc;
    const hi = acc.map((a, i) => a + l[i]!);
    acc = hi;
    return { lo, hi };
  });
}
