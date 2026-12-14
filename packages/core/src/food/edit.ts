/**
 * core/food/edit.ts — a food's editor (V-07): its name and its values per
 * 100. Only the values changed are written, as typed (source "typed",
 * confidence 1); the others keep their provenance. An emptied value is
 * removed. Logged meals keep their snapshot (ADR-0007): only what is
 * logged from now on reads the new values.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems, catalogValues, entryLines, priceObservations } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { LABEL_FIELDS } from "../kinds/catalog";
import { isLevelsRoot } from "../kinds/traits";
import { SNAPSHOT_FIELDS } from "./choices";
import { KIND_FIELDS } from "./kinds";
import { MICRO_FIELDS } from "./micros";
import { OWN_FACTOR_FIELDS } from "./states";

/** The fields a food or a brand carries as estimates per 100: kinds and micros (his §224). */
const ESTIMATE_FIELDS = new Set<string>([...KIND_FIELDS, ...MICRO_FIELDS]);
import { recipeName, type RecipeNameError } from "./recipes";

export type FoodField = (typeof SNAPSHOT_FIELDS)[number];
export type FoodValueError = "number" | "too_much" | "nova";
/** The limits the registry declares for the label values (MOD-01: one declaration). */
const MAX = Object.fromEntries(LABEL_FIELDS.map((f) => [f.key, f.max])) as Record<
  FoodField,
  number
>;

/** Pure: the typed name and values, checked; "" means no value. */
export function checkFood(
  name: string,
  typed: Partial<Record<FoodField, string>>,
):
  | { ok: true; name: string; values: Partial<Record<FoodField, string>> }
  | {
      ok: false;
      name?: RecipeNameError;
      at: Partial<Record<FoodField, FoodValueError>>;
    } {
  const n = recipeName(name);
  const at: Partial<Record<FoodField, FoodValueError>> = {};
  const values: Partial<Record<FoodField, string>> = {};
  for (const f of SNAPSHOT_FIELDS) {
    const raw = (typed[f] ?? "").trim().replace(",", ".");
    if (raw === "") continue;
    if (f === "nova") {
      if (!/^[1-4]$/.test(raw)) at[f] = "nova";
      else values[f] = raw;
    } else if (!/^\d+(\.\d{1,4})?$/.test(raw)) at[f] = "number";
    else if (Number(raw) > MAX[f]) at[f] = "too_much";
    else values[f] = raw;
  }
  if (!n.ok || Object.keys(at).length > 0)
    return { ok: false, ...(n.ok ? {} : { name: n.error }), at };
  return { ok: true, name: n.name, values };
}

/** A new food with its unit (g or ml) and typed values; "taken" if a live food has the name. */
export async function createFood(
  db: Db,
  owner: Owner,
  name: string,
  unit: "g" | "ml",
  values: Partial<Record<FoodField, string>>,
  /** Its barcode, when it came from one: a second scan finds it (`readFoodByBarcode`). */
  barcode: string | null = null,
  /** Values beyond the label's eight (micros, caffeine, package size), checked by the caller. */
  extra: Readonly<Record<string, string>> = {},
): Promise<{ id: string } | "taken"> {
  return db.transaction(async (tx) => {
    const [twin] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, "food"),
          isNull(catalogItems.parentId),
          isNull(catalogItems.deletedAt),
          sql`lower(${catalogItems.name}) = lower(${name})`,
        ),
      )
      .limit(1);
    if (twin) return "taken";
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "food", name })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    await tx.insert(catalogValues).values([
      { userId: owner.id, itemId: id, field: "unit", text: unit },
      ...(barcode
        ? [{ userId: owner.id, itemId: id, field: "barcode", text: barcode }]
        : []),
      ...Object.entries({ ...extra, ...values }).map(([field, num]) => ({
        userId: owner.id,
        itemId: id,
        field,
        num,
      })),
    ]);
    return { id };
  });
}

/**
 * A new product of a food (ADR-0055): its brand as its name, the values its
 * label gives (the others are the food's); "taken" if the food has a live
 * product with that name, "gone" if the food is not a live one of the owner.
 */
