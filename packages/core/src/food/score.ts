/**
 * core/food/score.ts — the parts of E7's «Food and meal» model for a meal or
 * a food (dossiers/meal-score.md §4; the developer's answers: as
 * recommended, 2026-10-24). A meal is the sum of its lines.
 *   density  NRF-style, per 100 kcal: each qualifying nutrient present as a
 *            share of the person's daily reference, capped at 100 %; protein
 *            weighted by its quality (high 1, medium 0.8, low 0.6, unknown
 *            0.7: a stand-in for DIAAS). Part = min(1, mean ÷ (4 × 100 kcal's
 *            share of the day)): a food bringing four times its energy share
 *            of what you need counts as fully dense (14.4 % on 2 778 kcal).
 *   limits   free sugars, sodium, saturated and trans fat against WHO's
 *            daily limits (free sugars < 10 % of energy, sodium < 2 g, SFA
 *            < 10 %, trans < 1 %) shared by the meal's energy, but never less
 *            than 10 % of the day's limit — per 100 kcal alone, spinach's own
 *            sodium would fail it. 1 at or under its allowance, 0 at twice
 *            it; the part is the worst limit known.
 *   value    nutrients per € (his Q-55 (a), 26 Nov): each density nutrient's share of the
 *            day's need (capped at 1) that the meal brings, summed, per euro it costs (its
 *            lines' `cents` per 100); full at `valueRef`, the 80th percentile of his own priced
 *            foods (the caller's). Left out when lines with a price make < 80 % of the energy,
 *            when density is not known, or without a reference.
 *   portion  «porzione» (FD-55, MOD-64): its kcal and macros against its share of the
 *            day's ranges; the caller's (`core/food/portion.ts`), null for a thing alone.
 * A nutrient counts only when the foods carrying it make ≥ 80 % of the
 * meal's energy; otherwise it is left out. Density needs at least 6 of its
 * 11 nutrients known, or a single one capped at 100 % would carry it (a
 * mayonnaise read without its micros scored like broccoli); a part with too
 * little is null and named by `score`. Under 5 kcal (a coffee) no score.
 * Sources: Drewnowski 2009 (NRF9.3); WHO 2015/2023; EFSA DRVs.
 */
import type { Micro } from "../engines/targets";
import type { Cut } from "../engines/judgements/cuts";
import { bandScore } from "../engines/judgements/model";
import { broughtBy, DENSITY_MICROS, sharesBy, type ScoreLine } from "./brought";

export type { ScoreLine } from "./brought";

/** The person's day: energy in kcal, protein and fibre in g, micros in their units (E5). */
export type DailyRefs = {
  kcal: number;
  protein: number;
  fibre: number;
  micros: Partial<Record<Micro, number>>;
  /** «Valore per euro»: the units per € that count as full value (his Q-55 (a)); none: left out. */
  valueRef?: number;
};

export type FoodParts = {
  density: number | null;
  limits: number | null;
  value: number | null;
  /** «Porzione» (FD-55): filled by the caller that knows the day; null for a thing alone. */
  portion: number | null;
  /** E7 FOOD v2 (the developer's ticks, 2026-10-25); null where not known. */
  carbsQuality: number | null;
  fatQuality: number | null;
  satiety: number | null;
  variety: number | null;
  /** Null because the thing has too little of it to judge, not because it is not known. */
  notItsOwn: readonly ("carbsQuality" | "fatQuality" | "variety")[];
  /**
   * Carbs quality and sazietà read for fuel (FD-51, `moment.ts`): carbs quality mirrored (refined,
   * little fibre = fast), sazietà as 1 − its fibre half (little fibre = light; protein does not
   * count against). Used only in the moment «prima di una sessione».
   */
  fuel: { carbsQuality: number | null; satiety: number | null };
  /** What made each part: nutrient → share of its reference (density), limit → ratio to its allowance. */
  detail: {
    density: Record<string, number>;
    limits: Record<string, number>;
    /** The density nutrients' shares of the day per euro, before the reference (Q-55 (a)). */
    perEuro?: number;
  };
};

/** EFSA's adequate intake of ALA, 0.5 % of a 2 000 kcal day, in g. */
const OMEGA3_REF_G = 1.1;
/** Fully dense: four times its energy share of the day's needs. */
const DENSE_TIMES = 4;
/** A meal's allowance is at least this share of the day's limit. */
const MIN_LIMIT_SHARE = 0.1;
const SODIUM_G_PER_DAY = 2;
const MIN_DENSITY_NUTRIENTS = 6;

/**
 * How well a block's meals fit it (E7 «fit to its block»; the 15 % and the
 * 50 % are this engine's choices): kcal within ±15 % of the block's is 1,
 * falling to 0 at ±65 %; protein from 85 % of the block's up is 1 (more is
 * not a fault), 0 under 35 %. The part is their mean.
 */
export function blockFit(
  got: { kcal: number; protein: number },
  block: { kcal: number; protein: number },
): number | null {
  if (!(block.kcal > 0)) return null;
  const kcal = bandScore(
    got.kcal,
    { low: 0.85 * block.kcal, high: 1.15 * block.kcal },
    0.5 * block.kcal,
  );
  if (!(block.protein > 0)) return kcal;
  const protein = bandScore(
    got.protein,
    { low: 0.85 * block.protein },
    0.5 * block.protein,
  );
  return (kcal + protein) / 2;
}

/** The parts as `score()` takes them (E7). */
export const partsOf = (p: FoodParts) => ({
  density: p.density,
  limits: p.limits,
  value: p.value,
  portion: p.portion,
  carbsQuality: p.carbsQuality,
  fatQuality: p.fatQuality,
  satiety: p.satiety,
  variety: p.variety,
});

