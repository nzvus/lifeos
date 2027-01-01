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
 * Each write a verb through the door (PAT-24), its rows through the Writer.
 */
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import type { CheckedLine } from "../entries";
import { ownedBy, type Owner } from "../identity/owner";
import { ESTIMATE_CONFIDENCE, ESTIMATE_FIELDS } from "./meal";
import { MEAL_ESTIMATE_FIELDS, mealEstimateKey } from "./meal-estimate";
import {
  expandParts,
  letGo,
  lineKey,
  nameTooLong,
  type FamilyItem,
  type Part,
} from "../catalog/family";
import { checkedLine } from "../entries/inputs";
import type { Sources } from "../entries/line-sources";
import { liveItem, liveTwin } from "../catalog/live";
import { circles } from "./cooked-circle";
import { lineAsShown } from "../catalog/offered";
import { madeOf } from "../kinds/traits";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";

/** What is a meal made of foods, stored: a dish, and each further ricetta of it (MOD-21). */
export const mealCatalogs = () => madeOf("food");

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
  /** Any but this one: the meal a form made already (ADR-0070). */
  except?: string,
): Promise<boolean> {
  return (await liveTwin(db, owner, "recipe", name, null, except)) !== null;
}

/** His live meal of that name (any case), or null: «Salva come giornata tipo» reuses it. */
export async function recipeIdByName(
  db: Db,
  owner: Owner,
  name: string,
): Promise<string | null> {
  return liveTwin(db, owner, "recipe", name, null);
}

/** Creates the recipe with its parts in one transaction; returns its id. */
export const createRecipeVerb = defineVerb({
  name: "createRecipe",
  input: z.object({
    name: z.string(),
    lines: z.array(checkedLine),
    basedOnId: z.string().nullable(),
  }),
  write: async (w, { name, lines, basedOnId }, given): Promise<string> => {
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "recipe", name, basedOnId },
    ]);
    const id = row!.id;
    await insertParts(w, id, asParts(lines));
    return id;
  },
});

