/**
 * features/library/food-facts.ts — a food's or a brand's other values as the tiles of its box's row
 * (PAT-13): its NOVA class, the share eaten, its price, its packs, what it is. Pure.
 */
import { F, type Fact } from "@lifeos/kit";
import { food } from "@/i18n/food";
import type { Product } from "./library";
import { novaFact } from "./nature-facts";

const W = food.brands;
/** One value saved by its field: a refusal, or null. */
export type Save = (key: string, value: number) => Promise<string | null>;

type Packs = NonNullable<Product["packs"]>;
/** Its tiles (his §217–§218): all shown, each label value changed in place. */
export function facts(
  v: Record<string, number>,
  perKg: number | null,
  save: Save | undefined,
  packs?: Packs,
  /** What it is, after its numbers (`natureFacts`). */
  nature: readonly Fact[] = [],
): Fact[] {
  // sugars, saturi and sale sit with the macros now (W-40 zone 4)
  return [
    novaFact(v["nova"], save && ((n) => save("nova", n))),
    {
      // the share eaten of what he weighs (FD-09): «—» is all of it
      key: "edible",
      label: W.facts.edible,
      shown: v["edible"] !== undefined ? F.num(v["edible"], "%") : "—",
      ...(save
        ? { edit: { value: v["edible"] ?? 0, save: (n: number) => save("edible", n) } }
        : {}),
    },
    {
      key: "price",
      label: W.facts.price,
      shown: perKg !== null ? F.num(perKg, "€") : "—",
      // his §221: a plain field, €/kg typed, kept as cents per 100 — while no pack has a price;
      // then it comes from them (his Q-52 (a)) and is not typed here
      ...(save && !(packs ?? []).some((p) => p.cents)
        ? { edit: { value: perKg ?? 0, save: (n: number) => save("cents", n * 10) } }
        : {}),
    },
    // the food itself: all its brands' packs, shown (a brand's are the row under it, W-40 zone 1)
    ...(packs?.length
      ? [
          {
            key: "packs",
            label: W.facts.packs,
            shown: packs.map((p) => p.name).join(" · "),
          },
        ]
      : []),
    ...nature,
  ];
}
