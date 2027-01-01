/**
 * core/verbs/item-reads.ts — what the verbs of a catalog thing (`index.ts`) ask of it before they write.
 */
import { and, asc, eq, inArray, isNull, notInArray, or } from "drizzle-orm";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  cycleSteps,
} from "../db/schema";
import { mealCatalogs } from "../food/recipes";
import { ownedBy } from "../identity/owner";
import { OF } from "../plans/blocks";
import type { Writer } from "./writer";

/**
 * What still holds one of these, by name (MOD-20): a pasto's or a blocco's line, a live «Ripeti» of it,
 * a ciclo's step. A pasto held by another is no matter: that one lets it go.
 */
export async function holderName(w: Writer, catalog: string, ids: string[]) {
  const held = w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), inArray(catalogParts.partItemId, ids)));
  const repeated = w.db
    .select({ id: catalogValues.itemId })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.field, OF),
        inArray(catalogValues.refItemId, ids),
      ),
    );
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
          and(inArray(catalogItems.id, repeated), isNull(catalogItems.archivedAt)),
          inArray(catalogItems.id, steps),
        ),
      ),
    )
    .orderBy(asc(catalogItems.name))
    .limit(1);
  return holder?.name;
}
