/**
 * E10 Hydration (engines.md E10). Advice with its reason, never a judgement.
 *   need      the EFSA adequate intake of total water (2.5 l a day for men,
 *             2.0 for women; ≈ 20 % from food), plus sweat by session
 *             (≈ 0.5–2 l/h by intensity and apparent temperature, ACSM 2007),
 *             plus a margin for heat above ≈ 25 °C
 *   intake    drinks plus food water from the catalogue, one sum against that whole
 *             need; at least DRINK_FLOOR_L of it is drunk (`foodCount`); habitual
 *             caffeine counts as fluid (Maughan & Griffin 2003; Killer 2014)
 *   after training, weighed before and after: 1.25–1.5 × the mass lost (ACSM 2007)
 * The sweat rates by intensity and the heat margin are this engine's
 * assumptions within ACSM's range; they are constants below, to be tuned.
 * The water score's parts (E7 "water") are computed here as 0–1 values.
 */
import { shareCut } from "../judgements/cuts";
import { round2 } from "../stats";

export type Sex = "male" | "female";

/** EFSA 2010 adequate intake of total water, litres a day. */
const EFSA_TOTAL_L: Record<Sex, number> = { male: 2.5, female: 2.0 };
/** The least food gives of the total water (EFSA 2010: 20–30 %): what an unlogged meal is taken for. */
const FOOD_SHARE = 0.2;
/**
 * Litres a day to drink however much water the food holds: the DGE's «rund 1,5 Liter jeden Tag»
 * for healthy adults (its reference table: 1.41 l of drinks at 25–50 years). A guide value, no
 * body names a minimum. Without it a day rich in fruit and vegetables would advise well under 1 l.
 */
const DRINK_FLOOR_L = 1.5;
/** The 2 h before bed when little is drunk (nocturia: AAFP 2025, ICS; consensus). */
export const BED_TAPER_MIN = 120;
/** Sweat, litres per hour, at 20 °C apparent, by intensity. */
const SWEAT_L_H = {
  low: 0.5,
  moderate: 1.0,
  high: 1.5,
  /** A gym session that names none: 0.69 ± 0.18 l/h, 8 men, the one measure found (1985, PMID 4030189). */
  lifting: 0.7,
} as const;
/** + litres per hour for each °C of apparent temperature above 20, within 0.5–2 l/h. */
const SWEAT_PER_DEGREE = 0.05;
const SWEAT_RANGE = { min: 0.5, max: 2 };
/** + litres a day for each °C of the day's highest apparent temperature above 25. */
const HEAT_PER_DEGREE = 0.05;
const HEAT_FROM = 25;
const REPLACE = { low: 1.25, high: 1.5 };

export type Session = {
  minutes: number;
  intensity: keyof typeof SWEAT_L_H;
  /** Apparent temperature during it, °C; indoors pass the room's (≈ 20). */
  apparentC: number | null;
};

export function sweatL(s: Session): number {
  const rate =
    SWEAT_L_H[s.intensity] + SWEAT_PER_DEGREE * Math.max(0, (s.apparentC ?? 20) - 20);
  return (Math.min(SWEAT_RANGE.max, Math.max(SWEAT_RANGE.min, rate)) * s.minutes) / 60;
}

type Reason =
  | { type: "base"; litres: number }
  | { type: "training"; litres: number; minutes: number; apparentC: number | null }
  | { type: "heat"; litres: number; maxApparentC: number };

/** The day's whole need, litres (drinks and food together), and why. */
type Need = { total: number; reasons: Reason[] };

