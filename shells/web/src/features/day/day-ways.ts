/**
 * features/day/day-ways.ts — a dish's ricette in the open box of a voce of it (MOD-21, PAT-103,
 * Q-695 (a)): the kit's own row of chips, as in the Elenco, the one eaten lit, the most used first.
 * What each says is its row of the add, already on the page. Pure.
 */
import { brandTint } from "@lifeos/kit";
import type { AddThing } from "@/features/add/things-view";
import { mealPlan } from "@/features/box/meal";
import { food } from "@/i18n/food";
import type { Details } from "./details";

/** Each dish's ricette, by the id of any of them: the add says its usual one first, by the dish's name. */
export function waysOf(
  things: readonly AddThing[],
): ReadonlyMap<string, readonly AddThing[]> {
  const by = new Map<string, AddThing[]>();
  for (const t of things) if (t.way) by.set(t.way.of, [...(by.get(t.way.of) ?? []), t]);
  return new Map([...by.values()].flatMap((ways) => ways.map((w) => [w.id, ways])));
}

/** What its box draws: the dish's name, the title while it is open, and its chips. */
export type DayWays = NonNullable<ReturnType<typeof dayWays>>;

export function dayWays(
  by: ReturnType<typeof waysOf>,
  details: Details | null | undefined,
  /** Saves the one tapped, whether it was; its chip is lit meanwhile. */
  save: (wayId: string, label: string) => Promise<boolean>,
) {
  const on = details?.way;
  const ways = on ? by.get(on) : undefined;
  if (!on || !ways) return undefined;
  const dish = ways[0]!.name;
  const order = ways.map((w) => w.id).sort();
  const { slots } = mealPlan("meal", { details, stepper: true });
  return {
    dish,
    chips: {
      variantsLabel: food.meal.ways.row(dish),
      picked: on,
      onPicked: async (id: string | undefined) => {
        const to = ways.find((w) => w.id === id);
        return !!to && save(to.id, to.way!.label);
      },
      variants: ways.map((w) => ({
        key: w.id,
        label: w.way!.label,
        tint: brandTint(order.indexOf(w.id)),
        slots,
        values: w.entry.value ? [w.entry.value] : [],
        ...(w.entry.score?.value != null ? { voto: w.entry.score.value } : {}),
        strip: w.entry.strip ?? [],
      })),
    },
  };
}
