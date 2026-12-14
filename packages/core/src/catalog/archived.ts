/**
 * core/catalog/archived.ts — the archived things of some catalogs, for the Library's «Disusati»
 * (Q-465 (D1), MOD-20; his W-163 (6) «Gli elementi archiviati sono irraggiungibili»): each its
 * id, catalog, name and how many times the days used it. Read apart from the lists' choices,
 * which drop the archived and also feed the add: an archived thing is reached in the Library
 * only, never offered to log. A thing merged into another («Unisci») is left out: it lives on
 * in the one kept, its name an alias there — restored, it would be a twin. One statement
 * (PRD-31: on Neon every read is a trip).
 */
import { and, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, catalogValues, entries, entryLines } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { MERGED_INTO } from "./merge";

export type Archived = { id: string; catalog: string; name: string; uses: number };

export async function readArchived(
  db: Db,
  owner: Owner,
  catalogs: readonly string[],
): Promise<Archived[]> {
  if (catalogs.length === 0) return [];
  const me = owner.id;
  // the outer row, qualified: unqualified, a subquery would read its own table's «id»
  const outer = sql.raw('"catalog_items"."id"');
  const rows = await db
    .select({
      id: catalogItems.id,
      catalog: catalogItems.catalog,
      name: catalogItems.name,
      // its days: the entries naming it, live, and the lines naming it
      uses: sql<number>`(select count(*) from ${entries} where ${entries.userId} = ${me}
        and ${entries.itemId} = ${outer} and ${entries.deletedAt} is null)
        + (select count(*) from ${entryLines} where ${entryLines.userId} = ${me}
        and ${entryLines.itemId} = ${outer})`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, [...catalogs]),
        isNotNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
        sql`not exists (select 1 from ${catalogValues} where ${catalogValues.userId} = ${me}
          and ${catalogValues.itemId} = ${outer} and ${catalogValues.field} = ${MERGED_INTO})`,
      ),
    );
  return rows
    .map((r) => ({ ...r, uses: Number(r.uses) }))
    .sort((a, b) => a.name.localeCompare(b.name, "it"));
}
