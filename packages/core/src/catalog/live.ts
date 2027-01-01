/**
 * core/catalog/live.ts — the two reads a catalog thing's verb makes before it writes (PAT-24):
 * is this id one of his live items of that catalog, and has he a live item of that name already
 * (any case). One copy for the foods, the meals and the gym's catalog (PRD-53).
 */
import { and, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

/** One of his live items of this catalog, or of one of these, by id, or undefined. */
export async function liveItem<M extends Record<string, SQL>>(
  db: Db,
  owner: Owner,
  id: string,
  catalog: string | readonly string[],
  /** More to ask of it in the same read. */
  more: M = {} as M,
) {
  const [row] = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
      ...more,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        typeof catalog === "string"
          ? eq(catalogItems.catalog, catalog)
          : inArray(catalogItems.catalog, [...catalog]),
        isNull(catalogItems.deletedAt),
      ),
    );
  return row;
}

/**
 * His live item of this catalog with this name, ignoring case, or null. `parentId`: its parent
 * (a product's food, a pack's product), `null` for one with none, left out for any. `except`:
 * any but this one (a name changed on the item itself).
 */
export async function liveTwin(
  db: Db,
  owner: Owner,
  catalog: string,
  name: string,
  parentId?: string | null,
  except?: string,
): Promise<string | null> {
  const under =
    parentId === undefined
      ? undefined
      : parentId === null
        ? isNull(catalogItems.parentId)
        : eq(catalogItems.parentId, parentId);
  const [row] = await twinAsked(db, owner, catalog, name, under, except);
  return row?.id ?? null;
}

/** `liveTwin`'s rows, asked; `under`: which parent. */
export const twinAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  catalog: string,
  name: string,
  under: SQL | undefined,
  except?: string,
) =>
  db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, catalog),
        under,
        isNull(catalogItems.deletedAt),
        except ? ne(catalogItems.id, except) : undefined,
        sql`lower(${catalogItems.name}) = lower(${name})`,
      ),
    )
    .limit(1);
