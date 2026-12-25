/**
 * features/box/weight-fact.ts — a rough food's weight as one tile, typed where it is (W-56, PAT-13):
 * on the day and in the Elenco the same. «—» while not known. Pure.
 */
import { F, type Fact } from "@lifeos/kit";
import { food } from "@/i18n/food";

export const weightFact = (
  grams: number | null,
  save?: (n: number) => Promise<string | null>,
): Fact => ({
  key: "weight",
  label: food.brands.facts.weight,
  shown: grams === null ? "—" : F.num(grams, "g"),
  ...(save ? { edit: { value: grams ?? NaN, save, digits: 0 } } : {}),
});
