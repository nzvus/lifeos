"use client";
/**
 * The one box of a meal (PAT-30, PAT-102; target.md B1–B2): the same on the day, on a saved
 * meal's page and in the Library. Closed: the head and the strip of where its energy comes from.
 * Open (his 21 Nov, §146): only the meal's level — its four macros on one row, each bar always
 * full, showing only the proportions of its parts (its ingredients, or its kinds), each number
 * with its verdict's arrow; then one row of actions (PAT-101), then its other slots.
 */
import type { ComponentProps, ReactNode } from "react";
import type { BoxEntry } from "./Box";
import { KCAL, MICRO, Nutrients } from "./Nutrients";
import { energyStrip, type NutrientsData } from "./nutrient-rows";
import type { Fact } from "./FactRow";
import type { FactEdit } from "./SmallFact";
import type { SourceFor } from "./number-source";
import {
  PlanBox,
  type PlanAction,
  type PlanBand,
  type PlanSlot,
  type PlanVariant,
} from "./PlanBox";
import type { ThingBoxPlace } from "./ThingBox";

/**
 * A meal's data for the one anatomy (§200; H2): its measures are its `Nutrients`, its halves
 * «Nutrienti» | «Ingredienti»; the state that links them to the score lives in `PlanBox`.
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
  onOpened,
  variants,
  picked,
  onPicked,
  variantsLabel,
  variantWords,
  onAddVariant,
  asks,
  source,
  ...place
}: ThingBoxPlace & {
  /** Where each of its own numbers comes from (a rough food's, a typed pasto's; MOD-12). */
  source?: SourceFor | undefined;
  openParts?: boolean;
  /** Its ways are only shown (`PlanBox` `still`). */
  still?: boolean;
  /** Its numbers not known are asked for (`PlanMeasures`). */
  asks?: boolean;
  /**
   * Its ways (its ricette), one row of chips under its price, as a food's brands (W-214,
   * Q-646 (a)): each its kcal, score and strip, the one on its price too; a tap on another
   * redraws the box with it (`PlanVariant`).
   */
  variants?: PlanVariant[];
  /** The way on at first. */
  picked?: string;
  /** Told the way on, none for the dish's own: the caller hands the box that way whole. */
  onPicked?: (key: string | undefined) => void;
  /** The row's name; its «+» and its name field's words; what «+» does. */
  variantsLabel?: string;
  variantWords?: NonNullable<ComponentProps<typeof PlanBox>["variantWords"]>;
  onAddVariant?: (name: string) => Promise<string | null>;
  /** Told when it opens and shuts: what it shows only open is read then (W-10). */
  onOpened?: (open: boolean) => void;
  /** Its measures typed in place (PAT-13; a meal «stima», FD-92): keyed as the cells. */
  save?: (key: string, value: number) => Promise<string | null>;
  /** Its € tile (Q-237 (a)): tapped, each ingredient's cost opens under it (Q-469 (S)). */
  price?: {
    v: string;
    w: string;
    shares?: number[];
    costs?: readonly { label: string; shown: string }[];
    /** Typed in place: a stima's (W-56). */
    edit?: FactEdit;
  };
  entry: BoxEntry;
  /** The meal's nutrients, each ingredient a part (`foods`), each macro with its zones. */
  data: NutrientsData;
  /** Its plan's other level-1 slots (context, porzioni), from the caller. */
  slots: PlanSlot[];
  /** What can be done to it here (PAT-101). */
  actions?: PlanAction[];
  /** Open, above the actions: its own bands as data (PAT-108). */
  bands?: PlanBand[];
  /** Its estimate, origine, context as tiles, as every entry's (ATT-144). */
  facts?: Fact[];
  /** The facts' row's name, for a screen reader. */
  factsLabel?: string;
  /** The «Ingredienti» band's content (its foods, edited in place, §169); none: no two halves. */
  ingredients?: ReactNode;
  /** The two halves' words, from the caller (PAT-81). */
  words?: { foods: string; kinds: string };
  /** Each criterion's measures, from the caller's model (`PlanBox` `sources`). */
  sources?: Record<string, string[]>;
}) {
  // the kinds and micros in depth are typed there too, as a food's (his §224)
  const edit = { ...(save ? { edit: { save } } : {}), ...(source ? { source } : {}) };
  return (
    <PlanBox
      {...place}
      entry={{ ...entry, strip: energyStrip(data) }}
      slots={slots}
      actions={actions}
      // every place picks its measures, with or without its ingredients (his §199)
      misure={{
        nutrients: data,
        byPart: true,
        ...(save ? { save } : {}),
        ...(asks ? { asks } : {}),
        whole: true,
      }}
      {...(sources ? { sources } : {})}
      {...(price ? { price } : {})}
      variantKind="meals"
      {...(variants ? { variants } : {})}
      {...(picked ? { picked } : {})}
      {...(onPicked ? { onPicked } : {})}
      {...(variantsLabel ? { variantsLabel } : {})}
      {...(variantWords ? { variantWords } : {})}
      {...(onAddVariant ? { onAddVariant } : {})}
      {...(bands ? { bands } : {})}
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
                  <Nutrients
                    key={picked}
                    data={data}
                    chips={false}
                    whole
                    focus={picked}
                    {...edit}
                  />
                ) : picked ? (
                  <Nutrients
                    key={picked}
                    data={data}
                    part="main"
                    chips={false}
                    whole
                    focus={picked}
                    {...edit}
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