export async function createProduct(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
  values: Partial<Record<FoodField, string>>,
): Promise<{ id: string } | "taken" | "gone"> {
  return db.transaction(async (tx) => {
    const food = await liveItem(tx as unknown as Db, owner, foodId, "food");
    if (!food) return "gone";
    const [twin] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, "product"),
          eq(catalogItems.parentId, foodId),
          isNull(catalogItems.deletedAt),
          sql`lower(${catalogItems.name}) = lower(${brand})`,
        ),
      )
      .limit(1);
    if (twin) return "taken";
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "product", name: brand, parentId: foodId })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    const typed = Object.entries(values);
    if (typed.length > 0)
      await tx
        .insert(catalogValues)
        .values(
          typed.map(([field, num]) => ({ userId: owner.id, itemId: id, field, num })),
        );
    return { id };
  });
}

/**
 * «+» on a food's brands (his §197): a new product named `brand`, its label's values copied from
 * `fromId` — the most used brand, picked by the caller — when that is a live product of this food;
 * else only the food's. Its price and its formats stay its own (bought, scanned).
 */
export async function createProductFrom(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
  fromId: string | null,
): Promise<{ id: string } | "taken" | "gone"> {
  const values: Partial<Record<FoodField, string>> = {};
  if (fromId) {
    const rows = await db
      .select({ field: catalogValues.field, num: catalogValues.num })
      .from(catalogValues)
      .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, fromId),
          eq(catalogItems.parentId, foodId),
          eq(catalogItems.catalog, "product"),
          isNull(catalogItems.deletedAt),
        ),
      );
    const fields = new Set<string>(SNAPSHOT_FIELDS);
    for (const r of rows)
      if (r.num !== null && fields.has(r.field))
        values[r.field as FoodField] = String(r.num);
  }
  return createProduct(db, owner, foodId, brand, values);
}

/** A kind's or micro's value before it was changed, to put it back (his §224: «Annulla»). */
export type EstimateBefore = {
  num: string | null;
  source: string | null;
  confidence: string | null;
};

/**
 * One kind or micro per 100 of a live food or brand, typed in place (his §224): stored as yours
 * (source «typed», confidence 1); null removes it. On a brand it stays on that brand. Answers
 * what was there before, or "gone" / "field" when the item or the field is not one of these.
 */
export async function setEstimate(
  db: Db,
  owner: Owner,
  itemId: string,
  field: string,
  num: string | null,
  as: { source: string; confidence: string } = { source: "typed", confidence: "1" },
): Promise<EstimateBefore | "gone" | "field"> {
  // a food's own factor per prep (Q-336 (a)): % kept, on the food only (its brands read it)
  const factor = OWN_FACTOR_FIELDS.includes(field);
  if (!ESTIMATE_FIELDS.has(field) && !factor) return "field";
  if (factor && num !== null && !(Number(num) > 0 && Number(num) <= 200)) return "field";
  return db.transaction(async (tx) => {
    const [item] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, itemId),
          inArray(catalogItems.catalog, factor ? ["food"] : ["food", "product"]),
          isNull(catalogItems.deletedAt),
        ),
      );
    if (!item) return "gone";
    const [old] = await tx
      .select({
        num: catalogValues.num,
        source: catalogValues.source,
        confidence: catalogValues.confidence,
      })
      .from(catalogValues)
      .where(and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field)));
    await tx
      .delete(catalogValues)
      .where(and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field)));
    if (num !== null)
      await tx
        .insert(catalogValues)
        .values({ userId: owner.id, itemId, field, num, ...as });
    return {
      num: old?.num ?? null,
      source: old?.source ?? null,
      confidence: old?.confidence ?? null,
    };
  });
}

/** One of his live items of this catalog, by id, or undefined. */
async function liveItem(db: Db, owner: Owner, id: string, catalog: string) {
  const [row] = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, catalog),
        isNull(catalogItems.deletedAt),
      ),
    );
  return row;
}

/**
 * A pack's price typed in place (his Q-52 (a), §317: «alcune confezioni hanno prezzi diversi»):
 * stored as a purchase of that pack today, shop unnamed, source «manual» — so it is its latest
 * price beside any shop's (core/food/cost). Typed twice the same day, the second replaces the
 * first. Answers the price it replaced that day (for «Annulla»; null: none), or "gone" when the
 * pack is not a live one of the owner, or has no size.
 */
