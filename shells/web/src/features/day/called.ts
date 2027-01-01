/**
 * features/day/called.ts — what an entry is called where it stands alone, in a toast or for a
 * reader: a meal by its own name, not its moment, which others of the day share («Insalata di
 * riso», not «Cena»); anything else by its title. Pure.
 */
import { F } from "@lifeos/kit";
import { MEAL_ROLE_WORDS } from "./words";

const MOMENTS = new Set<string>(Object.values(MEAL_ROLE_WORDS));

export function called(e: { title: string; meta?: string | undefined }): string {
  // the box's title is the moment only when its name is the meta's first part (`boxes.ts`)
  return (MOMENTS.has(e.title) && e.meta?.split(" · ")[0]) || e.title;
}

/** A day's meal as the Library's box (his §205): its dish the title, the moment goes to the band. */
export function asMeal<
  T extends { title: string; meta?: string; value?: string; nameHref?: string },
>(
  e: T,
  kcal?: number,
  named = false,
  /** Its dish's name, where its lit chip says the ricetta (Q-695 (a)). */
  whole?: string,
): T {
  const dish = whole ?? e.meta?.split(" · ")[0];
  const value = kcal !== undefined ? { value: F.num(Math.round(kcal), "kcal") } : {};
  if (!dish) return { ...e, ...value };
  const { meta: _meta, nameHref: _href, ...rest } = e;
  if (named) return { ...rest, title: dish, ...value } as unknown as T;
  // open, its name goes to its meal or its one food, by id (`mealHref`, W-50 (1)); else the
  // name searched in the meals (his §160, §210)
  const nameHref =
    e.nameHref ?? "/cibo/elenco?vista=pasti&cerca=" + encodeURIComponent(dish);
  return { ...rest, title: dish, nameHref, ...value } as T;
}
