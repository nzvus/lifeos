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
import { sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogParts } from "../db/schema";
import type { Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { levelOf } from "../kinds/traits";
import { call, defineVerb } from "../verbs/door";
import { ALIASES, MERGED_INTO, mergeIn, type Brand, type Joining } from "./merge";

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
    const name = brandName(brand);
    const as = { name, of: (its: Joining) => toBrand(its, goneId, name) };
    return (await mergeIn(w, keepId, goneId, at, { of: "food", brand: as })) !== null;
  },
});

/** The food as a brand, from what the join read: which one takes its lines, and what each lacked. */
function toBrand({ items, values }: Joining, goneId: string, name: string): Brand {
  const products = items.filter(
    (i) => levelOf(i.catalog) === 1 && i.parentId === goneId && !i.deleted,
  );
  const made = products.length === 0 ? { id: crypto.randomUUID(), name } : null;
  const ids = made ? [made.id] : products.map((p) => p.id);
  const live = products.filter((p) => !p.archived).map((p) => p.id);
  const main = live[0] ?? ids[0]!;
  // Each product keeps what it had through its food: the values it lacked.
  const own = values.filter((v) => v.itemId === goneId && !FOOD_ONLY.has(v.field));
  const has = new Set(values.map((v) => v.itemId + v.field));
  const offered = live.length > 0 ? live : ids;
  return {
    ...{ main, made },
    values: ids.flatMap((itemId) =>
      own.flatMap((v) => (has.has(itemId + v.field) ? [] : [{ ...v, itemId }])),
    ),
    // no brand, or one no longer offered: shown as the plain food (W-252, `offered.ts`)
    plain: sql`coalesce(${catalogParts.defaults}->>'preferredProduct', '') not in (${sql.join(
      offered.map((id) => sql`${id}`),
      sql`, `,
    )})`,
    on: sql`(${catalogParts.defaults} - 'preferredFormat') || ${JSON.stringify({ preferredProduct: main })}::jsonb`,
  };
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
