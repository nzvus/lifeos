/**
 * «Valore per euro» (his Q-55 (a)): a food's density nutrients per euro, and the reference every
 * place reads its score against (the Library, Today, a food's page, Progress; §325, §327).
 */
import type { FoodTargets } from "@lifeos/core/day";
import type { MicroTarget } from "@lifeos/core/engines/targets";
import { isOffered, weighed } from "@lifeos/core/food/choices";
import { lineEstimates } from "@lifeos/core/food/kinds";
import { foodParts } from "@lifeos/core/food/score";
import { dailyRefs } from "@/features/food/lines-score";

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
 * One reference for every place a score is read — the Library, Today, a food's page (§325).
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
