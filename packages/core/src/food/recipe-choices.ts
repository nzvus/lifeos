/**
 * core/food/recipe-choices.ts — his saved meals read as the composer's choices (V-04): each dish with
 * its lines, its uses and its life; one with several ricette carries them (`ways.ts`).
 */
import { and, inArray, isNull } from "drizzle-orm";
import { expandParts } from "../catalog/family";
import { lifeFrom, readItemUses } from "../catalog/uses";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { WAY_FIELD } from "../kinds/object-types";
import { levelOf } from "../kinds/traits";
import { recipeChoices, USE_DAYS, type FoodChoice, type RecipeChoice } from "./choices";
import { ESTIMATE_MARK, mealCatalogs } from "./recipes";
import { MEAL_ESTIMATE_FIELDS } from "./meal-estimate";
import { withWays } from "./ways";

/**
 * The owner's live dishes as choices over `foods`, with how often each was logged in the window. One
 * with several ricette carries them (`ways`, `withWays`): its uses are theirs, and a ricetta is never
 * a dish of the list (MOD-21, W-159). An archived dish's ricette are not offered. `empty`: those left
 * with no food too, for the Elenco alone (W-244).
 */
export async function readRecipeChoices(
  db: Db,
  owner: Owner,
  today: IsoDate,
  foods: readonly FoodChoice[],
  days = USE_DAYS,
  empty = false,
): Promise<RecipeChoice[]> {
  // Archived ones too: an archived meal still gives its foods to the ones holding it (MOD-23).
  const all = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
      archivedAt: catalogItems.archivedAt,
      createdAt: catalogItems.createdAt,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, mealCatalogs()),
        isNull(catalogItems.deletedAt),
      ),
    );
  // the dish a ricetta is under; an old pasto still under another (R-333) is a dish of its own
  const dishId = (r: (typeof all)[number]) =>
    levelOf(r.catalog) === 1 ? r.parentId : null;
  const kept = all.filter((r) => r.archivedAt === null);
  const offered = new Set(kept.map((r) => r.id));
  const recipes = kept.filter((r) => offered.has(dishId(r) ?? r.id));
  if (recipes.length === 0) return [];
  const ids = all.map((r) => r.id);
  const [parts, uses, values] = await Promise.all([
    db
      .select({
        itemId: catalogParts.itemId,
        position: catalogParts.position,
        partItemId: catalogParts.partItemId,
        quantity: catalogParts.quantity,
        defaults: catalogParts.defaults,
      })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), inArray(catalogParts.itemId, ids))),
    // the uses in the window; its whole life on the same read (MOD-20 «disusato»)
    readItemUses(db, owner, "meal", ids, addDays(today, -days), {
      today,
      // what weighs each ricetta in its dish, the same in every list (FD-02)
      weigh: addDays(today, -USE_DAYS),
    }),
    db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
        bool: catalogValues.bool,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, ids),
          inArray(catalogValues.field, [
            ESTIMATE_MARK,
            WAY_FIELD,
            ...MEAL_ESTIMATE_FIELDS,
          ]),
        ),
      ),
  ]);
  const family = new Map(all.map((r) => [r.id, r]));
  const own = (id: string) =>
    parts
      .filter((x) => x.itemId === id)
      .sort((a, b) => a.position - b.position)
      .map((x) => ({ ...x, unit: null }));
  const estimates = savedEstimates(values);
  // A held meal's line counts as its foods × k (MOD-23, ADR-0065); a stima has none: itself × k.
  const partsOf = (id: string) => (family.has(id) && !estimates.has(id) ? own(id) : null);
  const resolved = recipes.flatMap((r) =>
    expandParts(r.id, partsOf).map((x, position) => ({
      itemId: r.id,
      position,
      partItemId: x.partItemId,
      quantity: x.quantity,
      defaults: x.defaults,
    })),
  );
  const stored = (id: string) =>
    own(id)
      .filter((x) => family.has(x.partItemId))
      .map((x) => ({ id: x.partItemId, k: Number(x.quantity ?? 1) }));
  const choices = recipeChoices(
    recipes,
    resolved,
    // used only before the window: as never used there, as before its life was read
    new Map(
      uses.flatMap((u) => (u.itemId && u.uses > 0 ? [[u.itemId, u.uses] as const] : [])),
    ),
    foods,
    estimates,
    new Map(
      recipes.map((r) => {
        const u = uses.find((x) => x.itemId === r.id);
        return [r.id, lifeFrom(u, r.createdAt)] as const;
      }),
    ),
    empty,
    new Map(all.map((r) => [r.id, r.name])),
  ).map((c) => {
    const parents = stored(c.recipeId);
    return parents.length > 0 ? { ...c, parents } : c;
  });
  return withWays(
    choices,
    recipes.map((r) => ({ id: r.id, name: r.name, dishId: dishId(r) })),
    new Map(uses.flatMap((u) => (u.itemId ? [[u.itemId, u.weigh ?? 0] as const] : []))),
    new Map(
      values.flatMap((v) =>
        v.field === WAY_FIELD && v.text ? [[v.itemId, v.text] as const] : [],
      ),
    ),
  );
}

/** Pure: the saved estimates' totals by recipe; a recipe without the mark is none. */
export function savedEstimates(
  rows: readonly {
    itemId: string;
    field: string;
    num: string | null;
    bool: boolean | null;
  }[],
): Map<string, Record<string, string>> {
  const marked = new Set(
    rows.filter((r) => r.field === ESTIMATE_MARK && r.bool).map((r) => r.itemId),
  );
  const out = new Map<string, Record<string, string>>();
  for (const id of marked) out.set(id, {});
  for (const r of rows)
    if (marked.has(r.itemId) && r.field !== ESTIMATE_MARK && r.num !== null)
      out.get(r.itemId)![r.field] = r.num;
  return out;
}
