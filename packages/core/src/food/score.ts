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
import { sharesOf, type Cut } from "../engines/judgements/cuts";
import { bandScore } from "../engines/judgements/model";
import { macroKinds } from "./kinds";
import { dayMicros } from "./micros";

export type ScoreLine = {
  /** The line's key, for its share of each criterion (MOD-61). */
  key?: string;
  quantity: string;
  values: Record<string, string>;
  estimates?: Record<string, string> | undefined;
};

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

const QUALITY: Record<string, number> = { high: 1, medium: 0.8, low: 0.6, none: 0.7 };
const DENSITY_MICROS: Micro[] = ["k", "ca", "fe", "mg", "vitA", "vitC", "vitD", "folate"];
/** EFSA's adequate intake of ALA, 0.5 % of a 2 000 kcal day, in g. */
const OMEGA3_REF_G = 1.1;
/** Fully dense: four times its energy share of the day's needs. */
const DENSE_TIMES = 4;
/** A meal's allowance is at least this share of the day's limit. */
const MIN_LIMIT_SHARE = 0.1;
const SODIUM_G_PER_DAY = 2;
const SODIUM_PER_SALT = 0.4;
const COVER = 0.8;
const MIN_DENSITY_NUTRIENTS = 6;
const MIN_KCAL = 5;
/** A line's price per 100 (core/food/cost `PRICE_FIELD`), in cents. */
const PRICE = "cents";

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

/** 0 at `bad`, 1 at `good`, straight between (either order). */
const ramp = (v: number, bad: number, good: number) =>
  Math.max(0, Math.min(1, (v - bad) / (good - bad)));
const meanOf = (xs: readonly (number | null)[]) => {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};

