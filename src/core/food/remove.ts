/**
 * core/food/remove.ts — the bin on one marca or one confezione of a cibo (Q-463 (M1), PAT-13;
 * his W-163 «Non si possono eliminare singole marche o singole porzioni»). MOD-20's rule: one
 * no riga and no price ever named is deleted; one the days or the prices use is archived — out
 * of every choice, its row and its name kept for them. A marca takes its confezioni with it.
 * Each answer says what was done to which rows, so the toast's «Annulla» puts back exactly
 * those (`putBack`).
 */
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, entryLines, priceObservations } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

export type Removed = { how: "deleted" | "archived"; ids: string[] };

/** The live (not deleted, not archived) rows of one catalog among `ids` or under `parents`. */
const live = (
  db: Db,
  owner: Owner,
  catalog: "product" | "format",
  by: "id" | "parent",
  ids: string[],
) =>
  db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, catalog),
        inArray(by === "id" ? catalogItems.id : catalogItems.parentId, ids),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    );

/** Whether a riga names this marca or one of these confezioni, or a price one of them. */
async function used(db: Db, owner: Owner, productId: string | null, formatIds: string[]) {
  const named = [
    ...(productId ? [eq(entryLines.productId, productId)] : []),
    ...(formatIds.length ? [inArray(entryLines.formatId, formatIds)] : []),
  ];
  const [line] = named.length
    ? await db
        .select({ id: entryLines.id })
        .from(entryLines)
        .where(and(ownedBy(entryLines, owner), or(...named)))
        .limit(1)
    : [];
  if (line) return true;
  if (formatIds.length === 0) return false;
  const [price] = await db
    .select({ id: priceObservations.id })
    .from(priceObservations)
    .where(
      and(
        ownedBy(priceObservations, owner),
        inArray(priceObservations.formatId, formatIds),
      ),
    )
    .limit(1);
  return !!price;
}

async function mark(
  db: Db,
  owner: Owner,
  ids: string[],
  how: Removed["how"],
): Promise<Removed> {
  await db
    .update(catalogItems)
    .set(how === "deleted" ? { deletedAt: new Date() } : { archivedAt: new Date() })
    .where(and(ownedBy(catalogItems, owner), inArray(catalogItems.id, ids)));
  return { how, ids };
}

/** The bin on a marca: it and its confezioni, deleted when nothing names them, else archived. */
export async function removeBrand(
  db: Db,
  owner: Owner,
  productId: string,
): Promise<Removed | "gone"> {
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const [p] = await live(t, owner, "product", "id", [productId]);
    if (!p) return "gone";
    const packs = (await live(t, owner, "format", "parent", [productId])).map(
      (f) => f.id,
    );
    const how = (await used(t, owner, productId, packs)) ? "archived" : "deleted";
    return mark(t, owner, [productId, ...packs], how);
  });
}

/** The bin on a confezione: deleted when no riga and no price names it, else archived. */
export async function removePack(
  db: Db,
  owner: Owner,
  formatId: string,
): Promise<Removed | "gone"> {
  return db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const [f] = await live(t, owner, "format", "id", [formatId]);
    if (!f) return "gone";
    return mark(
      t,
      owner,
      [formatId],
      (await used(t, owner, null, [formatId])) ? "archived" : "deleted",
    );
  });
}

/**
 * The names of marche and confezioni by id, whatever their life: a day's riga keeps the name of
 * one he archived or deleted since (MOD-20 «the days keep it», ADR-0007).
 */
export async function keptNames(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.id, [...ids]),
        inArray(catalogItems.catalog, ["product", "format"]),
      ),
    );
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** «Annulla»: the rows a bin marked are as they were (only marche and confezioni, only his). */
export async function putBack(db: Db, owner: Owner, r: Removed): Promise<void> {
  if (r.ids.length === 0) return;
  await db
    .update(catalogItems)
    .set(r.how === "deleted" ? { deletedAt: null } : { archivedAt: null })
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.id, r.ids),
        inArray(catalogItems.catalog, ["product", "format"]),
      ),
    );
}
