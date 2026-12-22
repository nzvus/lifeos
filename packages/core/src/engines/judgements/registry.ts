/**
 * E7 — the registry: the models whose parts, weights and ranges engines.md E7
 * declares. Distribution and the full recovery model (check-in z-scores,
 * balance, load) have parts but no weights yet; they join when their
 * weights are chosen from their evidence (never a shared pattern by default).
 * NOVA is shown, not scored.
 */
import type { PartDef, ScoringModel } from "./model";

const DATE = "2026-10-17";
const w = (d: number, min: number, max: number) => ({ default: d, min, max });

export const FOOD: ScoringModel = {
  id: "food",
  domain: "food",
  version: 3,
  // v2: five parts more (2026-10-25). v3: «fit» and «timing» become «portion» (FD-55, MOD-64;
  // his «yc» on Q-69 (a), 28 Nov): a meal against its share of the day's ranges.
  date: "2026-11-28",
  parts: [
    {
      key: "density",
      ref: ["fixed"] as const,
      own: true,
      cuts: { line: "share" },
      weight: w(30, 20, 50),
      why: "Nutrients per 100 kcal: protein × DIAAS, fibre, K, Ca, Fe, Mg, vitamins A/C/D, folate, omega-3.",
    },
    {
      key: "limits",
      ref: ["fixed"] as const,
      cuts: { line: "share" },
      weight: w(20, 15, 100),
      locked: true,
      why: "Free sugars, sodium, saturated and trans fat per 100 kcal: health limits.",
    },
    {
      key: "value",
      // full at the best fifth of his own priced foods (Q-55 (a)): sources only rank foods by
      // nutrients per euro, and the rank depends on the price list, so no standard exists (W-162)
      ref: ["history"] as const,
      whole: "a ratio, each nutrient capped: no share of a riga",
      weight: w(10, 0, 30),
      why: "Useful nutrients per euro, against his own priced foods: no source gives a line.",
    },
    {
      key: "portion",
      // his usual stays (Q-632 (a)): «not enough evidence» for meal patterns (NNR 2023)
      ref: ["history", "context"] as const,
      cuts: { nutrient: "mean" },
      weight: w(14, 0, 30),
      why: "Its kcal and macros against its share of the day's ranges: his usual share, moved by the day's other meals, a session near it and the hour of bed. No source says how to share the day among meals.",
    },
    {
      key: "carbsQuality",
      ref: ["fixed"] as const,
      own: true,
      cuts: { line: "share" },
      weight: w(8, 0, 20),
      why: "Carbs from whole or intrinsic sources; carbs per gram of fibre (10:1 or better).",
    },
    {
      key: "fatQuality",
      ref: ["fixed"] as const,
      own: true,
      cuts: { line: "share" },
      weight: w(7, 0, 20),
      why: "Unsaturated fat against saturated (2:1 or better).",
    },
    {
      key: "satiety",
      ref: ["fixed"] as const,
      own: true,
      cuts: { line: "share" },
      weight: w(7, 0, 20),
      why: "Protein and fibre per 100 kcal.",
    },
    {
      key: "variety",
      ref: ["fixed"] as const,
      own: true,
      whole: "steps on the food groups",
      weight: w(4, 0, 15),
      why: "Food groups in the meal.",
    },
  ],
  sources: [
    "NRF 9.3 (Drewnowski 2009)",
    "WHO 2015/2023",
    "EFSA DRVs",
    "FAO 2013 (DIAAS)",
    "Liu 2023 (carb:fibre 10:1)",
    "AHA 2017 (fat quality)",
    "Holt 1995 (satiety)",
    "ISSN 2017 (protein timing)",
    "NNR 2023 (meal patterns)",
  ],
};

export const SLEEP: ScoringModel = {
  id: "sleep",
  domain: "sleep",
  version: 2,
  date: "2026-10-30",
  parts: [
    {
      key: "duration",
      // 7–9 h, the same for every adult (Hirshkowitz 2015): a rule, not a number of his (W-162)
      ref: ["fixed"] as const,
      whole: "one number: the hours of the day",
      weight: w(35, 25, 50),
      why: "Hours slept in the day, naps included, against an adult's 7–9 h.",
    },
    {
      key: "regularity",
      ref: ["history"] as const,
      whole: "one number: the gap from his mean",
      weight: w(35, 30, 100),
      locked: true,
      why: "Bed and wake times against the 7-day mean: regularity predicts mortality better than duration. The consensus (NSF 2023) says to be regular and gives no hour: his own mean.",
    },
    {
      key: "continuity",
      ref: ["fixed"] as const,
      whole: "one number: the minutes awake",
      weight: w(10, 0, 20),
      why: "Minutes awake inside the night: a broken night rests less than a whole one.",
    },
    {
      key: "feel",
      ref: ["self"] as const,
      cuts: { answer: "mean" },
      weight: w(20, 0, 30),
      why: "The morning check-in.",
    },
  ],
  sources: ["Windred 2024", "Hirshkowitz 2015", "Ohayon 2017", "NSF 2023"],
};

