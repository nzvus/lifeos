/**
 * core/catalog/brand-of.ts — «È una marca di…» (ADR-0060, dossiers/objects.md
 * §6, his 17 near-duplicates): a food that is really a brand of another
 * («Passata di pomodoro (Mutti)» of «Passata di pomodoro») becomes a product
 * of it, keeping its own values, and everything that pointed at it
 * moves there through «Unisci» — its logged lines keep their brand, the
 * saved meals keep it as their preferred product. Past snapshots never
 * change (ADR-0007): each day's totals stay the same (PROD-21). One verb through the door
 * (PAT-24): the brand made and «Unisci» in one transaction.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues, entryLines } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { ALIASES, MERGED_INTO, mergeIn, moveBought } from "./merge";

/** The brand a food's name says («Passata di pomodoro (Mutti)» → «Mutti»), else null. */
export function brandInName(name: string): string | null {
  const m = /\(([^)]+)\)\s*$/.exec(name.trim());
  return m ? m[1]!.trim() : null;
}

const brandName = (brand: string) =>
  brand.trim().replace(/\s+/g, " ").slice(0, 80) || "marca non indicata";

/** A food's own words and marks: what a brand made of it does not take. */
const FOOD_ONLY = new Set([ALIASES, MERGED_INTO]);

/**
 * Makes `goneId` a brand of `keepId` (both live foods of the owner): its
 * products move under the kept food with the values they lacked, each with its source (MOD-12);
 * with none, a product named `brand` takes them all, its water, its dose and its price too. Its
 * lines without a product, and the meals' lines with none offered, point at that product (one
 * still offered first); then «Unisci», in whose keep of the past days all this is (`mergeIn`).
 * False, nothing written, when either is not a live food or they are the same.
 */
export const makeBrandOfVerb = defineVerb({
  name: "makeBrandOf",
  input: z.object({
    goneId: z.string(),
    keepId: z.string(),
    brand: z.string(),
    at: time,
  }),
  write: async (w, { goneId, keepId, brand, at }): Promise<boolean> => {
    if (goneId === keepId) return false;
    const first = () => toBrand(w, goneId, brand);
    return (await mergeIn(w, keepId, goneId, at, { of: "food", first })) !== null;
  },
});

/** The food as a brand still under itself, its lines and the meals' on it. */
async function toBrand(w: Writer, goneId: string, brand: string): Promise<void> {
  const owner = w.owner;
  const products: { id: string; archivedAt: Date | null }[] = await w.db
    .select({ id: catalogItems.id, archivedAt: catalogItems.archivedAt })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "product"),
        eq(catalogItems.parentId, goneId),
        isNull(catalogItems.deletedAt),
      ),
    );
  if (products.length === 0) {
    const [row] = await w.add(catalogItems, [
      { catalog: "product", name: brandName(brand), parentId: goneId },
    ]);
    products.push({ id: row!.id, archivedAt: null });
  }
  const main = (products.find((p) => !p.archivedAt) ?? products[0]!).id;
  // Each product keeps what it had through its food: the values it lacked.
  const values = await w.db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        inArray(catalogValues.itemId, [goneId, ...products.map((p) => p.id)]),
      ),
    );
  const own = values.filter((v) => v.itemId === goneId && !FOOD_ONLY.has(v.field));
  const has = new Set(values.map((v) => v.itemId + v.field));
  await w.add(
    catalogValues,
    products.flatMap((p) =>
      own.flatMap(({ userId: _u, ...v }) =>
        has.has(p.id + v.field) ? [] : [{ ...v, itemId: p.id }],
      ),
    ),
  );
  await moveBought(w, main, goneId);
  await w.change(
    entryLines,
    and(eq(entryLines.itemId, goneId), isNull(entryLines.productId))!,
    { productId: main },
  );
  const offered = products.filter((p) => !p.archivedAt);
  await w.change(
    catalogParts,
    and(
      eq(catalogParts.partItemId, goneId),
      // no brand, or one no longer offered: shown as the plain food (W-252, `offered.ts`)
      sql`coalesce(${catalogParts.defaults}->>'preferredProduct', '') not in (${sql.join(
        (offered.length > 0 ? offered : products).map((p) => sql`${p.id}`),
        sql`, `,
      )})`,
    )!,
    {
      defaults: sql`(${catalogParts.defaults} - 'preferredFormat') || ${JSON.stringify({ preferredProduct: main })}::jsonb`,
    } as never,
  );
}

export function makeBrandOf(
  db: Db,
  owner: Owner,
  goneId: string,
  keepId: string,
  brand: string,
): Promise<boolean> {
  if (goneId === keepId) return Promise.resolve(false);
  return call(db, owner, makeBrandOfVerb, { goneId, keepId, brand, at: new Date() });
}