export async function setPackPrice(
  db: Db,
  owner: Owner,
  formatId: string,
  cents: number,
  day: string,
): Promise<{ before: number | null } | "gone"> {
  return db.transaction(async (tx) => {
    const f = await liveItem(tx as unknown as Db, owner, formatId, "format");
    if (!f) return "gone";
    const vals = await tx
      .select({
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
      })
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, formatId)));
    const size = vals.find((v) => v.field === "size")?.num;
    if (!size) return "gone";
    const unit = vals.find((v) => v.field === "unit")?.text ?? "g";
    const same = and(
      ownedBy(priceObservations, owner),
      eq(priceObservations.formatId, formatId),
      eq(priceObservations.day, day),
      eq(priceObservations.shop, ""),
      eq(priceObservations.source, "manual"),
    );
    const [was] = await tx
      .select({ cents: priceObservations.cents })
      .from(priceObservations)
      .where(same);
    await tx.delete(priceObservations).where(same);
    if (cents > 0)
      await tx.insert(priceObservations).values({
        userId: owner.id,
        formatId,
        shop: "",
        day,
        cents: Math.round(cents),
        packageQty: size,
        unit,
        source: "manual",
      });
    return { before: was?.cents ?? null };
  });
}

/**
 * A pack's size changed in place (his §221): its size and its name («750 g») together; false
 * when the format is not a live one of the owner.
 */
export async function setPackSize(
  db: Db,
  owner: Owner,
  formatId: string,
  size: string,
  name: string,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [f] = await tx
      .update(catalogItems)
      .set({ name })
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, formatId),
          eq(catalogItems.catalog, "format"),
          isNull(catalogItems.deletedAt),
        ),
      )
      .returning({ id: catalogItems.id });
    if (!f) return false;
    await tx
      .delete(catalogValues)
      .where(and(eq(catalogValues.itemId, formatId), eq(catalogValues.field, "size")));
    await tx
      .insert(catalogValues)
      .values({ userId: owner.id, itemId: formatId, field: "size", num: size });
    return true;
  });
}

/** A live food's name, or null (the barcode band says whose a code is, his §226). */
export async function readFoodName(
  db: Db,
  owner: Owner,
  id: string,
): Promise<string | null> {
  const [row] = await db
    .select({ name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, "food"),
        isNull(catalogItems.deletedAt),
      ),
    );
  return row?.name ?? null;
}

/**
 * The live food a barcode belongs to; null when none. A barcode is a format's
 * (GS1: one code per size, ADR-0060): format › product › food. Barcodes saved
 * on a food before that still find it.
 */
export async function readFoodByBarcode(
  db: Db,
  owner: Owner,
  barcode: string,
): Promise<string | null> {
  const [row] = await db
    .select({
      id: catalogItems.id,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
    })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.field, "barcode"),
        eq(catalogValues.text, barcode),
        isNull(catalogItems.deletedAt),
      ),
    )
    .limit(1);
  let at: { id: string; catalog: string; parentId: string | null } | undefined = row;
  for (let up = 0; at && !isLevelsRoot(at.catalog) && at.parentId && up < 2; up++) {
    [at] = await db
      .select({
        id: catalogItems.id,
        catalog: catalogItems.catalog,
        parentId: catalogItems.parentId,
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.id, at.parentId),
          isNull(catalogItems.deletedAt),
        ),
      );
  }
  return at && isLevelsRoot(at.catalog) ? at.id : null;
}

/**
 * A format of a product (ADR-0055, ADR-0060): its name («500 g»), its size in
 * the food's unit and its barcode; null when the product is not a live one.
 */
export async function createFormat(
  db: Db,
  owner: Owner,
  productId: string,
  f: { name: string; unit: "g" | "ml"; size: string | null; barcode: string | null },
): Promise<string | null | "taken"> {
  return db.transaction(async (tx) => {
    const product = await liveItem(tx as unknown as Db, owner, productId, "product");
    if (!product) return null;
    // one pack per size and brand (his §317: a second «250 g» crashed the save)
    const [twin] = await tx
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, "format"),
          eq(catalogItems.parentId, productId),
          isNull(catalogItems.deletedAt),
          sql`lower(${catalogItems.name}) = lower(${f.name})`,
        ),
      );
    if (twin) return "taken";
    const [row] = await tx
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "format", name: f.name, parentId: productId })
      .returning({ id: catalogItems.id });
    const id = row!.id;
    await tx
      .insert(catalogValues)
      .values([
        { userId: owner.id, itemId: id, field: "unit", text: f.unit },
        ...(f.size ? [{ userId: owner.id, itemId: id, field: "size", num: f.size }] : []),
        ...(f.barcode
          ? [{ userId: owner.id, itemId: id, field: "barcode", text: f.barcode }]
          : []),
      ]);
    return id;
  });
}

