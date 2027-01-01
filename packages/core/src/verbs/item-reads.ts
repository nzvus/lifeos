/**
 * core/verbs/item-reads.ts — what the verbs of a catalog thing (`index.ts`) ask of it before they write.
 */
import { and, asc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { catalogItems, catalogParts, cycleStepItems, cycleSteps } from "../db/schema";
import { mealCatalogs } from "../food/recipes";
import { ownedBy } from "../identity/owner";
import { repeatsNaming } from "../plans/blocks";
import type { Writer } from "./writer";

/** Its id and those of its own parts still there (a food's brands and their packs, a dish's ricette). */
const withOwn = (w: Writer, id: string) => sql`(
  with recursive own(id) as (
    select ${id}::uuid union
    select k.id from ${catalogItems} k join own on k.parent_id = own.id
      where k.user_id = ${w.owner.id} and k.deleted_at is null)
  select id from own)`;

/**
 * What still holds this thing, or a part of its own, by name (MOD-20): a pasto's or a blocco's line, a
 * live repeat that names it, a ciclo's step. A pasto held by another is no matter: that one lets it go.
 */
export async function holderName(
  w: Writer,
  { id, catalog }: { id: string; catalog: string },
) {
  const ids = withOwn(w, id);
  const held = w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), inArray(catalogParts.partItemId, ids)));
  const steps = w.db
    .select({ id: cycleSteps.cycleId })
    .from(cycleSteps)
    .innerJoin(cycleStepItems, eq(cycleStepItems.stepId, cycleSteps.id))
    .where(and(ownedBy(cycleSteps, w.owner), inArray(cycleStepItems.itemId, ids)));
  const meals = mealCatalogs();
  const [holder] = await w.db
    .select({ name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        isNull(catalogItems.deletedAt),
        or(
          and(
            inArray(catalogItems.id, held),
            meals.includes(catalog) ? notInArray(catalogItems.catalog, meals) : undefined,
          ),
          inArray(catalogItems.id, repeatsNaming(w.owner, ids)),
          inArray(catalogItems.id, steps),
        ),
      ),
    )
    .orderBy(asc(catalogItems.name))
    .limit(1);
  return holder?.name;
}
