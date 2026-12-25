/**
 * features/day/offer.ts — a day's food whose name is a kept meal's (W-56, the user's «yc» of 25 Dec:
 * a name does not bind): its box drawn as that dish with this as one more ricetta, «previsto», till
 * the tick makes it or the cross leaves it on its day. The look of two meals joined (R1).
 */
import { brandTint, F, type PlanAction, type PlanSlot } from "@lifeos/kit";
import type { WayOffer } from "@lifeos/core/food/to-library";
import { food } from "@/i18n/food";
import type { Details } from "./details";
import { useOneTap } from "./one-tap";

/** The dish, its ricette's chips and their kcal by id. */
export type Offered = WayOffer & { kcal: Record<string, string> };

const COMING = "coming";

/** The tick and the cross, alone in the actions row. */
export const offerActs = (o: { yes: () => void; no: () => void }): PlanAction[] => [
  {
    key: "offer",
    label: food.library.offer.yes,
    icon: "done",
    pressed: true,
    onClick: o.yes,
  },
  { key: "leave", label: food.library.offer.no, icon: "close", onClick: o.no },
];

/** The dish's row of chips, this one on; the others are only shown. */
export function offerWays(o: Offered, kcal: number | undefined, slots: PlanSlot[]) {
  const order = o.ways.map((w) => w.id).sort();
  return {
    still: true,
    variantsLabel: food.meal.ways.row(o.name),
    picked: COMING,
    variants: [
      ...o.ways.map((w) => ({
        key: w.id,
        label: w.label,
        tint: brandTint(order.indexOf(w.id)),
        slots: [],
        ...(o.kcal[w.id] ? { values: [o.kcal[w.id]!] } : {}),
      })),
      {
        key: COMING,
        label: o.label,
        planned: true as const,
        tint: brandTint(order.length),
        slots,
        ...(kcal === undefined ? {} : { values: [F.num(Math.round(kcal), "kcal")] }),
      },
    ],
  };
}

/** The typed numbers a food took the place of: a tap puts them back beside the foods (W-56). */
export function useAsideTile(
  id: string,
  aside: Details["aside"],
  save:
    | ((field: string, label: string, value: boolean) => Promise<string | null>)
    | undefined,
  told: (saved: Promise<string | null>) => void,
) {
  const back = useOneTap(async (_: { id: string }) => {
    const saved = save!("stima:back", food.meal.ingredients.back, true);
    told(saved);
    await saved;
  });
  return aside && save
    ? {
        aside: {
          ...aside,
          label: food.meal.ingredients.aside(aside.name),
          onBack: () => void back({ id }),
        },
      }
    : {};
}
