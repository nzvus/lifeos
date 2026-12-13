/**
 * «Valore per euro» (his Q-55 (a)): a cibo's density nutrients per euro, and the reference every
 * place reads its voto against (the Elenco, Oggi, a cibo's page, Andamento; §325, §327).
 */
import type { FoodTargets } from "@/core/day";
import type { MicroTarget } from "@/core/engines/targets";
import { weighed } from "@/core/food/choices";
import { lineEstimates } from "@/core/food/kinds";
import { foodParts } from "@/core/food/score";
import { dailyRefs } from "@/features/food/lines-score";

/**
 * A cibo's density nutrients per euro, raw (his Q-55 (a)): what its 100 kcal bring of the day's
 * needs, per euro they cost — for the reference, the 80th percentile of his priced cibi.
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
 * «Valore per euro»'s full value (his Q-55 (a)): the 80th percentile of his priced cibi's
 * `foodPerEuro`, each with its estimates (a marca's own over its cibo's); none under 5 priced.
 * One reference for every place a voto is read — the Elenco, Oggi, a cibo's page (§325).
 */
export function valueRefOf(
  foods: readonly {
    foodId: string | null;
    productId: string | null;
    per100: Record<string, string>;
    edible?: string;
  }[],
  estimates: ReadonlyMap<string, Record<string, string>>,
  targets: FoodTargets | null,
  microTargets: readonly MicroTarget[] | null,
): number | undefined {
  const xs = foods
    .filter((f) => f.per100["cents"] !== undefined)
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
 *  when a riga's grams change a cibo's uses (DT-63, task 5d). */
export const valueInputs = (
  choices: readonly {
    foodId: string | null;
    productId: string | null;
    per100: Record<string, string>;
    edible?: string;
  }[],
) =>
  choices.map((c) => ({
    foodId: c.foodId,
    productId: c.productId,
    per100: c.per100,
    ...(c.edible !== undefined ? { edible: c.edible } : {}),
  }));

/** The ids whose estimates `valueRefOf` reads: each choice's cibo and marca. */
export const choiceIds = (
  choices: readonly { foodId: string | null; productId: string | null }[],
): string[] =>
  choices.flatMap((c) => [c.foodId, c.productId].filter((x): x is string => !!x));
