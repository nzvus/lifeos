/**
 * core/catalog/offered.ts — which of a meal's lines a food and a brand name, as its reader shows
 * them (W-252): a stored brand no longer offered (deleted, archived, or not under that food)
 * counts as none, as in `recipeChoices`; its pack counts with it. One rule for every writer that
 * finds a line this way. The line keeps what it stores until he picks another brand: restored
 * (MOD-20), the brand is on it again.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import type { Part } from "./family";

/** The brand a line stores, offered or not; null for none. */
export const storedBrand = (p: Part): string | null => {
  const x = p.defaults["preferredProduct"];
  return typeof x === "string" ? x : null;
};

/** The lines of `parts` whose stored brand is no longer offered: shown as their plain food. */
export async function goneBrandLines(
  db: Db,
  owner: Owner,
  parts: readonly Part[],
): Promise<ReadonlySet<Part>> {
  const named = parts.filter((p) => storedBrand(p) !== null);
  if (named.length === 0) return new Set();
  const offered = await db
    .select({ id: catalogItems.id, foodId: catalogItems.parentId })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "product"),
        inArray(catalogItems.id, [...new Set(named.map((p) => storedBrand(p)!))]),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    );
  return new Set(
    named.filter(
      (p) => !offered.some((o) => o.id === storedBrand(p) && o.foodId === p.partItemId),
    ),
  );
}

/**
 * Where the line of `food` on `brand` (null: none) is in `parts`, -1 when there is none. The line
 * that stores just that comes first; only without one, for none, the first whose brand is gone —
 * so with one of each, the line with no brand is the one changed. `not`: a line never answered.
 */
export async function lineAsShown(
  db: Db,
  owner: Owner,
  parts: readonly Part[],
  food: string,
  brand: string | null,
  not = -1,
): Promise<number> {
  const ofFood = (p: Part, i: number) => i !== not && p.partItemId === food;
  const exact = parts.findIndex((p, i) => ofFood(p, i) && storedBrand(p) === brand);
  if (exact >= 0 || brand !== null) return exact;
  const gone = await goneBrandLines(db, owner, parts.filter(ofFood));
  return parts.findIndex((p) => gone.has(p));
}
