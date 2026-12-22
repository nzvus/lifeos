"use client";
/**
 * A dish's ricette in its Library box (MOD-21, W-159, Q-565 (b); the look Q-646 (a)): the chips of
 * the kit's `MealBox`, as a food's brands. Shut, the dish is the mean of its ricette (Q-567 (a));
 * open, the most used is on and the whole box is that ricetta's, as if it were a pasto of its own:
 * its numbers, score, price and ingredients. A tap on another redraws it; on the one on, the mean,
 * which has no ingredients of its own.
 */
import { useState, type ComponentProps, type ReactNode } from "react";
import { brandTint, energyL1, energyStrip, F, type MealBox } from "@lifeos/kit";
import { mealPlan } from "@/features/box/meal";
import { food } from "@/i18n/food";
import { wayTitle } from "@lifeos/core/food/ways";
import { mealPrice } from "./MealIngredients";
import type { LibraryRow, MealWay } from "./library";

/** What the dish's box adds to the way's: its row of chips, the mean's price, who opened it. */
export type WayRow = Pick<
  ComponentProps<typeof MealBox>,
  "variants" | "picked" | "onPicked" | "variantsLabel" | "price"
> & { onOpenChange?: (open: boolean) => void };

/** A ricetta's chip: what the box says of it when it is on (`energyL1`, its voto, its price). */
export function wayFace(w: MealWay) {
  const kcal = energyL1(w.meal.data)?.short;
  const strip = energyStrip(w.meal.data);
  const price = w.meal.ingredients && mealPrice(w.meal.ingredients);
  return {
    ...(kcal ? { values: [kcal] } : {}),
    ...(price ? { more: [price.v] } : {}),
    ...(w.score?.value != null ? { voto: w.score.value } : {}),
    ...(strip.length ? { strip } : {}),
  };
}

/** The dish's row as this ricetta of it: everything its own but the title. */
export function asWay(r: LibraryRow, w: MealWay): LibraryRow {
  const { score: _score, unscored: _unscored, ...dish } = r;
  return {
    ...dish,
    values: w.values,
    ...(w.score ? { score: w.score } : {}),
    ...(w.unscored ? { unscored: w.unscored } : {}),
    meal: w.meal,
  };
}

/** The meal a line holds, as its shut row: a pasto's own, or the ricetta it names (MOD-23). */
export function heldAs(meals: readonly LibraryRow[], id: string): LibraryRow | undefined {
  for (const r of meals) {
    if (!r.meal) continue;
    const w = r.meal.ways?.find((k) => k.meal.id === id);
    if (w) return { ...asWay(r, w), name: wayTitle(r, w) };
    if (r.meal.id === id) return r;
  }
  return undefined;
}

export function MealWays({
  r,
  ways,
  first,
  children,
}: {
  r: LibraryRow;
  /** The most used first: the one on. */
  ways: readonly MealWay[];
  /** The one he came for, on at first. */
  first?: string;
  children: (
    r: LibraryRow,
    row: WayRow,
    /** What «Registra» logs with no ricetta on: the usual one. */
    log: { id: string; name: string },
  ) => ReactNode;
}) {
  const [picked] = useState(
    () => (ways.find((w) => w.meal.id === first) ?? ways[0]!).meal.id,
  );
  const [key, setKey] = useState<string | undefined>(picked);
  const [open, setOpen] = useState(false);
  const on = open ? ways.find((w) => w.meal.id === key) : undefined;
  const logged = on ?? ways[0]!;
  const order = ways.map((w) => w.meal.id).sort();
  return children(
    on ? asWay(r, on) : r,
    {
      variants: ways.map((w) => ({
        key: w.meal.id,
        label: w.name,
        tint: brandTint(order.indexOf(w.meal.id)),
        slots: mealPlan("recipe", { details: w.meal.details }).slots,
        ...wayFace(w),
      })),
      picked,
      onPicked: setKey,
      variantsLabel: food.meal.ways.row(r.name),
      onOpenChange: setOpen,
      ...(!on && r.meal?.cents
        ? { price: { v: "≈ " + F.num(Math.round(r.meal.cents) / 100, "€"), w: "" } }
        : {}),
    },
    { id: logged.meal.id, name: logged.name },
  );
}