export function createRecipe(
  db: Db,
  owner: Owner,
  name: string,
  lines: readonly CheckedLine[],
  basedOnId: string | null = null,
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string> {
  const meal = { name, lines, basedOnId };
  return call(db, owner, createRecipeVerb, meal, undefined, id);
}

/** Checked lines as parts: food, quantity, unit, the product kept as preferred. */
const asParts = (
  lines: readonly Pick<CheckedLine, "itemId" | "productId" | "quantity" | "unit">[],
): Part[] =>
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

/** Parts stored in their order (a meal with none yet): every line its own (no variant since R-333). */
async function insertParts(w: Writer, id: string, parts: readonly Part[]) {
  await w.add(
    catalogParts,
    parts.map((x, position) => ({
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
 * Every live meal of the owner, each ricetta too, as one family: its items, and `partsOf` — a meal's lines as
 * stored (a held meal, MOD-23, left as a line), null for an item that is not a meal of foods: a
 * food, or a stima, which is held whole (W-56).
 */
export async function readRecipeFamily(db: Db, owner: Owner) {
  const items = await db
    .select({
      id: catalogItems.id,
      parentId: catalogItems.parentId,
      catalog: catalogItems.catalog,
      name: catalogItems.name,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
      mealEstimate: catalogValues.bool,
    })
    .from(catalogItems)
    .leftJoin(
      catalogValues,
      and(
        eq(catalogValues.itemId, catalogItems.id),
        eq(catalogValues.userId, catalogItems.userId),
        eq(catalogValues.field, ESTIMATE_MARK),
      ),
    )
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, mealCatalogs()),
        isNull(catalogItems.deletedAt),
      ),
    );
  const family = new Map<string, FamilyItem & { archived: boolean }>(
    items.map((i) => [i.id, i]),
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
  const mealEstimates = new Set(items.flatMap((i) => (i.mealEstimate ? [i.id] : [])));
  const partsOf = (id: string) =>
    family.has(id) && !mealEstimates.has(id) ? own(id) : null;
  return { family, partsOf, mealEstimates };
}

/** A meal's parts written again, its old ones gone, through the verb's Writer. */
export async function rewriteParts(
  w: Writer,
  id: string,
  parts: readonly Part[],
): Promise<void> {
  await w.drop(catalogParts, eq(catalogParts.itemId, id));
  await insertParts(w, id, parts);
}

/** A part as a command carries it (`Part`). */
const part = z.object({
  partItemId: z.string(),
  quantity: z.string().nullable(),
  unit: z.string().nullable(),
  defaults: z.record(z.string(), z.unknown()),
});

/**
 * A live meal's own lines written again as given (MOD-23): the one write of every change to a
 * meal's lines judged before the door (`setRecipeFood`, `setRecipeFoodBrand`, the presets, a
 * held meal set, let go or put in), a ricetta's too. False when it is not his live meal, or a cooked
 * dish made of it would go in it (`circles`).
 */
export const setRecipePartsVerb = defineVerb({
  name: "setRecipeParts",
  input: z.object({
    id: z.string(),
    parts: z.array(part),
    /** The lines the change was judged on: others there by now, and nothing is written. */
    was: z.array(part).optional(),
  }),
  write: async (w, { id, parts, was }): Promise<boolean> => {
    const putIn = parts.map((p) => p.partItemId);
    const it = await liveItem(w.db, w.owner, id, mealCatalogs(), {
      circles: circles(w.owner, id, putIn),
    });
    if (!it || it.circles) return false;
    if (was) {
      // one change at a time on a meal: the second waits here, then sees the first's lines
      await w.db
        .select({ id: catalogItems.id })
        .from(catalogItems)
        .where(and(ownedBy(catalogItems, w.owner), eq(catalogItems.id, id)))
        .for("update");
      const { partsOf } = await readRecipeFamily(w.db, w.owner);
      const text = (lines: readonly Part[] | null) =>
        JSON.stringify(
          lines?.map((p) => [
            p.partItemId,
            p.quantity,
            p.unit,
            Object.entries(p.defaults),
          ]),
        );
      if (text(partsOf(id)) !== text(was as Part[])) return false;
    }
    await rewriteParts(w, id, parts as Part[]);
    return true;
  },
});

/** A meal's lines written again (`setRecipePartsVerb`). */
export function setRecipeParts(
  db: Db,
  owner: Owner,
  id: string,
  parts: readonly Part[],
  was?: readonly Part[],
): Promise<boolean> {
  return call(db, owner, setRecipePartsVerb, { id, parts, ...(was ? { was } : {}) });
}

/** A stima's typed totals, its price and micros too (`MEAL_ESTIMATE_FIELDS`). */
export type MealEstimateTotals = Readonly<Record<string, string>>;

/** A stima's totals among `fields`, as rows, at the estimate's confidence (MOD-12). */
const totalRows = (
  id: string,
  totals: MealEstimateTotals,
  fields = MEAL_ESTIMATE_FIELDS,
  sources: Sources = {},
) =>
  fields.flatMap((field) =>
    totals[field] === undefined
      ? []
      : [
          {
            itemId: id,
            field,
            num: totals[field],
            confidence: ESTIMATE_CONFIDENCE,
            ...(sources[field] ? { source: sources[field] } : {}),
          },
        ],
  );
const markRow = (id: string) => ({ itemId: id, field: ESTIMATE_MARK, bool: true });

/** The numbers of these rough ones, by id, each field with its number: what two are compared by. */
export async function roughNumbers(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<Map<string, Map<string, number>>> {
  const out = new Map(ids.map((id) => [id, new Map<string, number>()]));
  if (ids.length === 0) return out;
  const rows = await db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        inArray(catalogValues.itemId, [...ids]),
        inArray(catalogValues.field, [...MEAL_ESTIMATE_FIELDS]),
      ),
    );
  for (const v of rows)
    if (v.num !== null) out.get(v.itemId)!.set(v.field, Number(v.num));
  return out;
}

/** What a saved meal keeps of a stima, by field: its mark, and the `fields` it has. */
export async function savedNumbers(w: Writer, id: string, fields: readonly string[]) {
  const rows = await w.db
    .select({ field: catalogValues.field, num: catalogValues.num })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, id),
        inArray(catalogValues.field, [ESTIMATE_MARK, ...fields]),
      ),
    );
  return new Map(rows.map((v) => [v.field, v.num]));
}

