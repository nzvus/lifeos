/**
 * core/catalog/item-values.ts — every value of some catalog items (their field, number and text),
 * owned by the owner. One read for the readers that take all of an item's values (a percorso's,
 * a confezione's). An empty list asks nothing.
 */
import { and, inArray } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

export async function itemValues(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<{ itemId: string; field: string; num: string | null; text: string | null }[]> {
  if (ids.length === 0) return [];
  return db
    .select({
      itemId: catalogValues.itemId,
      field: catalogValues.field,
      num: catalogValues.num,
      text: catalogValues.text,
    })
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, owner), inArray(catalogValues.itemId, [...ids])));
}