export const SESSION: ScoringModel = {
  id: "session",
  domain: "training",
  version: 2,
  // v2 (MOD-43, Q-157 (a), Q-170 (a), Q-176 (a)): every part graded; tenuta, costanza added.
  date: "2026-12-01",
  parts: [
    {
      key: "progression",
      ref: ["history"] as const,
      cuts: { exercise: "mean" },
      weight: w(30, 20, 50),
      why: "e1RM, or reps at the same load, against the last sessions.",
    },
    {
      key: "volume",
      ref: ["context"] as const,
      cuts: { exercise: "share" },
      weight: w(25, 15, 40),
      why: "Hard sets against the block's plan.",
    },
    {
      key: "effort",
      ref: ["context"] as const,
      cuts: { exercise: "mean" },
      weight: w(15, 10, 30),
      why: "Reps in reserve within the planned band.",
    },
    {
      key: "rests",
      // TR-63's band, one for every exercise (TR-50, Q-352 (a)): no longer his planned rest
      ref: ["fixed"] as const,
      cuts: { exercise: "mean" },
      weight: w(10, 0, 20),
      why: "Working rests inside 60 s – 3 min.",
    },
    {
      key: "holding",
      // tenuta (Q-170 (a)): the reps kept from the first to the last set at one load
      ref: ["fixed"] as const,
      own: true,
      cuts: { exercise: "mean" },
      weight: w(10, 0, 25),
      why: "Reps kept across the working sets at one load: a drop up to 20 % is normal.",
    },
    {
      key: "constancy",
      // costanza (Q-631 (a) over Q-176 (a)): the muscle every week, and his own rhythm
      ref: ["fixed", "history"] as const,
      cuts: { exercise: "mean" },
      weight: w(10, 0, 20),
      why: "Its main muscle trained in each of the last 4 weeks, or his own rhythm with the exercise (the 12 weeks before) if worse.",
    },
  ],
  sources: ["Schoenfeld 2017", "Helms 2016 (RIR)", "ACSM 2026", "WHO 2020", "Grgic 2017"],
};

export const WEIGHING: ScoringModel = {
  id: "weighing",
  domain: "body",
  version: 1,
  date: DATE,
  parts: [
    {
      key: "reliable",
      ref: ["context"] as const,
      own: true,
      whole: "a product of its clues",
      weight: w(30, 20, 100),
      locked: true,
      why: "Morning, fasted, after the toilet, same scale; lowered by the day before. It also weighs the weigh-in in the trend (E4).",
    },
    {
      key: "pace",
      ref: ["personal", "history"] as const,
      whole: "one number",
      weight: w(40, 25, 55),
      why: "The 7-day trend's slope against the goal's, within 0.25–1 % a week.",
    },
    {
      key: "consistency",
      ref: ["history"] as const,
      own: true,
      cuts: { day: "share" },
      weight: w(30, 10, 40),
      why: "Valid weigh-ins in the last 7 days. The number itself is never judged.",
    },
  ],
  sources: ["Thomas 2014", "Helms 2014", "Zheng 2015"],
};

export const WATER: ScoringModel = {
  id: "water",
  domain: "hydration",
  version: 1,
  date: DATE,
  parts: [
    {
      key: "expected",
      ref: ["context"] as const,
      cuts: { drink: "share" },
      weight: w(50, 30, 70),
      why: "The day's need (E10) spread over the waking hours, against what was drunk by now.",
    },
    {
      key: "afterTraining",
      ref: ["context"] as const,
      cuts: { drink: "share" },
      weight: w(30, 10, 40),
      why: "1.25–1.5 × the estimated sweat within 2 h.",
    },
    {
      key: "spread",
      ref: ["fixed", "context"] as const,
      own: true,
      whole: "a product: the doses by the late ones",
      weight: w(20, 0, 30),
      why: "Small doses, and little in the 2 h before bed.",
    },
  ],
  sources: ["EFSA 2010", "ACSM 2007", "Shirreffs 1996"],
};

/**
 * The day (the boards' «Il giorno», dossiers/ranges.md §5): its targets, from
 * each number's zones (E5 ranges); recovery, the night's score until E7's
 * recovery model has its other parts; habits, the share of what was planned
 * that got done. A summary of domains, so its parts are other models'
 * results, never their raw numbers mixed.
 */
export const DAY: ScoringModel = {
  id: "day",
  domain: "day",
  version: 2,
  date: "2026-10-25",
  parts: [
    {
      key: "dayTargets",
      ref: ["fixed", "personal", "history", "context"] as const,
      cuts: { nutrient: "mean" },
      weight: w(40, 30, 60),
      why: "Each macro, limit and the micros as one, by its zone (E5 ranges).",
    },
    {
      key: "recovery",
      ref: ["voto"] as const,
      whole: "another voto: the night has its own bar",
      weight: w(30, 20, 50),
      why: "The night's score: duration, regularity, how you feel.",
    },
    {
      key: "habits",
      ref: ["context"] as const,
      cuts: { entry: "mean" },
      weight: w(15, 0, 30),
      why: "What was planned for the day and got done.",
    },
    {
      key: "proteinSpread",
      ref: ["personal"] as const,
      cuts: { meal: "share" },
      weight: w(15, 0, 25),
      why: "Meals with at least 0.3 g/kg of protein: three or more full (Areta 2013).",
    },
  ],
  sources: ["dossiers/ranges.md", "ISSN 2017", "WHO 2015/2023", "Windred 2024"],
};

export const REGISTRY: readonly ScoringModel[] = [
  FOOD,
  SLEEP,
  SESSION,
  WEIGHING,
  WATER,
  DAY,
];

/** Declared in the spec with parts but no weights yet: listed so the score's page can say so. */
export const PENDING = ["distribution", "recoveryFull"] as const;

/** A model's criterion as declared (its reference, MOD-43; whose its numbers are), by the model's id. */
export function partDef(model: string, key: string): PartDef | undefined {
  return REGISTRY.find((m) => m.id === model)?.parts.find((p) => p.key === key);
}
