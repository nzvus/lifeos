/**
 * core/food/compounds.ts — what a food carries besides nutrients (kinds.md
 * «compounds»: caffeine in mg, creatine in g, per 100 of the food; v1's
 * ingredient compounds), summed over a meal's lines, and the caffeine still
 * in the body at a later time (dossiers/ranges.md §5): each dose halves
 * every 5 h, an average (2–10 h between people; EFSA 2015) said as an
 * estimate.
 */
import { lineEstimates } from "./kinds";
import { lineTotals, type SnapshotLine } from "./totals";

/**
 * «Composti» (FD-65; his Q-30 (2)(a), 24 Nov), per 100: caffeine mg, creatine g, taurine mg,
 * alcohol g and EPA+DHA mg (R-61).
 */
export const COMPOUND_FIELDS = [
  "caffeine",
  "creatine",
  "taurine",
  "alcohol",
  "epa_dha",
] as const;
export type Compound = (typeof COMPOUND_FIELDS)[number];
/** The ones taken by doses (FD-64): a glass of wine or a salmon is no «assunzione». */
export const DOSED: readonly Compound[] = ["caffeine", "creatine", "taurine"];
/** None of any. */
export const noCompounds = (): Record<Compound, number> => ({
  caffeine: 0,
  creatine: 0,
  taurine: 0,
  alcohol: 0,
  epa_dha: 0,
});

/** One «unità alcolica», in g of alcohol (CREA 2018). */
export const ALCOHOL_UNIT_G = 12;

export const CAFFEINE_HALF_LIFE_H = 5;

type Line = {
  itemId: string | null;
  productId?: string | null;
  quantity: string;
  values?: Readonly<Record<string, string>>;
};

/** A meal's compounds, each in its unit, from its foods'; 0 when none. */
export function mealCompounds(
  lines: readonly Line[],
  servings: string | null,
  compounds: ReadonlyMap<string, Record<string, string>>,
): Record<Compound, number> {
  const times = Number(servings ?? "1");
  const out = noCompounds();
  for (const l of lines) {
    const c = lineEstimates(l, compounds);
    if (!c) continue;
    for (const k of COMPOUND_FIELDS)
      if (c[k] !== undefined) out[k] += (Number(c[k]) * Number(l.quantity) * times) / 100;
  }
  return out;
}

/**
 * What an entry with no energy is by its dose, a coffee before a creatine (FOOD-40), and how much;
 * null for one with energy (a meal's compounds stay its pills) or with neither.
 */
export function doseAlone(
  lines: readonly (Line & SnapshotLine)[],
  servings: string | null,
  compounds: ReadonlyMap<string, Record<string, string>>,
): { of: "coffee" | "creatine"; amount: number } | null {
  const { caffeine, creatine } = mealCompounds(lines, servings, compounds);
  if (!(caffeine > 0 || creatine > 0)) return null;
  if (Number(lineTotals(lines, servings)["kcal"] ?? 0) > 0) return null;
  return caffeine > 0
    ? { of: "coffee", amount: caffeine }
    : { of: "creatine", amount: creatine };
}

/** The caffeine left at `at` from doses taken before it, in mg. */
export function caffeineLeft(
  doses: readonly { at: Date; mg: number }[],
  at: Date,
): number {
  return doses.reduce((left, d) => {
    const h = (at.getTime() - d.at.getTime()) / 3_600_000;
    return h < 0 ? left : left + d.mg * 0.5 ** (h / CAFFEINE_HALF_LIFE_H);
  }, 0);
}

/** Hours before bed for the last coffee (Gardiner 2023: 8,8 h for ≈ 107 mg; 13,2 h for ≈ 217 mg). */
export const LAST_COFFEE_H = 9;
export const LAST_STRONG_H = 13;
/** A dose above this is judged as a pre-workout's (the 13-hour rule). */
export const STRONG_MG = 150;
/** Caffeine still in body at bedtime that leaves sleep alone (EFSA; dossiers/compounds.md §4: < 50 good). */
export const BED_OK_MG = 50;
/** EFSA 2015: a day and one dose for healthy adults. */
export const DAY_MAX_MG = 400;
export const DOSE_MAX_MG = 200;
/** Fewer nights than this and the usual bedtime is not known. */
const USUAL_NIGHTS = 3;

/**
 * His usual bedtime, minutes from his day's midnight (after midnight as 1440 +):
 * the median start of the nights given (dossiers/compounds.md §4); null under 3 nights.
 */
export function usualBedMinute(
  starts: readonly Date[],
  localMinute: (d: Date) => number,
): number | null {
  const m = starts
    .map(localMinute)
    .map((x) => (x < 12 * 60 ? x + 1440 : x))
    .sort((a, b) => a - b);
  if (m.length < USUAL_NIGHTS) return null;
  const h = Math.floor(m.length / 2);
  return Math.round(m.length % 2 ? m[h]! : (m[h - 1]! + m[h]!) / 2);
}

/** When a dose stops being harmless to that night's sleep. */
export const lastDoseAt = (bed: Date, mg: number): Date =>
  new Date(bed.getTime() - (mg > STRONG_MG ? LAST_STRONG_H : LAST_COFFEE_H) * 3_600_000);
