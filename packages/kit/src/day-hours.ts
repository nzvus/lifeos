/**
 * The day's hours, pure (W-47 round 5–6; VIS-64, VIS-103, MOD-65): sampled every 10 minutes, the
 * use's pieces as rates (kcal/h, stacked below the axis) and the eaten as each meal's energy
 * arriving over time (his Q-240 (a), 2 Dec: round 6's curve back, a «stima» until the absorption
 * model lands — proposal §3 fault 4): a 10-minute lag, then a gamma curve whose time constant grows
 * with the meal's kcal (≈ 2,5 kcal a minute leaving the stomach, Hunt & Stubbs 1975's order), so a
 * big meal arrives later and longer. Totals = parts: each meal's curve reaches its kcal.
 */
import type { WaterLane } from "./DayHours";
import { MACRO_KEYS } from "./energy";
import { ten } from "./numbers";

const STEP_MIN = 10;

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

/** The day's water by a minute, a step there taken: had, and what is planned over it, litres. */
export function waterAt(w: WaterLane, m: number): { had: number; plan: number } {
  const i = w.pts.findLastIndex((p) => p[0] <= m);
  const a = w.pts[i] ?? w.pts[0];
  if (!a) return { had: 0, plan: 0 };
  const b = w.pts[i + 1];
  const t = i >= 0 && b ? (m - a[0]) / (b[0] - a[0]) : 0;
  const at = (k: 1 | 2 | 3 | 4) => a[k] + (b ? (b[k] - a[k]) * t : 0);
  return { had: at(1) + at(2), plan: at(3) + at(4) };
}

export type Meal = {
  m: number;
  kcal: number;
  c: string;
  mk?: Record<string, number>;
  /** Still to eat: hatched (VIS-22, his Q-242 (a)). */
  planned?: boolean;
};

/** The balance by minute `now`: what is eaten, never a plan whose hour is gone, less what is spent. */
export function byNow(
  d: {
    meals: readonly Meal[];
    pieces: readonly { pts: readonly (readonly [number, number])[] }[];
  },
  now: number,
): { eaten: number; spent: number; gap: number } {
  const eaten = d.meals.reduce((a, q) => a + (q.m <= now && !q.planned ? q.kcal : 0), 0);
  const spent = d.pieces.reduce((a, p) => a + valueAt(p.pts, now), 0);
  return { eaten, spent, gap: ten(eaten - spent) };
}

/** The lag before a meal's energy arrives, minutes. */
const LAG = 10;
/** How much of a meal has arrived by minute `m` (0…1): a gamma(2) curve after the lag. */
export function arrived(q: Pick<Meal, "m" | "kcal">, m: number): number {
  const t = m - q.m - LAG;
  if (t <= 0 || q.kcal <= 0) return 0;
  const tau = Math.max(25, q.kcal / 5);
  return 1 - Math.exp(-t / tau) * (1 + t / tau);
}

/** The eaten as layers of running totals: one per meal, or one per macro (each meal's kcal
 * split by its macros' share) with the picked one lit. */
export function eatenLayers(
  meals: Meal[],
  M: number[],
  macro: string | null,
): { key: string; c: string; dim: boolean; planned: boolean; c2: number[] }[] {
  if (macro === null)
    return meals.map((q, j) => ({
      key: "p" + j,
      c: q.c,
      dim: false,
      planned: !!q.planned,
      c2: M.map((m) => q.kcal * arrived(q, m)),
    }));
  const share = (q: Meal, k: string) => {
    const tot = Object.values(q.mk ?? {}).reduce((a, b) => a + b, 0);
    return tot ? (q.mk?.[k] ?? 0) / tot : 0;
  };
  return MACRO_KEYS.map((k) => ({
    key: k,
    c: `var(--macro-${k})`,
    dim: macro !== k && macro !== "all",
    planned: false,
    c2: M.map((m) => meals.reduce((a, q) => a + q.kcal * arrived(q, m) * share(q, k), 0)),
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