/** A saved stima written over: only the `fields` that changed, the others keep their source (W-201). */
async function rewriteEstimate(
  w: Writer,
  id: string,
  totals: MealEstimateTotals,
  fields: readonly string[],
  sources?: Sources,
): Promise<void> {
  const was = await savedNumbers(w, id, fields);
  const moved = fields.filter((f) =>
    totals[f] === undefined
      ? was.has(f)
      : !was.has(f) || Number(was.get(f)) !== Number(totals[f]),
  );
  const old = moved.filter((f) => was.has(f));
  if (old.length > 0)
    await w.drop(
      catalogValues,
      and(eq(catalogValues.itemId, id), inArray(catalogValues.field, old))!,
    );
  await w.add(catalogValues, [
    ...(was.has(ESTIMATE_MARK) ? [] : [markRow(id)]),
    ...totalRows(id, totals, moved, sources),
  ]);
}

/**
 * The composer's lines as parts, with what it does not show kept from the stored ones: the same
 * foods and amounts are the lines there were (its packs, preps and held meals); a line of the same
 * food and brand keeps its pack and preps. A held meal whose foods were changed becomes those
 * foods. Pure.
 */
function keptParts(
  id: string,
  partsOf: (id: string) => readonly Part[] | null,
  typed: Part[],
): readonly Part[] {
  const stored = partsOf(id) ?? [];
  const foods = expandParts(id, partsOf);
  // the composer rounds what it shows to two decimals
  const text = (parts: readonly Part[]) =>
    parts
      .map((p) => lineKey(p) + "|" + Number(p.quantity).toFixed(2))
      .sort()
      .join();
  if (text(foods) === text(typed)) return stored;
  const left = [...foods];
  return typed.map((p) => {
    const i = left.findIndex((x) => lineKey(x) === lineKey(p));
    const [had] = i < 0 ? [] : left.splice(i, 1);
    return had ? { ...p, defaults: { ...had.defaults, ...p.defaults } } : p;
  });
}

/**
 * A saved meal written again from the composer (ledger FOOD-42): its name,
 * then either its foods (parts, each with its preferred product) or, for an
 * estimate, its typed totals — the old ones replaced, either way; the composer types eight of
 * them, so the others stay unless all are given (`whole`). Meals
 * already logged keep their lines (ADR-0007). "taken" when another live
 * recipe has the name, "gone" when it is not a live recipe, "empty" with
 * no food that can be a part.
 */
export const replaceRecipeVerb = defineVerb({
  name: "replaceRecipe",
  input: z.object({
    id: z.string(),
    name: z.string(),
    checked: z.object({
      lines: z.array(checkedLine),
      estimate: z.boolean(),
      whole: z.boolean().optional(),
    }),
  }),
  write: async (w, { id, name, checked }): Promise<"ok" | "gone" | "taken" | "empty"> => {
    if (!checked.estimate && !checked.lines.some((l) => l.itemId)) return "empty";
    const [r] = await w.db
      .select({
        name: catalogItems.name,
        catalog: catalogItems.catalog,
        parentId: catalogItems.parentId,
        circles: circles(
          w.owner,
          id,
          checked.lines.flatMap((l) => l.itemId ?? []),
        ),
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.id, id),
          inArray(catalogItems.catalog, mealCatalogs()),
          isNull(catalogItems.deletedAt),
        ),
      )
      .for("update");
    if (!r || r.circles) return "gone";
    if (
      r.name.toLowerCase() !== name.toLowerCase() &&
      // among the dishes, or among its own dish's ricette
      (await liveTwin(w.db, w.owner, r.catalog, name, r.parentId)) !== null
    )
      return "taken";
    const was = (await readRecipeFamily(w.db, w.owner)).partsOf;
    const parts = checked.estimate ? [] : keptParts(id, was, asParts(checked.lines));
    await w.change(catalogItems, eq(catalogItems.id, id), { name });
    await w.drop(catalogParts, eq(catalogParts.itemId, id));
    if (checked.estimate) {
      const fields = checked.whole ? MEAL_ESTIMATE_FIELDS : ESTIMATE_FIELDS;
      const [typed] = checked.lines;
      await rewriteEstimate(w, id, typed!.per100, fields, typed!.sources);
    } else {
      await w.drop(
        catalogValues,
        and(
          eq(catalogValues.itemId, id),
          inArray(catalogValues.field, [ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS]),
        )!,
      );
      await insertParts(w, id, parts);
    }
    return "ok";
  },
});

