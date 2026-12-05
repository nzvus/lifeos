"use client";
/**
 * The one box of a meal (PAT-30, PAT-102; target.md B1–B2): the same on the day, on a saved
 * pasto's page and in the Elenco. Closed: the head and the strip of where its energy comes from.
 * Open (his 21 Nov, §146): only the meal's level — its four macros on one row, each bar always
 * full, showing only the proportions of its parts (its ingredients, or its kinds), each number
 * with its verdict's arrow; then one row of actions (PAT-101), then its other slots.
 */
import type { ComponentProps, ReactNode } from "react";
import type { BoxEntry } from "./Box";
import { KCAL, MICRO, Nutrients } from "./Nutrients";
import { energyStrip, type NutrientsData } from "./nutrient-rows";
import type { Fact } from "./FactRow";
import { PlanBox, type PlanAction, type PlanBand, type PlanSlot } from "./PlanBox";
import type { ThingBoxPlace } from "./ThingBox";

/**
 * A pasto's data for the one anatomy (§200; H2): its misure are its `Nutrients`, its halves
 * «Nutrienti» | «Ingredienti»; the state that links them to the voto lives in `PlanBox`.
 */
export function MealBox({
  entry,
  data,
  slots,
  actions = [],
  bands,
  facts,
  factsLabel,
  ingredients,
  words = { foods: "Ingredienti", kinds: "Nutrienti" },
  sources,
  price,
  save,
  stati,
  onOpened,
  ...place
}: ThingBoxPlace & {
  /** A pasto's keeping row (stato §29): the `PlanBox` stati slot, the same tiles as a riga's. */
  stati?: ComponentProps<typeof PlanBox>["stati"];
  /** Told when it opens and shuts: what it shows only open is read then (W-10). */
  onOpened?: (open: boolean) => void;
  /** Its misure typed in place (PAT-13; a pasto «stima», FD-92): keyed as the cells. */
  save?: (key: string, value: number) => Promise<string | null>;
  /** Its € tile (Q-237 (a)): tapped, the «Ingredienti» half opens, each filled by its share. */
  price?: { v: string; w: string; shares?: number[] };
  entry: BoxEntry;
  /** The meal's nutrients, each ingredient a part (`foods`), each macro with its zones. */
  data: NutrientsData;
  /** Its plan's other level-1 slots (context, porzioni), from the caller. */
  slots: PlanSlot[];
  /** What can be done to it here (PAT-101). */
  actions?: PlanAction[];
  /** Open, above the actions: its own bands as data (its kin, PAT-103; PAT-108). */
  bands?: PlanBand[];
  /** Its stima, origine, contesto as tiles, as every voce's (ATT-144). */
  facts?: Fact[];
  /** The facts' row's name, for a screen reader. */
  factsLabel?: string;
  /** The «Ingredienti» band's content (its foods, edited in place, §169); none: no two halves. */
  ingredients?: ReactNode;
  /** The two halves' words, from the caller (PAT-81). */
  words?: { foods: string; kinds: string };
  /** Each criterion's misure, from the caller's model (`PlanBox` `sources`). */
  sources?: Record<string, string[]>;
}) {
  return (
    <PlanBox
      {...place}
      entry={{ ...entry, strip: energyStrip(data) }}
      slots={slots}
      actions={actions}
      // every place picks its misure, with or without its ingredients (his §199)
      misure={{ nutrients: data, byPart: true, ...(save ? { save } : {}) }}
      {...(sources ? { sources } : {})}
      {...(price ? { price: { ...price, parts: !!ingredients } } : {})}
      {...(bands ? { bands } : {})}
      {...(stati ? { stati } : {})}
      {...(onOpened ? { onOpened } : {})}
      {...(facts && facts.length > 0 ? { facts, factsLabel: factsLabel ?? "" } : {})}
      {...(ingredients
        ? {
            halves: {
              made: words.kinds,
              parts: words.foods,
              // «Nutrienti» opened with nothing picked starts from the kcal (§178)
              first: KCAL,
              panel: (picked: string | null) =>
                picked === MICRO || picked === KCAL ? (
                  <Nutrients key={picked} data={data} chips={false} focus={picked} />
                ) : picked ? (
                  <Nutrients
                    key={picked}
                    data={data}
                    part="main"
                    chips={false}
                    focus={picked}
                  />
                ) : (
                  ingredients
                ),
            },
          }
        : {})}
    />
  );
}
