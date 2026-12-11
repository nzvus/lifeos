/**
 * core/food/recipes.ts — a composed meal saved as a recipe (V-04 «Salva
 * anche come pasto»): a catalog item `recipe` with its foods as parts, each
 * at the meal's quantity, its product kept as the preferred one. A line
 * whose food was never known (an old converted line) cannot be a part.
 * The name must be new among the person's live recipes (the catalog's
 * live-name index, ignoring case).
 * A typed estimate (a meal out: a burger menu, a pizza) is saved as a
 * recipe with no parts: its totals as values, typed at the estimate's
 * confidence and marked `estimate`, so logging it again is an estimate too.
 */
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import type { CheckedLine } from "../entries";
import { ownedBy, type Owner } from "../identity/owner";
import { ESTIMATE_CONFIDENCE, ESTIMATE_FIELDS, type EstimateField } from "./meal";
import { letGo, nameTooLong, type FamilyItem, type Part } from "../catalog/family";

export type RecipeNameError = "empty" | "too_long" | "taken";
/** Pure: the name as it will be kept, or why it cannot be; `current` is the name it has now. */
export function recipeName(
  raw: string,
  current?: string | null,
): { ok: true; name: string } | { ok: false; error: RecipeNameError } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name === "") return { ok: false, error: "empty" };
  if (nameTooLong(name, current)) return { ok: false, error: "too_long" };
  return { ok: true, name };
}

/** Whether a live recipe of this owner already has this name (ignoring case). */
export async function recipeNameTaken(
  db: Db,
  owner: Owner,
  name: string,
): Promise<boolean> {
  return (await recipeIdByName(db, owner, name)) !== null;
}

/** His live pasto of that name (any case), or null: «Salva come giornata tipo» reuses it. */
export async function recipeIdByName(
  db: Db,
  owner: Owner,
  name: string,
): Promise<string | null> {
  const [row] = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "recipe"),
        isNull(catalogItems.parentId),
        isNull(catalogItems.deletedAt),
        sql`lower(${catalogItems.name}) = lower(${name})`,
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

/** Creates the recipe with its parts in one transaction; returns its id. */
export async function createRecipe(
  db: Db,
  owner: Owner,
  name: string,
  lines: readonly CheckedLine[],
  basedOnId: string | null = null,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "recipe", name, basedOnId })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    await writeParts(tx as unknown as Db, owner, id, lines);
    return id;
  });
}

/** Checked lines as parts: food, quantity, unit, the product kept as preferred. */
const asParts = (lines: readonly CheckedLine[]): Part[] =>
  lines.flatMap((l) =>
    l.itemId
      ? [
          {
            partItemId: l.itemId,
            quantity: l.quantity,
            unit: l.unit,
            defaults: l.productId ? { preferredProduct: l.productId } : {},
          },
        ]
      : [],
  );

/** A recipe's parts as stored: every line its own (no variant since R-333). */
async function writeParts(
  db: Db,
  owner: Owner,
  id: string,
  lines: readonly CheckedLine[],
): Promise<void> {
  await insertParts(db, owner, id, asParts(lines));
}

/** Parts stored in their order (a pasto with none yet). */
async function insertParts(db: Db, owner: Owner, id: string, parts: readonly Part[]) {
  if (parts.length > 0)
    await db.insert(catalogParts).values(
      parts.map((x, position) => ({
        userId: owner.id,
        itemId: id,
        position,
        partItemId: x.partItemId,
        quantity: x.quantity,
        unit: x.unit,
        defaults: x.defaults,
      })),
    );
}

/**
 * Every live pasto of the owner as one family: its items, and `partsOf` — a pasto's lines as
 * stored (a parent line, MOD-23, left as a line), null for an item that is not a pasto.
 */
export async function readRecipeFamily(db: Db, owner: Owner) {
  const items = await db
    .select({ id: catalogItems.id, parentId: catalogItems.parentId })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "recipe"),
        isNull(catalogItems.deletedAt),
      ),
    );
  const family = new Map<string, FamilyItem>(
    items.map((i) => [i.id, { ...i, catalog: "recipe" }]),
  );
  const rows =
    items.length === 0
      ? []
      : await db
          .select()
          .from(catalogParts)
          .where(
            and(
              ownedBy(catalogParts, owner),
              inArray(
                catalogParts.itemId,
                items.map((i) => i.id),
              ),
            ),
          );
  const own = (x: string): Part[] =>
    rows
      .filter((r) => r.itemId === x)
      .sort((a, b) => a.position - b.position)
      .map((r) => ({
        partItemId: r.partItemId,
        quantity: r.quantity,
        unit: r.unit,
        defaults: (r.defaults ?? {}) as Record<string, unknown>,
      }));
  const partsOf = (id: string) => (family.has(id) ? own(id) : null);
  return { family, partsOf };
}

/** A pasto's parts written again, its old ones gone (inside the caller's transaction). */
export async function rewriteParts(
  db: Db,
  owner: Owner,
  id: string,
  parts: readonly Part[],
): Promise<void> {
  await db
    .delete(catalogParts)
    .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, id)));
  await insertParts(db, owner, id, parts);
}