/**
 * A pack split in two joined (FD-01, Q-99 (a), his W-23 «una confezione che ha valore
 * "confezione"»): a barcode that gave no size made a sizeless pack beside the sized one he
 * priced; the barcode moves onto the sized one and the sizeless one is deleted. Refused unless
 * both are live packs of the same brand, the sizeless one has no size and no line or price, and
 * the sized one has a size and no barcode of its own.
 */
export async function joinPack(
  db: Db,
  owner: Owner,
  sizelessId: string,
  intoId: string,
): Promise<"joined" | "gone" | "not twins" | "in use" | "has a barcode"> {
  return db.transaction(async (tx) => {
    const packs = await tx
      .select({ id: catalogItems.id, parentId: catalogItems.parentId })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          inArray(catalogItems.id, [sizelessId, intoId]),
          eq(catalogItems.catalog, "format"),
          isNull(catalogItems.deletedAt),
        ),
      );
    const from = packs.find((p) => p.id === sizelessId);
    const into = packs.find((p) => p.id === intoId);
    if (!from || !into || sizelessId === intoId) return "gone";
    if (from.parentId !== into.parentId) return "not twins";
    const values = await tx
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, [sizelessId, intoId]),
          inArray(catalogValues.field, ["size", "barcode"]),
        ),
      );
    const has = (id: string, field: string) =>
      values.some((v) => v.itemId === id && v.field === field);
    const sized = (id: string) =>
      values.some((v) => v.itemId === id && v.field === "size" && Number(v.num) > 0);
    if (sized(sizelessId) || !sized(intoId)) return "not twins";
    if (has(intoId, "barcode")) return "has a barcode";
    const [line] = await tx
      .select({ id: entryLines.id })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.formatId, sizelessId)))
      .limit(1);
    const [price] = await tx
      .select({ id: priceObservations.id })
      .from(priceObservations)
      .where(
        and(
          ownedBy(priceObservations, owner),
          eq(priceObservations.formatId, sizelessId),
        ),
      )
      .limit(1);
    if (line || price) return "in use";
    await tx
      .update(catalogValues)
      .set({ itemId: intoId })
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, sizelessId),
          eq(catalogValues.field, "barcode"),
        ),
      );
    await tx
      .update(catalogItems)
      .set({ deletedAt: new Date() })
      .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, sizelessId)));
    return "joined";
  });
}

/** The live product of a food with this brand (ignoring case), or null. */
export async function productByBrand(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
): Promise<string | null> {
  const [p] = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "product"),
        eq(catalogItems.parentId, foodId),
        isNull(catalogItems.deletedAt),
        sql`lower(${catalogItems.name}) = lower(${brand})`,
      ),
    )
    .limit(1);
  return p?.id ?? null;
}

/**
 * Marks a live food as an «assunzione» or not (FOOD-44, ADR-0060), with the dose
 * one tap logs and its name («capsula»): the three fields written again.
 */
export async function setIntake(
  db: Db,
  owner: Owner,
  foodId: string,
  i: { intake: boolean; dose: string | null; doseName: string | null },
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const food = await liveItem(tx as unknown as Db, owner, foodId, "food");
    if (!food) return false;
    await tx
      .delete(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          eq(catalogValues.itemId, foodId),
          inArray(catalogValues.field, ["intake", "dose", "doseName"]),
        ),
      );
    await tx
      .insert(catalogValues)
      .values([
        { userId: owner.id, itemId: foodId, field: "intake", bool: i.intake },
        ...(i.dose
          ? [{ userId: owner.id, itemId: foodId, field: "dose", num: i.dose }]
          : []),
        ...(i.doseName
          ? [{ userId: owner.id, itemId: foodId, field: "doseName", text: i.doseName }]
          : []),
      ]);
    return true;
  });
}
