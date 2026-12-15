/**
 * core/food/remove.ts — the bin on one brand or one confezione of a food (Q-463 (M1), PAT-13;
 * his W-163 «Non si possono eliminare singole marche o singole porzioni»). MOD-20's rule: one
 * no line and no price ever named is deleted; one the days or the prices use is archived — out
 * of every choice, its row and its name kept for them. A brand takes its packs with it.
 * Each answer says what was done to which rows, so the toast's «Annulla» puts back exactly
 * those (`putBack`). Each a verb through the door (PAT-24); the time it stamps is in its input.
 */
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/db";
import { catalogItems, entryLines, priceObservations } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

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

/** Whether a line names this brand or one of these packs, or a price one of them. */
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
  w: Writer,
  ids: string[],
  how: Removed["how"],
  at: Date,
): Promise<Removed> {
  await w.change(
    catalogItems,
    inArray(catalogItems.id, ids),
    how === "deleted" ? { deletedAt: at } : { archivedAt: at },
  );
  return { how, ids };
}

/** The bin on a brand: it and its packs, deleted when nothing names them, else archived. */
export const removeBrandVerb = defineVerb({
  name: "removeBrand",
  input: z.object({ productId: z.string(), at: time }),
  write: async (w, { productId, at }): Promise<Removed | "gone"> => {
    const [p] = await live(w.db, w.owner, "product", "id", [productId]);
    if (!p) return "gone";
    const packs = (await live(w.db, w.owner, "format", "parent", [productId])).map(
      (f) => f.id,
    );
    const how = (await used(w.db, w.owner, productId, packs)) ? "archived" : "deleted";
    return mark(w, [productId, ...packs], how, at);
  },
});

export function removeBrand(
  db: Db,
  owner: Owner,
  productId: string,
): Promise<Removed | "gone"> {
  return call(db, owner, removeBrandVerb, { productId, at: new Date() });
}

/** The bin on a confezione: deleted when no line and no price names it, else archived. */
export const removePackVerb = defineVerb({
  name: "removePack",
  input: z.object({ formatId: z.string(), at: time }),
  write: async (w, { formatId, at }): Promise<Removed | "gone"> => {
    const [f] = await live(w.db, w.owner, "format", "id", [formatId]);
    if (!f) return "gone";
    const how = (await used(w.db, w.owner, null, [formatId])) ? "archived" : "deleted";
    return mark(w, [formatId], how, at);
  },
});

export function removePack(
  db: Db,
  owner: Owner,
  formatId: string,
): Promise<Removed | "gone"> {
  return call(db, owner, removePackVerb, { formatId, at: new Date() });
}

/**
 * The names of brands and packs by id, whatever their life: a day's line keeps the name of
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

/** «Annulla»: the rows a bin marked are as they were (only brands and packs, only his). */
export const putBackVerb = defineVerb({
  name: "putBack",
  input: z.object({
    how: z.enum(["deleted", "archived"]),
    ids: z.array(z.string()),
  }),
  write: async (w, r): Promise<void> => {
    if (r.ids.length === 0) return;
    await w.change(
      catalogItems,
      and(
        inArray(catalogItems.id, r.ids),
        inArray(catalogItems.catalog, ["product", "format"]),
      )!,
      r.how === "deleted" ? { deletedAt: null } : { archivedAt: null },
    );
  },
});

export async function putBack(db: Db, owner: Owner, r: Removed): Promise<void> {
  if (r.ids.length === 0) return;
  await call(db, owner, putBackVerb, r);
}
