/**
 * features/day/called.ts — what an entry is called where it stands alone, in a toast or for a
 * reader: a meal by its own name, not its moment, which others of the day share («Insalata di
 * riso», not «Cena»); anything else by its title. Pure.
 */
import { MEAL_ROLE_WORDS } from "./words";

const MOMENTS = new Set<string>(Object.values(MEAL_ROLE_WORDS));

export function called(e: { title: string; meta?: string | undefined }): string {
  // the box's title is the moment only when its name is the meta's first part (`boxes.ts`)
  return (MOMENTS.has(e.title) && e.meta?.split(" · ")[0]) || e.title;
}