/** A saved estimate's values: the mark and its typed totals at the estimate's confidence. */
async function writeEstimate(
  db: Db,
  owner: Owner,
  id: string,
  totals: Partial<Record<EstimateField, string>>,
): Promise<void> {
  await db.insert(catalogValues).values([
    { userId: owner.id, itemId: id, field: ESTIMATE_MARK, bool: true },
    ...ESTIMATE_FIELDS.flatMap((field) =>
      totals[field] === undefined
        ? []
        : [
            {
              userId: owner.id,
              itemId: id,
              field,
              num: totals[field],
              confidence: ESTIMATE_CONFIDENCE,
            },
          ],
    ),
  ]);
}

/**
 * A saved meal written again from the composer (ledger FOOD-42): its name,
 * then either its foods (parts, each with its preferred product) or, for an
 * estimate, its typed totals — the old ones replaced, either way. Meals
 * already logged keep their lines (ADR-0007). "taken" when another live
 * recipe has the name, "gone" when it is not a live recipe, "empty" with
 * no food that can be a part.
 */
export async function replaceRecipe(
  db: Db,
  owner: Owner,
  id: string,
  name: string,
  checked: { lines: readonly CheckedLine[]; estimate: boolean },
): Promise<"ok" | "gone" | "taken" | "empty"> {
  if (!checked.estimate && !checked.lines.some((l) => l.itemId)) return "empty";
  return db.transaction(async (tx) => {
    const [r] = await tx
      .select({ name: catalogItems.name })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, id),
          eq(catalogItems.catalog, "recipe"),
          isNull(catalogItems.deletedAt),
        ),
      )
      .for("update");
    if (!r) return "gone";
    if (
      r.name.toLowerCase() !== name.toLowerCase() &&
      (await recipeNameTaken(tx as unknown as Db, owner, name))
    )
      return "taken";
    await tx
      .update(catalogItems)
      .set({ name })
      .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, id)));
    await tx
      .delete(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, id)));
    await tx
      .delete(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, id),
          inArray(catalogValues.field, [ESTIMATE_MARK, ...ESTIMATE_FIELDS]),
        ),
      );
    if (checked.estimate)
      await writeEstimate(tx as unknown as Db, owner, id, checked.lines[0]!.per100);
    else await writeParts(tx as unknown as Db, owner, id, checked.lines);
    return "ok";
  });
}

/** The field marking a recipe as a saved estimate (its totals are values, not parts). */
export const ESTIMATE_MARK = "estimate";

/** Creates a saved estimate: the meal's typed totals, kcal at least; returns its id. */
export async function createEstimateRecipe(
  db: Db,
  owner: Owner,
  name: string,
  totals: Partial<Record<EstimateField, string>>,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "recipe", name })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    await writeEstimate(tx as unknown as Db, owner, id, totals);
    return id;
  });
}

export type RecipeForEdit = {
  name: string;
  parts: {
    position: number;
    name: string;
    quantity: string | null;
    unit: string | null;
  }[];
};

/** A live recipe of this owner with its parts in order and their foods' names; null if none. */
export async function readRecipe(
  db: Db,
  owner: Owner,
  id: string,
): Promise<RecipeForEdit | null> {
  const [r] = await db
    .select({ name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, "recipe"),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    );
  if (!r) return null;
  const parts = await db
    .select({
      position: catalogParts.position,
      name: catalogItems.name,
      quantity: catalogParts.quantity,
      unit: catalogParts.unit,
    })
    .from(catalogParts)
    .innerJoin(
      catalogItems,
      and(
        eq(catalogItems.id, catalogParts.partItemId),
        eq(catalogItems.userId, catalogParts.userId),
      ),
    )
    .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, id)))
    .orderBy(asc(catalogParts.position));
  return { name: r.name, parts };
}

/** A pasto's lines written again, in one transaction. */
async function writeOwnParts(
  db: Db,
  owner: Owner,
  id: string,
  next: Part[],
): Promise<void> {
  await db.transaction((tx) => rewriteParts(tx as unknown as Db, owner, id, next));
}

/**
 * A pasto's own lines and the cibo and marca a choice's key names (`food` or `food:product`);
 * null when the pasto is not a live one of the owner, or the key names a pasto (a genitore's
 * line: changed in the genitore, MOD-23). An archived genitore is let go here (Q-447 (a), his
 * W-141: «non riesco proprio a eliminarlo»): its foods × k are among the lines given, so the
 * change that follows writes them as the pasto's own — nothing is written when it is refused.
 */
export async function ownLines(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
): Promise<{ mine: Part[]; food: string; product: string | undefined } | null> {
  const { family, partsOf } = await readRecipeFamily(db, owner);
  const stored = partsOf(id);
  const [food, product] = key.split(":") as [string, string | undefined];
  if (!stored || family.has(food)) return null;
  const held = stored.map((p) => p.partItemId).filter((x) => family.has(x));
  const archived =
    held.length === 0
      ? []
      : await db
          .select({ id: catalogItems.id })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, owner),
              inArray(catalogItems.id, held),
              isNotNull(catalogItems.archivedAt),
            ),
          );
  const mine = archived.reduce<Part[]>(
    (lines, g) => letGo(lines, g.id, partsOf) ?? lines,
    [...stored],
  );
  return { mine, food, product };
}

