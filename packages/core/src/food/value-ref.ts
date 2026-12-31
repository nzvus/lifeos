/**
 * core/food/value-ref.ts — «Valore per euro» (Q-55 (a)): a food's density nutrients per euro, and
 * the reference every place reads its score against (the Elenco, Oggi, a food's page, Andamento;
 * §325, §327). The reference is of the foods priced now, so a day keeps the one its week was
 * given (`FoodTargets.valueRef`, stored by `energy/ensure.ts` `fillValueRefs`; W-286, ADR-0068):
 * a price or a food changed later moves no voto of a day eaten.
 */
import type { FoodTargets } from "../day/targets";
import type { MicroTarget } from "../engines/targets";
import { isOffered, weighed } from "./choices";
import { lineEstimates } from "./kinds";
import { foodParts, type DailyRefs } from "./score";

/** The day's references the food parts read (E5), from the targets. */
export function dailyRefs(
  targets: FoodTargets,
  microTargets: readonly MicroTarget[] | null,
  valueRef?: number,
): DailyRefs {
  return {
    kcal: targets.kcal,
    // A day without a protein or fibre target: that nutrient is left out of density.
    protein: targets.protein ?? 0,
    fibre: targets.fibre ?? 0,
    micros: Object.fromEntries((microTargets ?? []).map((t) => [t.micro, t.value])),
    ...(valueRef ? { valueRef } : {}),
  };
}

/**
 * A food's density nutrients per euro, raw (his Q-55 (a)): what its 100 kcal bring of the day's
 * needs, per euro they cost — for the reference, the 80th percentile of his priced foods.
 */
export function foodPerEuro(
  per100: Record<string, string>,
  estimates: Record<string, string> | undefined,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
): number | undefined {
  const kcal = Number(per100["kcal"] ?? 0);
  if (!(kcal >= 5) || targets === null) return undefined;
  return foodParts(
    [
      {
        quantity: String(10_000 / kcal),
        values: per100,
        ...(estimates ? { estimates } : {}),
      },
    ],
    null,
    dailyRefs(targets, microTargets),
  )?.detail.perEuro;
}

/**
 * «Valore per euro»'s full value (his Q-55 (a)): the 80th percentile of his priced foods's
 * `foodPerEuro`, each with its estimates (a brand's own over its food's); none under 5 priced.
 * One reference for every place a score is read (§325), but a day's stored one wins:
 * `valueRefOn`.
 */
export function valueRefOf(
  foods: readonly {
    foodId: string | null;
    productId: string | null;
    archived?: true;
    per100: Record<string, string>;
    edible?: string;
  }[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
): number | undefined {
  const xs = foods
    .filter((f) => isOffered(f) && f.per100["cents"] !== undefined)
    .flatMap((f) => {
      // per 100 g as bought: the price's grams, its «parte edibile» applied (FD-09)
      const est = lineEstimates({ itemId: f.foodId, productId: f.productId }, estimates);
      const x = foodPerEuro(weighed(f), est, targets, microTargets);
      return x !== undefined && x > 0 ? [x] : [];
    })
    .sort((a, b) => a - b);
  return xs.length >= 5 ? xs[Math.floor(0.8 * (xs.length - 1))] : undefined;
}

/** The reference a day is judged with: its week's, else the one of the foods priced now. */
export const valueRefOn = (...of: Parameters<typeof valueRefOf>): number | undefined =>
  of[2]?.valueRef ?? valueRefOf(...of);

/** What `valueRefOf` reads of each choice, nothing more: a key of these alone does not move
 *  when a line's grams change a food's uses (DT-63, task 5d). */
export const valueInputs = (
  choices: readonly {
    foodId: string | null;
    productId: string | null;
    archived?: true;
    per100: Record<string, string>;
    edible?: string;
  }[],
) =>
  choices.filter(isOffered).map((c) => ({
    foodId: c.foodId,
    productId: c.productId,
    per100: c.per100,
    ...(c.edible !== undefined ? { edible: c.edible } : {}),
  }));

/** The ids whose estimates `valueRefOf` reads: each choice's food and brand. */
export const choiceIds = (
  choices: readonly { foodId: string | null; productId: string | null }[],
): string[] =>
  choices.flatMap((c) => [c.foodId, c.productId].filter((x): x is string => !!x));
