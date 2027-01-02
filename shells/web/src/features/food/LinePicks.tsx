"use client";
/**
 * The composer's family picks (ADR-0060, dossiers/objects.md §6): on a
 * food's line, which brand — «media delle marche» (the mean weighted by his
 * use) or one brand; in the search at rest, a food with brands shows
 * once; saved meals show their variants right under their base.
 */
import { F, BareField } from "@lifeos/kit";
import type { FoodChoice, RecipeChoice } from "@lifeos/core/food/choices";
import { mealTotals } from "./composer";

/** The brand choice under a line: the mean, or one of the food's brands. */
export function BrandSelect({
  current,
  choices,
  onPick,
}: {
  current: FoodChoice | undefined;
  choices: readonly FoodChoice[];
  onPick: (key: string) => void;
}) {
  if (!current?.foodId) return null;
  const family = choices.filter((c) => c.foodId === current.foodId);
  const brands = family.filter((c) => c.productId !== null);
  if (brands.length === 0) return null;
  const generic = family.find((c) => c.productId === null);
  return (
    <BareField
      word="Marca"
      label={"Marca di " + current.name}
      value={current.key}
      onValue={onPick}
      options={[
        ...(generic
          ? [
              {
                value: generic.key,
                label:
                  brands.length > 1
                    ? "media delle " + brands.length + " marche"
                    : "qualsiasi",
              },
            ]
          : []),
        ...[...brands]
          .sort((a, b) => b.uses - a.uses)
          .map((b) => ({ value: b.key, label: b.brand ?? "" })),
      ]}
    />
  );
}

/** A food with brands shows once: its mean. */
export function collapseBrands(found: readonly FoodChoice[]): FoodChoice[] {
  const shown = new Set(found.filter((c) => c.productId === null).map((c) => c.foodId));
  return found.filter((c) => c.productId === null || !shown.has(c.foodId));
}

/** A saved meal as a search row says: its foods and kcal (or «stima»). */
export function recipeMeta(r: RecipeChoice, by: ReadonlyMap<string, FoodChoice>): string {
  return r.estimate
    ? "stima · " + F.num(Number(r.estimate["kcal"] ?? 0), "kcal")
    : F.plural(r.parts.length, "cibo", "cibi") +
        " · " +
        F.num(
          mealTotals(
            r.parts.map((p) => ({ key: p.key, quantity: p.quantity })),
            by,
          )["kcal"] ?? 0,
          "kcal",
        );
}
