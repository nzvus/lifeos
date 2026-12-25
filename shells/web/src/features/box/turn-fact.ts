/**
 * features/box/turn-fact.ts — «Tipo» as one tile (W-56, FD-92): a typed pasto or the ingrediente it
 * became, changed where it is (PAT-13); only read while its weight is not known. Pure.
 */
import type { Fact } from "@lifeos/kit";
import type { TurnTo } from "@lifeos/core/food/turn";
import { food } from "@/i18n/food";

const W = food.brands.facts;

export const turnFact = (
  at: TurnTo,
  save?: (to: TurnTo) => Promise<string | null>,
): Fact => ({
  key: "turn",
  label: W.turn,
  shown: W.turns[at],
  ...(save
    ? {
        choose: {
          value: at,
          options: Object.entries(W.turns).map(([value, label]) => ({ value, label })),
          save: (to: string) => (to === at ? Promise.resolve(null) : save(to as TurnTo)),
        },
      }
    : {}),
});
