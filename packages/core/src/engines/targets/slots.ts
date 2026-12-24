/**
 * E5 Targets — the slots of a day (engines.md E5): a meal block's shares × the day's targets (FD-24).
 */
import type { DayTargets } from "./day";

type SlotTargets = { kcal: number; protein: number; carbs: number; fat: number };

/**
 * A slot's targets: kcal and protein by its shares; carbs and fat follow the kcal share.
 * A share left out takes the kcal share (protein spread like the energy).
 */
export function slotTargets(
  day: DayTargets,
  shares: { kcal?: number; protein?: number },
): SlotTargets {
  const k = shares.kcal ?? 0;
  const p = shares.protein ?? k;
  return {
    kcal: Math.round(day.kcal * k),
    protein: Math.round(day.protein * p),
    carbs: Math.round(day.carbs * k),
    fat: Math.round(day.fat * k),
  };
}
