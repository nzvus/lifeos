"use client";
/**
 * A dish's ricette in its Library box (MOD-21, W-159, Q-565 (b); the look Q-646 (a)): the chips of
 * the kit's `MealBox`, as a food's brands. Shut, the dish is the mean of its ricette (Q-567 (a));
 * open, the most used is on and the whole box is that ricetta's, as if it were a pasto of its own:
 * its numbers, score, price and ingredients. A tap on another redraws it; on the one on, the mean,
 * which has no ingredients of its own.
 */
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  brandTint,
  energyL1,
  energyStrip,
  F,
  type ChoiceOption,
  type MealBox,
} from "@lifeos/kit";
import { mealPlan } from "@/features/box/meal";
import { food } from "@/i18n/food";
import { wayLabels, wayTitle } from "@lifeos/core/food/ways";
import { inLibrary } from "@lifeos/core/kinds/catalog";
import { mealPrice } from "./MealIngredients";
import type { LibraryRow, MealWay } from "./library";

const words = food.meal.ways;

/** What the dish's box adds to the way's: its row of chips, the mean's price, who opened it. */
export type WayRow = Pick<
  ComponentProps<typeof MealBox>,
  | "variants"
  | "picked"
  | "onPicked"
  | "variantsLabel"
  | "variantWords"
  | "onAddVariant"
  | "openParts"
  | "price"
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

/** A dish's ricette, each what its chip says beside the title, which says the dish. */
function wayTiles(r: LibraryRow) {
  const ways = r.meal?.ways ?? [];
  const labels = wayLabels(
    r.name,
    ways.map((w) => ({
      id: w.meal.id,
      name: w.name,
      foods: [
        ...(w.meal.ingredients?.held.flatMap((h) => h.foods) ?? []),
        ...(w.meal.ingredients?.own ?? []),
      ].map((f) => ({
        id: f.key.split(":")[0]!,
        name: f.name,
        quantity: f.quantity,
        unit: f.unit,
      })),
    })),
  );
  const order = ways.map((w) => w.meal.id).sort();
  return ways.map((w) => ({
    w,
    label: labels.get(w.meal.id) ?? w.name,
    tint: brandTint(order.indexOf(w.meal.id)),
  }));
}

/**
 * The pasto a line holds as one of its dish's ricette (Q-695 (a)): the dish, its row's two titles,
 * and its ricette as the line's choices. None for a pasto made one way.
 */
export function heldWays(meals: readonly LibraryRow[], id: string) {
  const r = meals.find((x) => x.meal?.ways?.some((w) => w.meal.id === id));
  if (!r || r.meal!.ways!.length < 2) return undefined;
  const tiles = wayTiles(r);
  const on = tiles.find(({ w }) => w.meal.id === id)!;
  return {
    dish: r.meal!.id,
    name: r.name,
    /** Shut, no chip says which one it is: its short name after the dish's. */
    title: wayTitle(r, { name: on.w.name === r.name ? r.name : on.label }),
    href: inLibrary("pasti", id),
    options: tiles.map(({ w, label, tint }): ChoiceOption => {
      const { more = [], ...face } = wayFace(w);
      return {
        ...{ value: w.meal.id, label, tint, face: { ...face, more } },
        reads: { name: label, facts: more, icon: { kind: "meal", fam: "food" } },
      };
    }),
  };
}
export type HeldWays = NonNullable<ReturnType<typeof heldWays>>;

/** What he does to a dish's ricette from their chips, as to a food's brands (his §197, Q-463 (M1)). */
export type WayVerbs = {
  /** «+»: one named, copied from another; its id, or why not. */
  add: (
    dishId: string,
    name: string,
    fromId: string,
  ) => Promise<{ made: string } | { refused: string }>;
  /** Held: its name; `first`, the dish's own way (`wayId` the dish's). */
  rename: (wayId: string, name: string, first: boolean) => Promise<string | null>;
  bin: (wayId: string, name: string) => void;
};

export function MealWays({
  r,
  first,
  verbs,
  joining,
  children,
}: {
  /** The ricetta coming in, drawn and not joined yet (R1): on, its foods shown; nothing is edited. */
  joining?: string;
  r: LibraryRow;
  verbs?: WayVerbs;
  /** The one he came for, on at first. */
  first?: string;
  children: (
    r: LibraryRow,
    row: WayRow,
    /** What «Registra» logs with no ricetta on: the usual one. */
    log: { id: string; name: string },
  ) => ReactNode;
}) {
  // the most used first; none: a dish made one way, its box as it is, with «+» alone
  const ways = r.meal?.ways ?? [];
  const has = (id: string | undefined) => ways.some((w) => w.meal.id === id);
  const [picked, setPicked] = useState(() => (has(first) ? first : ways[0]?.meal.id));
  const [key, setKey] = useState<string | undefined>(picked);
  // the one just made, on as soon as the page brings it
  const [made, setMade] = useState<string>();
  if (made && has(made)) {
    setMade(undefined);
    setPicked(made);
    setKey(made);
  }
  const [open, setOpen] = useState(false);
  // the one coming in, on while it is drawn; left, the one that was
  const [came, setCame] = useState(joining);
  if (joining !== came) {
    setCame(joining);
    // left, or joined: the one looked at stays on, else the most used
    const to = joining ?? (has(key) ? key : ways[0]?.meal.id);
    setPicked(to);
    setKey(to);
  }
  const on = open ? ways.find((w) => w.meal.id === key) : undefined;
  const logged = on ?? ways[0];
  const dish = r.meal!.id;
  const make = async (name: string) => {
    const a = await verbs!.add(dish, name, ways[0]?.meal.id ?? dish);
    if ("refused" in a) return a.refused;
    setMade(a.made);
    return null;
  };
  return children(
    on ? asWay(r, on) : r,
    {
      ...(ways.length
        ? {
            variants: wayTiles(r).map(({ w, label, tint }) => ({
              key: w.meal.id,
              label,
              ...(w.planned ? { planned: true as const } : {}),
              tint,
              slots: mealPlan("recipe", { details: w.meal.details }).slots,
              ...wayFace(w),
              // while it is drawn, how often each was eaten: nothing of it is lost
              ...(joining && w.uses !== undefined
                ? { values: [F.num(w.uses, "volte")], more: wayFace(w).values ?? [] }
                : {}),
              ...(verbs && !joining
                ? {
                    onRename: (name: string) =>
                      verbs.rename(w.meal.id, name, w.meal.id === dish),
                    // the first way is the dish's own row: it goes with the dish
                    ...(w.meal.id === dish
                      ? {}
                      : { onRemove: () => verbs.bin(w.meal.id, w.name) }),
                  }
                : {}),
            })),
            ...(picked ? { picked } : {}),
          }
        : {}),
      ...(verbs && !joining
        ? {
            onAddVariant: make,
            // one ricetta alone is the dish: nothing else to show with none picked
            variantWords: {
              ...words,
              all: (r.meal?.ways?.length ?? 0) > 1 ? words.all : "",
            },
          }
        : {}),
      ...(joining ? { openParts: true } : {}),
      onPicked: setKey,
      variantsLabel: words.row(r.name),
      onOpenChange: setOpen,
      ...(!on && r.meal?.cents
        ? { price: { v: "≈ " + F.num(Math.round(r.meal.cents) / 100, "€"), w: "" } }
        : {}),
    },
    logged ? { id: logged.meal.id, name: logged.name } : { id: dish, name: r.name },
  );
}
