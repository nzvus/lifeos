/**
 * core/catalog/brand-of.ts — «È una marca di…» (ADR-0060, dossiers/objects.md
 * §6, his 17 near-duplicates): a food that is really a brand of another
 * («Passata di pomodoro (Mutti)» of «Passata di pomodoro») becomes a product
 * of it, keeping its own label values, and everything that pointed at it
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
import { SNAPSHOT_FIELDS } from "../food/choices";
import { time } from "../entries/inputs";
import { call, defineVerb } from "../verbs/door";
import { mergeIn } from "./merge";

/** The brand a food's name says («Passata di pomodoro (Mutti)» → «Mutti»), else null. */
export function brandInName(name: string): string | null {
  const m = /\(([^)]+)\)\s*$/.exec(name.trim());
  return m ? m[1]!.trim() : null;
}

const brandName = (brand: string) =>
  brand.trim().replace(/\s+/g, " ").slice(0, 80) || "marca non indicata";

/**
 * Makes `goneId` a brand of `keepId` (both live foods of the owner): its
 * products move under the kept food with the label values they lacked; with
 * none, a product named `brand` takes its values. Its lines without a
 * product, and the meals' lines with none offered, point at that product (one still offered
 * first); then «Unisci». False when either is not a
 * live food or they are the same.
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
    const owner = w.owner;
    const foods = await w.db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          inArray(catalogItems.id, [goneId, keepId]),
          eq(catalogItems.catalog, "food"),
          isNull(catalogItems.deletedAt),
        ),
      );
    if (foods.length !== 2) return false;
    const own = await w.db
      .select({
        field: catalogValues.field,
        num: catalogValues.num,
        source: catalogValues.source,
        confidence: catalogValues.confidence,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, goneId),
          inArray(catalogValues.field, [...SNAPSHOT_FIELDS]),
        ),
      );
    const products = await w.db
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
    let main: string;
    if (products.length === 0) {
      const [row] = await w.add(catalogItems, [
        { catalog: "product", name: brandName(brand), parentId: goneId },
      ]);
      main = row!.id;
      products.push({ id: main, archivedAt: null });
    } else main = (products.find((p) => !p.archivedAt) ?? products[0]!).id;
    // Each product keeps the label it had through its food: the values it lacked.
    for (const p of products) {
      const has = await w.db
        .select({ field: catalogValues.field })
        .from(catalogValues)
        .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, p.id)));
      const missing = own.filter(
        (v) => v.num !== null && !has.some((h) => h.field === v.field),
      );
      await w.add(
        catalogValues,
        missing.map((v) => ({ itemId: p.id, ...v })),
      );
    }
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
    // an archived one: the brand stays made, «Unisci» refused (as when they were two transactions)
    return (await mergeIn(w, keepId, goneId, at)) !== null;
  },
});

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
