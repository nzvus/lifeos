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
import { among } from "../plans/items";
import { recipeChoices, USE_DAYS, type FoodChoice, type RecipeChoice } from "./choices";
import { VALUE, type Ids, type Rows } from "./foods-asked";
import { ESTIMATE_MARK, mealCatalogs } from "./recipes";
import { DISH_WEIGHT_FIELDS, dishWeight } from "./dish-weight";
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
  const all = await dishesAsked(db, owner);
  if (offered(all).length === 0) return [];
  const ids = all.map((r) => r.id);
  const [parts, uses, values] = await Promise.all([
    dishPartsAsked(db, owner, ids),
    dishUsesAsked(db, owner, ids, today, days),
    dishValuesAsked(db, owner, ids),
  ]);
  return recipesFrom(all, parts, uses, values, foods, empty);
}

// Archived ones too: an archived meal still gives its foods to the ones holding it (MOD-23).
const dishes = (owner: Owner) =>
  and(
    ownedBy(catalogItems, owner),
    inArray(catalogItems.catalog, mealCatalogs()),
    isNull(catalogItems.deletedAt),
  );
const dishesAsked = (db: Db, owner: Owner) =>
  db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
      archivedAt: catalogItems.archivedAt,
      createdAt: catalogItems.createdAt,
    })
    .from(catalogItems)
    .where(dishes(owner));

/** What the dishes hold, by id or by a select of ids. */
const dishPartsAsked = (db: Db, owner: Owner, ids: Ids) =>
  db
    .select({
      itemId: catalogParts.itemId,
      position: catalogParts.position,
      partItemId: catalogParts.partItemId,
      quantity: catalogParts.quantity,
      defaults: catalogParts.defaults,
    })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, owner), among(catalogParts.itemId, ids)));

/** Their uses in the window; the whole life on the same read (MOD-20 «disusato»). */
const dishUsesAsked = (db: Db, owner: Owner, ids: Ids, today: IsoDate, days = USE_DAYS) =>
  readItemUses(db, owner, "meal", ids, addDays(today, -days), {
    today,
    // what weighs each ricetta in its dish, the same in every list (FD-02)
    weigh: addDays(today, -USE_DAYS),
  });

const dishValuesAsked = (db: Db, owner: Owner, ids: Ids) =>
  db
    .select(VALUE)
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        among(catalogValues.itemId, ids),
        inArray(catalogValues.field, [
          ...[ESTIMATE_MARK, WAY_FIELD],
          ...DISH_WEIGHT_FIELDS,
          ...MEAL_ESTIMATE_FIELDS,
        ]),
      ),
    );

/** `readRecipeChoices`' four reads for one statement (`together`), what they say in `recipesFrom`. */
export function dishParts(db: Db, owner: Owner, today: IsoDate) {
  const ids = db.select({ id: catalogItems.id }).from(catalogItems).where(dishes(owner));
  return {
    dishes: dishesAsked(db, owner),
    dishParts: dishPartsAsked(db, owner, ids),
    dishUses: dishUsesAsked(db, owner, ids, today),
    dishValues: dishValuesAsked(db, owner, ids),
  };
}

type Dish = Rows<typeof dishesAsked>[number];
/** The dish a ricetta is under; an old pasto still under another (R-333) is a dish of its own. */
const dishId = (r: Dish) => (levelOf(r.catalog) === 1 ? r.parentId : null);
function offered(all: readonly Dish[]) {
  const kept = all.filter((r) => r.archivedAt === null);
  const live = new Set(kept.map((r) => r.id));
  return kept.filter((r) => live.has(dishId(r) ?? r.id));
}

/** The choices those four say. Pure. */
export function recipesFrom(
  all: readonly Dish[],
  parts: Rows<typeof dishPartsAsked>,
  uses: Rows<typeof dishUsesAsked>,
  values: Rows<typeof dishValuesAsked>,
  foods: readonly FoodChoice[],
  empty = false,
): RecipeChoice[] {
  const recipes = offered(all);
  if (recipes.length === 0) return [];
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
  const weights = weightsIn(values);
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
    const cooked = weights.get(c.recipeId);
    // of its foods alone: a typed pasto among them has no weight to share out
    const weighed = cooked && !c.estimate && !c.parts.some((p) => p.mealEstimate);
    return {
      ...c,
      ...(weighed ? { cooked } : {}),
      ...(parents.length > 0 ? { parents } : {}),
    };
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

/** Each dish's cooked weight, by id, among its values. */
function weightsIn(values: Rows<typeof dishValuesAsked>) {
  const by = new Map<string, Record<string, unknown>>();
  for (const v of values)
    if (v.num !== null && DISH_WEIGHT_FIELDS.some((f) => f === v.field))
      by.set(v.itemId, { ...by.get(v.itemId), [v.field]: v.num });
  return new Map([...by].map(([id, v]) => [id, dishWeight(v)]));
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