export function replaceRecipe(
  db: Db,
  owner: Owner,
  id: string,
  name: string,
  checked: { lines: readonly CheckedLine[]; estimate: boolean },
): Promise<"ok" | "gone" | "taken" | "empty"> {
  return call(db, owner, replaceRecipeVerb, { id, name, checked });
}

/** The field marking a recipe as a saved estimate (its totals are values, not parts). */
export const ESTIMATE_MARK = "estimate";

/** Creates a saved estimate: the totals typed so far (none: all unknown); returns its id. */
export const createEstimateRecipeVerb = defineVerb({
  name: "createEstimateRecipe",
  input: z.object({
    name: z.string(),
    totals: z.record(z.string(), z.string()),
    /** Where each comes from, by field; typed by hand when not said. */
    sources: z.record(z.string(), z.string()).optional(),
  }),
  write: async (w, { name, totals, sources }, given): Promise<string> => {
    const [row] = await w.add(catalogItems, [
      { ...(given ? { id: given } : {}), catalog: "recipe", name },
    ]);
    const id = row!.id;
    const values = totalRows(id, totals, MEAL_ESTIMATE_FIELDS, sources);
    await w.add(catalogValues, [markRow(id), ...values]);
    return id;
  },
});

export function createEstimateRecipe(
  db: Db,
  owner: Owner,
  name: string,
  totals: MealEstimateTotals,
  id?: string,
): Promise<string> {
  return call(db, owner, createEstimateRecipeVerb, { name, totals }, undefined, id);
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

/** A food's usual brand and pack, or the named brand's pack (Q-302 (a), `readUsualBrand`). */
type UsualBrand = (
  food: string,
  product?: string,
) => Promise<{ product: string; format: string | null } | null>;
type OwnLines = NonNullable<Awaited<ReturnType<typeof ownLines>>>;

/**
 * A meal's own lines and the food and brand a choice's key names (`food` or `food:product`);
 * null when the meal is not a live one of the owner, or the key names a meal (a held
 * one: changed in that meal, MOD-23). An archived one is let go here (Q-447 (a), his
 * W-141: «non riesco proprio a eliminarlo»): its foods × k are among the lines given, so the
 * change that follows writes them as the meal's own — nothing is written when it is refused.
 */
export async function ownLines(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
): Promise<{
  mine: Part[];
  /** Its lines as stored, for the write to find them still there (`setRecipePartsVerb`). */
  was: readonly Part[];
  food: string;
  product: string | undefined;
} | null> {
  const { family, partsOf } = await readRecipeFamily(db, owner);
  const stored = partsOf(id);
  // a stima held is a held pasto's line, its × k typed there (`setParentK`)
  if (key === mealEstimateKey(key.split(":")[1] ?? "")) return null;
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
  return { mine, was: stored, food, product };
}

/**
 * A meal's food changed in place (his §169: «le quantità devono poter essere modificate… in
 * place»): `key` is the choice's key (`food` or `food:product`); a quantity sets it (adding the food
 * when it has none), null takes it out. A food that comes from a parent line is not its own: its
 * parent's multiplier or the parent itself changes it (MOD-23). False when the meal is not a live one of the owner, or the change is not
 * one (≤ 0 or over 5 kg, or a food it does not have to take out). `change`: the amount of a line it
 * has; a food there on another brand's line since is refused, never a second line.
 * Lines changed by another hand meanwhile: judged again on the new ones, so neither is lost.
 */
export async function setRecipeFood(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
  quantity: number | null,
  usual?: UsualBrand,
  change = false,
): Promise<boolean> {
  return onItsLines(db, owner, id, key, (own) =>
    foodSet(db, owner, own, quantity, usual, change),
  );
}

/** A change judged on a meal's lines, then written if they are still those; else judged again. */
async function onItsLines(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
  next: (own: OwnLines) => Promise<readonly Part[] | null>,
): Promise<boolean> {
  for (let tries = 0; tries < 3; tries++) {
    const own = await ownLines(db, owner, id, key);
    const parts = own && (await next(own));
    if (!parts) return false;
    if (await setRecipeParts(db, owner, id, parts, own.was)) return true;
  }
  return false;
}

async function foodSet(
  db: Db,
  owner: Owner,
  { mine, food, product }: OwnLines,
  quantity: number | null,
  /**
   * Where a new ingredient starts (Q-302 (a), `readUsualBrand`): the food's usual brand and
   * pack, or the named brand's pack. None given, or none found: as the key says.
   */
  usual: UsualBrand | undefined,
  change: boolean,
): Promise<Part[] | null> {
  if (quantity !== null && !(quantity > 0 && quantity <= 5000)) return null;
  const shown = await lineAsShown(db, owner, mine, food, product ?? null);
  // the food alone, its only line on a brand (picked again in the add): that line
  const at = shown < 0 && !product ? mine.findIndex((p) => p.partItemId === food) : shown;
  const q = quantity === null ? null : String(+quantity.toFixed(2));
  let next: Part[];
  if (q === null) {
    if (at < 0) return null;
    next = mine.filter((_, i) => i !== at);
  } else if (at >= 0) next = mine.map((p, i) => (i === at ? { ...p, quantity: q } : p));
  else if (change && mine.some((p) => p.partItemId === food)) return null;
  else {
    const to = (await usual?.(food, product)) ?? null;
    const brand = to?.product ?? product;
    next = [
      ...mine,
      {
        partItemId: food,
        quantity: q,
        unit: null,
        defaults: {
          ...(brand ? { preferredProduct: brand } : {}),
          ...(to?.format ? { preferredFormat: to.format } : {}),
        },
      },
    ];
  }
  return next;
}

/** One of his live items of this catalog under this parent (a brand of a food, a pack of a brand). */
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
 * A meal's food changed to another of its brands, or to none (his §311: «nome marca» edited on
 * its tile; Q-51 (a)): its own line `key` (`food` or `food:product`) now names `product` (null:
 * «marca non indicata»), its quantity kept; a line already there with that brand takes both
 * quantities. Only its own line: a held meal's food changes in that meal (MOD-23). False when the
 * meal is not his live one, it has no such own line, or the brand is the same.
 */
