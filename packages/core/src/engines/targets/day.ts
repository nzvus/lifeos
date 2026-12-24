/**
 * E5 Targets — what a day's targets hold, and its maxima (engines.md E5): sugars 90 g per
 * 2,000 kcal (EU RI), saturated fat < 10 % of kcal (WHO), salt < 5 g (WHO). The targets
 * themselves are made in `core/day/targets.ts` (FD-20…24).
 */
const SUGARS_PER_1000 = 45;
const SATURATED_SHARE = 0.1;
const SALT_MAX = 5;

export type DayTargets = {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fibre: number;
  /** Maxima. */
  sugars: number;
  saturatedFat: number;
  salt: number;
  /** The floor raised the kcal above what the goal asked. */
  floored: boolean;
};

/** The day's maxima from its kcal: sugars (EU RI), saturated fat (WHO), salt (WHO). */
export function dayMaxima(
  kcal: number,
): Pick<DayTargets, "sugars" | "saturatedFat" | "salt"> {
  return {
    sugars: Math.round((kcal / 1000) * SUGARS_PER_1000),
    saturatedFat: Math.round((kcal * SATURATED_SHARE) / 9),
    salt: SALT_MAX,
  };
}
