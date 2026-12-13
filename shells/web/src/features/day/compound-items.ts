/** features/day/compound-items.ts — the «Composti» rows under the micros (FD-65), moved out of nutrients.ts. */
import type { NutrientsData, State } from "@lifeos/kit";
import { caffeineDayRange, taurineDayRange } from "@lifeos/core/engines/targets";

type MicroItem = NonNullable<NutrientsData["micros"]>["groups"][number]["items"][number];

/**
 * The «Composti» rows of an amount of each (FD-65): the day's, or one intake's (its box's
 * measures, ATT-64; Q-33), each judged against the day's limit.
 */
export function compoundItems(
  sum: { caffeine: number; creatine: number; taurine: number },
  /** What the planned still bring (FD-34). */
  plan: { caffeine: number; creatine: number; taurine: number } = {
    caffeine: 0,
    creatine: 0,
    taurine: 0,
  },
): MicroItem[] {
  const p = (n: number) => (n > 0 ? { planned: n } : {});
  return [
    ...(sum.caffeine + plan.caffeine > 0
      ? [
          {
            name: "Caffeina",
            v: sum.caffeine,
            ...p(plan.caffeine),
            limit: true,
            t: 400,
            unit: "mg",
            zones: caffeineDayRange().zones,
          },
        ]
      : []),
    ...(sum.creatine + plan.creatine > 0
      ? [
          {
            name: "Creatina",
            v: sum.creatine,
            ...p(plan.creatine),
            t: 3,
            unit: "g",
            state: (sum.creatine + plan.creatine >= 3 ? "good" : "warn") as State,
          },
        ]
      : []),
    ...(sum.taurine + plan.taurine > 0
      ? [
          {
            name: "Taurina",
            v: sum.taurine,
            ...p(plan.taurine),
            limit: true,
            t: 3000,
            unit: "mg",
            zones: taurineDayRange().zones,
          },
        ]
      : []),
  ];
}