/**
 * A pasto's food changed in place (his §169: «le quantità devono poter essere modificate… in
 * place»): `key` is the choice's key (`food` or `food:product`); a quantity sets it (adding the food
 * when it has none), null takes it out. A food that comes from a parent line is not its own: its
 * parent's multiplier or the parent itself changes it (MOD-23). False when the pasto is not a live one of the owner, or the change is not
 * one (≤ 0 or over 5 kg, or a food it does not have to take out).
 */
export async function setRecipeFood(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
  quantity: number | null,
  /**
   * Where a new ingredient starts (Q-302 (a), `readUsualBrand`): the cibo's usual marca and
   * pack, or the named marca's pack. None given, or none found: as the key says.
   */
  usual?: (
    food: string,
    product?: string,
  ) => Promise<{ product: string; format: string | null } | null>,
): Promise<boolean> {
  const own = await ownLines(db, owner, id, key);
  if (!own) return false;
  const { mine, food, product } = own;
  if (quantity !== null && !(quantity > 0 && quantity <= 5000)) return false;
  const at = mine.findIndex(
    (p) =>
      p.partItemId === food && (!product || p.defaults["preferredProduct"] === product),
  );
  const q = quantity === null ? null : String(+quantity.toFixed(2));
  let next: Part[];
  if (q === null) {
    if (at < 0) return false;
    next = mine.filter((_, i) => i !== at);
  } else if (at >= 0) next = mine.map((p, i) => (i === at ? { ...p, quantity: q } : p));
  else {
    const to = (await usual?.(food, product)) ?? null;
    const marca = to?.product ?? product;
    next = [
      ...mine,
      {
        partItemId: food,
        quantity: q,
        unit: null,
        defaults: {
          ...(marca ? { preferredProduct: marca } : {}),
          ...(to?.format ? { preferredFormat: to.format } : {}),
        },
      },
    ];
  }
  await writeOwnParts(db, owner, id, next);
  return true;
}

/** One of his live items of this catalog under this parent (a marca of a cibo, a pack of a marca). */
async function liveChild(
  db: Db,
  owner: Owner,
  id: string,
  parentId: string,
  catalog: string,
) {
  const [ok] = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.parentId, parentId),
        eq(catalogItems.catalog, catalog),
        isNull(catalogItems.deletedAt),
      ),
    );
  return !!ok;
}

/**
 * A pasto's food changed to another of its marche, or to none (his §311: «nome marca» edited on
 * its tile; Q-51 (a)): its own line `key` (`food` or `food:product`) now names `product` (null:
 * «marca non indicata»), its quantity kept; a line already there with that marca takes both
 * quantities. Only its own line: a parent's food changes in the parent (MOD-23). False when the
 * pasto is not his live one, it has no such own line, or the marca is the same.
 */
export async function setRecipeFoodBrand(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
  product: string | null,
  /** Its pack of that marca too (his Q-53 (a)); null: none named. */
  format: string | null = null,
): Promise<boolean> {
  const own = await ownLines(db, owner, id, key);
  if (!own || (format !== null && product === null)) return false;
  const { mine, food, product: from } = own;
  const brandOf = (p: Part) =>
    (p.defaults["preferredProduct"] as string | undefined) ?? null;
  const packOf = (p: Part) =>
    (p.defaults["preferredFormat"] as string | undefined) ?? null;
  const at = mine.findIndex(
    (p) => p.partItemId === food && brandOf(p) === (from ?? null),
  );
  if (at < 0) return false;
  // the same marca and pack: nothing to change
  if ((from ?? null) === product && packOf(mine[at]!) === format) return false;
  if (format !== null && !(await liveChild(db, owner, format, product!, "format")))
    return false;
  // the marca must be one of this cibo's, live, of his
  if (product !== null && !(await liveChild(db, owner, product, food, "product")))
    return false;
  const moved = mine[at]!;
  const { preferredProduct: _gone, preferredFormat: _pack, ...rest } = moved.defaults;
  void _gone;
  void _pack;
  const defaults = {
    ...rest,
    ...(product ? { preferredProduct: product } : {}),
    ...(format ? { preferredFormat: format } : {}),
  };
  const twin = mine.findIndex(
    (p, i) =>
      i !== at &&
      p.partItemId === food &&
      brandOf(p) === product &&
      product !== (from ?? null),
  );
  const next: Part[] =
    twin < 0
      ? mine.map((p, i) => (i === at ? { ...p, defaults } : p))
      : mine.flatMap((p, i) =>
          i === at
            ? []
            : i === twin
              ? [
                  {
                    ...p,
                    quantity: String(
                      +(Number(p.quantity) + Number(moved.quantity)).toFixed(2),
                    ),
                  },
                ]
              : [p],
        );
  await writeOwnParts(db, owner, id, next);
  return true;
}