export function foodParts(
  lines: readonly ScoreLine[],
  servings: string | null,
  refs: DailyRefs,
): FoodParts | null {
  const times = Number(servings ?? "1");
  const own = lines.map((l) => ({
    quantity: l.quantity,
    values: l.values,
    ...(l.estimates ? { estimates: l.estimates } : {}),
  }));
  const amount = (l: ScoreLine, field: string) =>
    (Number(l.values[field] ?? 0) * Number(l.quantity) * times) / 100;
  const kcalOf = (l: ScoreLine) => amount(l, "kcal");
  const kcal = lines.reduce((a, l) => a + kcalOf(l), 0);
  if (!(kcal >= MIN_KCAL)) return null;
  const per100 = 100 / kcal;
  const total = (field: string) => lines.reduce((a, l) => a + amount(l, field), 0);
  // Whether the foods carrying a value make enough of the meal's energy to count it.
  const covered = (has: (l: ScoreLine) => boolean) =>
    lines.reduce((a, l) => a + (has(l) ? kcalOf(l) : 0), 0) / kcal >= COVER;
  const kinds = macroKinds(own, servings);
  const day = refs.kcal > 0 ? refs.kcal : 2000;
  const fullDensity = DENSE_TIMES * (100 / day);

  const density: Record<string, number> = {};
  const share = (v: number, ref: number) => Math.min(1, (v * per100) / ref);
  const protein = Object.entries(kinds.protein).reduce(
    (a, [k, g]) => a + g * (QUALITY[k] ?? QUALITY["none"]!),
    0,
  );
  if (refs.protein > 0 && covered((l) => l.values["protein"] !== undefined))
    density["protein"] = share(protein, refs.protein);
  if (refs.fibre > 0 && covered((l) => l.values["fibre"] !== undefined))
    density["fibre"] = share(total("fibre"), refs.fibre);
  const micros = dayMicros([{ servings, lines: own }]);
  for (const m of DENSITY_MICROS) {
    const ref = refs.micros[m];
    if (ref && covered((l) => l.estimates?.[m] !== undefined))
      density[m] = share(micros[m] ?? 0, ref);
  }
  if (covered((l) => l.estimates?.["fat_n3"] !== undefined || amount(l, "fat") === 0))
    density["omega3"] = share(kinds.fat["n3"] ?? 0, OMEGA3_REF_G);
  const ds = Object.values(density);
  // «Valore per euro» (his Q-55 (a)): what the meal brings of each density nutrient, as a share of
  // the day's need (≤ 1 each), per euro of its priced lines
  const brought: Record<string, number> = {
    protein: protein / refs.protein,
    fibre: total("fibre") / refs.fibre,
    omega3: (kinds.fat["n3"] ?? 0) / OMEGA3_REF_G,
    ...Object.fromEntries(
      DENSITY_MICROS.map((m) => [m, (micros[m] ?? 0) / (refs.micros[m] ?? Infinity)]),
    ),
  };
  const euros = total(PRICE) / 100;
  const perEuro =
    ds.length >= MIN_DENSITY_NUTRIENTS &&
    euros > 0 &&
    covered((l) => l.values[PRICE] !== undefined)
      ? Object.keys(density).reduce((a, k) => a + Math.min(1, brought[k] ?? 0), 0) / euros
      : undefined;

  const allowance = Math.max(MIN_LIMIT_SHARE, kcal / day);
  const daily = {
    freeSugars: (0.1 * day) / 4,
    sodium: SODIUM_G_PER_DAY,
    saturated: (0.1 * day) / 9,
    trans: (0.01 * day) / 9,
  };
  const limits: Record<string, number> = {};
  const ratio = (g: number, key: keyof typeof daily) => g / (daily[key] * allowance);
  if (covered((l) => l.values["salt"] !== undefined))
    limits["sodium"] = ratio(total("salt") * SODIUM_PER_SALT, "sodium");
  if (covered((l) => l.values["saturatedFat"] !== undefined))
    limits["saturated"] = ratio(total("saturatedFat"), "saturated");
  if (
    covered((l) => l.estimates?.["carbs_free"] !== undefined || amount(l, "carbs") === 0)
  )
    limits["freeSugars"] = ratio(kinds.carbs["free"] ?? 0, "freeSugars");
  if (covered((l) => l.estimates?.["fat_trans"] !== undefined || amount(l, "fat") === 0))
    limits["trans"] = ratio(kinds.fat["trans"] ?? 0, "trans");
  const ls = Object.values(limits).map((r) => (r <= 1 ? 1 : r >= 2 ? 0 : 2 - r));

  // Carbohydrate quality: the share from whole or intrinsic sources (≥ 75 % good, ≤ 30 %
  // poor) and carbs per gram of fibre (≤ 10:1 good, ≥ 25:1 poor; Liu 2023's 10:1 ratio).
  const carbs = total("carbs");
  const carbKinds = Object.values(kinds.carbs).reduce((a, b) => a + b, 0);
  const carbsQuality =
    carbs >= 5
      ? meanOf([
          carbKinds > 0 &&
          covered(
            (l) =>
              l.estimates?.["carbs_whole"] !== undefined ||
              l.estimates?.["carbs_intrinsic"] !== undefined ||
              amount(l, "carbs") === 0,
          )
            ? ramp(
                ((kinds.carbs["whole"] ?? 0) + (kinds.carbs["intrinsic"] ?? 0)) /
                  carbKinds,
                0.3,
                0.75,
              )
            : null,
          covered((l) => l.values["fibre"] !== undefined)
            ? total("fibre") > 0
              ? ramp(carbs / total("fibre"), 25, 10)
              : 0
            : null,
        ])
      : null;
  // Fat quality: unsaturated against saturated (≥ 2:1 good, ≤ 0.5:1 poor; AHA).
  const fat = total("fat");
  const unsat =
    (kinds.fat["mufa"] ?? 0) + (kinds.fat["pufa6"] ?? 0) + (kinds.fat["n3"] ?? 0);
  const sat = kinds.fat["sfa"] ?? 0;
  const fatQuality =
    fat >= 3 &&
    covered((l) => l.estimates?.["fat_mufa"] !== undefined || amount(l, "fat") === 0)
      ? sat > 0
        ? ramp(unsat / sat, 0.5, 2)
        : 1
      : null;
  // Satiety: protein and fibre per 100 kcal (≥ 6 g and ≥ 2 g full; Holt 1995's satiety index).
  const fibreFull = covered((l) => l.values["fibre"] !== undefined)
    ? ramp(total("fibre") * per100, 0.3, 2)
    : null;
  const satiety = meanOf([
    covered((l) => l.values["protein"] !== undefined)
      ? ramp(total("protein") * per100, 1, 6)
      : null,
    fibreFull,
  ]);
  // Variety: the food groups of the lines bringing ≥ 10 % of its energy (a meal of one food: none).
  const groups = new Set(
    lines
      .filter((l) => kcalOf(l) >= 0.1 * kcal && l.estimates?.["group"])
      .map((l) => l.estimates!["group"]!),
  );
  const variety =
    lines.length >= 2 && groups.size > 0
      ? ([0, 0.25, 0.6, 0.85][groups.size] ?? 1)
      : null;
  return {
    carbsQuality,
    fatQuality,
    satiety,
    variety,
    fuel: {
      carbsQuality: carbsQuality === null ? null : 1 - carbsQuality,
      satiety: fibreFull === null ? null : 1 - fibreFull,
    },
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
): Record<string, number[]> {
  const times = Number(servings ?? "1");
  const amount = (l: ScoreLine, field: string) =>
    (Number(l.values[field] ?? 0) * Number(l.quantity) * times) / 100;
  const of = (field: string) => sharesOf(lines.map((l) => amount(l, field)));
  const mean = (arrays: number[][]) => {
    const full = arrays.filter((a) => a.length === lines.length);
    return full.length
      ? lines.map((_, i) => full.reduce((a, s) => a + s[i]!, 0) / full.length)
      : [];
  };
  const one = (l: ScoreLine) => ({
    quantity: l.quantity,
    values: l.values,
    ...(l.estimates ? { estimates: l.estimates } : {}),
  });
  const kinds = lines.map((l) => macroKinds([one(l)], servings));
  const micros = lines.map((l) => dayMicros([{ servings, lines: [one(l)] }]));
  const protein = sharesOf(
    kinds.map((k) =>
      Object.entries(k.protein).reduce(
        (a, [q, g]) => a + g * (QUALITY[q] ?? QUALITY["none"]!),
        0,
      ),
    ),
  );
  const density = mean([
    ...(refs.protein > 0 ? [protein] : []),
    ...(refs.fibre > 0 ? [of("fibre")] : []),
    ...DENSITY_MICROS.filter((m) => refs.micros[m]).map((m) =>
      sharesOf(micros.map((x) => x[m] ?? 0)),
    ),
    sharesOf(kinds.map((k) => k.fat["n3"] ?? 0)),
  ]);
  const parts = foodParts(lines, servings, refs);
  const worst = parts
    ? Object.entries(parts.detail.limits).sort((a, b) => b[1] - a[1])[0]?.[0]
    : undefined;
  const limitShares: Record<string, () => number[]> = {
    sodium: () => of("salt"),
    saturated: () => of("saturatedFat"),
    freeSugars: () => sharesOf(kinds.map((k) => k.carbs["free"] ?? 0)),
    trans: () => sharesOf(kinds.map((k) => k.fat["trans"] ?? 0)),
  };
  return {
    density,
    limits: worst ? (limitShares[worst]?.() ?? []) : [],
    carbsQuality: of("carbs"),
    fatQuality: of("fat"),
    satiety: mean([of("protein"), of("fibre")]),
  };
}

/**
 * The stand-in a pasto's bar still draws for the three criteria that are whole (W-180): varietà and
 * valore by the energy, porzione by the energy and the protein. No number of the engine reads it.
 * shortcut: kept so the screen does not change unasked; goes when the user says yes to the look.
 */
export function standInShares(lines: readonly ScoreLine[]): Record<string, number[]> {
  const of = (field: string) =>
    sharesOf(lines.map((l) => Number(l.values[field] ?? 0) * Number(l.quantity)));
  const kcal = of("kcal");
  const protein = of("protein");
  const both = [kcal, protein].filter((a) => a.length > 0);
  return {
    variety: kcal,
    value: kcal,
    portion: both.length
      ? lines.map((_, i) => both.reduce((a, s) => a + s[i]!, 0) / both.length)
      : [],
  };
}

/** Its criteria by riga as `score()` takes them, a riga by its key, else its place. */
export function lineCuts(
  lines: readonly ScoreLine[],
  servings: string | null,
  refs: DailyRefs,
): Record<string, Cut> {
  return Object.fromEntries(
    Object.entries(lineShares(lines, servings, refs)).map(([key, xs]) => [
      key,
      {
        by: "line" as const,
        kind: "share" as const,
        parts: xs.map((share, i) => ({ key: lines[i]!.key ?? String(i), share })),
      },
    ]),
  );
}