/** What the lines bring (`brought.ts`, the same on every day) judged by the day's references. */
export function foodParts(
  lines: readonly ScoreLine[],
  servings: string | null,
  refs: DailyRefs,
): FoodParts | null {
  const got = broughtBy(lines, servings);
  if (!got) return null;
  const { kcal, protein, micros, omega3 } = got;
  const per100 = 100 / kcal;
  const day = refs.kcal > 0 ? refs.kcal : 2000;
  const fullDensity = DENSE_TIMES * (100 / day);

  const density: Record<string, number> = {};
  const share = (v: number, ref: number) => Math.min(1, (v * per100) / ref);
  if (refs.protein > 0 && got.known.has("protein"))
    density["protein"] = share(protein, refs.protein);
  if (refs.fibre > 0 && got.known.has("fibre"))
    density["fibre"] = share(got.fibre, refs.fibre);
  for (const m of DENSITY_MICROS) {
    const ref = refs.micros[m];
    if (ref && got.known.has(m)) density[m] = share(micros[m] ?? 0, ref);
  }
  if (got.known.has("omega3")) density["omega3"] = share(omega3, OMEGA3_REF_G);
  const ds = Object.values(density);
  // «Valore per euro» (his Q-55 (a)): what the meal brings of each density nutrient, as a share of
  // the day's need (≤ 1 each), per euro of its priced lines
  const brought: Record<string, number> = {
    protein: protein / refs.protein,
    fibre: got.fibre / refs.fibre,
    omega3: omega3 / OMEGA3_REF_G,
  };
  for (const m of DENSITY_MICROS)
    brought[m] = (micros[m] ?? 0) / (refs.micros[m] ?? Infinity);
  const perEuro =
    ds.length >= MIN_DENSITY_NUTRIENTS && got.euros > 0 && got.known.has("price")
      ? Object.keys(density).reduce((a, k) => a + Math.min(1, brought[k] ?? 0), 0) /
        got.euros
      : undefined;

  const allowance = Math.max(MIN_LIMIT_SHARE, kcal / day);
  const daily: Record<string, number> = {
    freeSugars: (0.1 * day) / 4,
    sodium: SODIUM_G_PER_DAY,
    saturated: (0.1 * day) / 9,
    trans: (0.01 * day) / 9,
  };
  const limits: Record<string, number> = {};
  for (const [key, g] of got.limited) limits[key] = g / (daily[key]! * allowance);
  const ls = Object.values(limits).map((r) => (r <= 1 ? 1 : r >= 2 ? 0 : 2 - r));
  return {
    ...got.own,
    density:
      ds.length >= MIN_DENSITY_NUTRIENTS
        ? Math.min(1, ds.reduce((a, b) => a + b, 0) / ds.length / fullDensity)
        : null,
    limits: ls.length ? Math.min(...ls) : null,
    value:
      perEuro !== undefined && refs.valueRef
        ? Math.min(1, perEuro / refs.valueRef)
        : null,
    portion: null,
    detail: { density, limits, ...(perEuro !== undefined ? { perEuro } : {}) },
  };
}

/**
 * Each line's share of each criterion's input (MOD-61, VIS-107; his §140): a meal's criteria are
 * built from sums over its lines, so a line's part of each sum is exact. Per criterion an array
 * in the lines' order summing to 1, or empty when the input is nothing (a meal with no fat has
 * no fat quality to split). Density: the mean of the line's share of each density nutrient;
 * limits: its share of the limit that decides; carbs and fat quality: of the carbs, of the fat;
 * satiety: of protein and fibre. Varietà (steps), valore (a ratio) and porzione (the mean of five
 * amounts, `portionCut`) are no sum over the lines: drawn whole (W-180). The whole's own last step
 * (a cap, a ramp) is not split.
 */
export function lineShares(
  lines: readonly ScoreLine[],
  servings: string | null,
  refs: DailyRefs,
  /** `foodParts` of the same three, when the caller has it. */
  parts = foodParts(lines, servings, refs),
): Record<string, readonly number[]> {
  const by = sharesBy(lines, servings);
  const mean = (arrays: (readonly number[])[]) => {
    const full = arrays.filter((a) => a.length === lines.length);
    return full.length
      ? lines.map((_, i) => full.reduce((a, s) => a + s[i]!, 0) / full.length)
      : [];
  };
  const density = mean([
    ...(refs.protein > 0 ? [by.quality] : []),
    ...(refs.fibre > 0 ? [by.fibre] : []),
    ...DENSITY_MICROS.filter((m) => refs.micros[m]).map((m) => by.micros[m]!),
    by.omega3,
  ]);
  const worst = parts
    ? Object.entries(parts.detail.limits).sort((a, b) => b[1] - a[1])[0]?.[0]
    : undefined;
  return {
    density,
    limits: worst ? (by.limits[worst] ?? []) : [],
    carbsQuality: by.carbs,
    fatQuality: by.fat,
    satiety: mean([by.protein, by.fibre]),
  };
}

/** Its criteria by riga as `score()` takes them, a riga by its key, else its place. */
export function lineCuts(
  lines: readonly ScoreLine[],
  servings: string | null,
  refs: DailyRefs,
  parts?: FoodParts | null,
): Record<string, Cut> {
  return Object.fromEntries(
    Object.entries(lineShares(lines, servings, refs, parts)).map(([key, xs]) => [
      key,
      {
        by: "line" as const,
        kind: "share" as const,
        parts: xs.map((share, i) => ({ key: lines[i]!.key ?? String(i), share })),
      },
    ]),
  );
}