export async function setRecipeFoodBrand(
  db: Db,
  owner: Owner,
  id: string,
  key: string,
  product: string | null,
  /** Its pack of that brand too (his Q-53 (a)); null: none named. */
  format: string | null = null,
): Promise<boolean> {
  if (format !== null && product === null) return false;
  return onItsLines(db, owner, id, key, (own) =>
    brandSet(db, owner, own, product, format),
  );
}

async function brandSet(
  db: Db,
  owner: Owner,
  { mine, food, product: from }: OwnLines,
  product: string | null,
  format: string | null,
): Promise<Part[] | null> {
  const packOf = (p: Part) =>
    (p.defaults["preferredFormat"] as string | undefined) ?? null;
  const at = await lineAsShown(db, owner, mine, food, from ?? null);
  if (at < 0) return null;
  // the same brand and pack: nothing to change
  if ((from ?? null) === product && packOf(mine[at]!) === format) return null;
  if (format !== null && !(await liveChild(db, owner, format, product!, "format")))
    return null;
  // the brand must be one of this food's, live, of his
  if (product !== null && !(await liveChild(db, owner, product, food, "product")))
    return null;
  const moved = mine[at]!;
  const { preferredProduct: _gone, preferredFormat: _pack, ...rest } = moved.defaults;
  void _gone;
  void _pack;
  const defaults = {
    ...rest,
    ...(product ? { preferredProduct: product } : {}),
    ...(format ? { preferredFormat: format } : {}),
  };
  const twin =
    product === (from ?? null)
      ? -1
      : await lineAsShown(db, owner, mine, food, product, at);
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
  return next;
}