export function dailyNeed(p: {
  sex: Sex;
  sessions: readonly Session[];
  maxApparentC: number | null;
}): Need {
  const base = EFSA_TOTAL_L[p.sex];
  const reasons: Reason[] = [{ type: "base", litres: base }];
  let total = base;
  for (const s of p.sessions) {
    const l = sweatL(s);
    total += l;
    reasons.push({
      type: "training",
      litres: round2(l),
      minutes: s.minutes,
      apparentC: s.apparentC,
    });
  }
  if (p.maxApparentC !== null && p.maxApparentC > HEAT_FROM) {
    const l = HEAT_PER_DEGREE * (p.maxApparentC - HEAT_FROM);
    total += l;
    reasons.push({ type: "heat", litres: round2(l), maxApparentC: p.maxApparentC });
  }
  return { total: round2(total), reasons };
}

/**
 * The food's water so far, litres: what the logged food holds, or the least food gives by this part
 * of the waking day when that is more (`guessed`: a meal not logged is no meal skipped). `counted`
 * is what of it goes against the need, so that DRINK_FLOOR_L is always left to drink.
 */
export function foodCount(p: { sex: Sex; eatenL: number; awake: number }): {
  litres: number;
  counted: number;
  guessed: boolean;
} {
  const base = EFSA_TOTAL_L[p.sex];
  const least = base * FOOD_SHARE * p.awake;
  const litres = Math.max(p.eatenL, least);
  return {
    litres,
    counted: Math.min(litres, base - DRINK_FLOOR_L),
    guessed: least > p.eatenL,
  };
}

/** What to drink after a session weighed before and after, litres. */
export function afterTraining(
  kgBefore: number,
  kgAfter: number,
): { low: number; high: number } | null {
  const lost = kgBefore - kgAfter;
  if (!(lost > 0)) return null;
  return { low: round2(lost * REPLACE.low), high: round2(lost * REPLACE.high) };
}

type Drink = { minute: number; litres: number };

/** The part of the waking day gone by `now`, 0–1. */
export function awakeBy(p: { wake: number; bed: number; now: number }): number {
  const awake = p.bed - p.wake;
  return awake > 0 ? Math.min(1, Math.max(0, (p.now - p.wake) / awake)) : 0;
}

/** Litres due by `now`: the need spread evenly over the waking hours (the «previsto»
 * of the day's water, his §287–§290). */
export function dueByNow(p: {
  needL: number;
  wake: number;
  bed: number;
  now: number;
}): number {
  return p.needL * awakeBy(p);
}

type WaterIn = {
  drinks: readonly Drink[];
  /** The food's water by now that counts (`foodCount`). */
  foodL: number;
  /** The whole need, drinks and food. */
  needL: number;
  wake: number;
  bed: number;
  now: number;
};
const litres = (ds: readonly Drink[]) => ds.reduce((a, d) => a + d.litres, 0);

/** The water's criterion by drink (MOD-61), keyed by its place in the list, and the food's part. */
export function waterCuts(p: WaterIn) {
  return {
    expected: shareCut("drink", [
      ...p.drinks.map((d, i) => ({
        key: String(i),
        amount: d.minute <= p.now ? d.litres : 0,
      })),
      { key: "food", amount: p.foodL },
    ]),
  };
}

/**
 * The water score's parts, 0–1:
 *   expected       drunk by now and the food's water against the need spread over the waking hours
 *   spread         doses of ≤ 0.5 l, and ≤ 0.3 l in the 2 h before bed
 */
export function waterParts(p: WaterIn): {
  expected: number | null;
  spread: number | null;
} {
  const due = dueByNow(p);
  const sofar = litres(p.drinks.filter((d) => d.minute <= p.now)) + p.foodL;
  const expected = due > 0 ? Math.min(1, sofar / due) : null;
  let spread: number | null = null;
  if (p.drinks.length) {
    const small = p.drinks.filter((d) => d.litres <= 0.5).length / p.drinks.length;
    const late = p.drinks
      .filter((d) => d.minute >= p.bed - BED_TAPER_MIN && d.minute <= p.bed)
      .reduce((a, d) => a + d.litres, 0);
    spread = small * (late <= 0.3 ? 1 : Math.max(0, 1 - (late - 0.3) / 0.5));
  }
  return { expected, spread };
}
