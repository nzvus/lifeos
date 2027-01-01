/**
 * core/food/edit.ts — a food's editor (V-07): its name and its values per
 * 100. Only the values changed are written, as typed (source "typed",
 * confidence 1); the others keep their provenance. An emptied value is
 * removed. Logged meals keep their snapshot (ADR-0007) and what else they said (`keepSaid`): only
 * what is logged from now on reads the new values. Each write a verb through the door (PAT-24).
 */
import { and, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogValues, entryLines, priceObservations } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { LABEL_FIELDS } from "../kinds/catalog";
import { isLevelsRoot } from "../kinds/traits";
import { isoDay } from "../kinds/recurrence";
import { time } from "../entries/inputs";
import { isRead, keepLater } from "../catalog/keep-past";
import { liveItem, liveTwin, twinAsked } from "../catalog/live";
import { asPast, foodOf, pastOf, type Past } from "../catalog/past-read";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { SNAPSHOT_FIELDS } from "./choices";
import { COMPOUND_FIELDS } from "./compounds";
import { KIND_FIELDS } from "./kinds";
import { MICRO_FIELDS } from "./micros";
import {
  brandRows,
  foodRows,
  newBrand,
  newFood,
  newPack,
  packRows,
  type NewRows,
  type ValueSources,
} from "./new-rows";
import { isPackName } from "./pack-name";
import { OWN_FACTOR_FIELDS } from "./states";

/** The fields a food or a brand carries as estimates per 100: kinds and micros (his §224). */
const ESTIMATE_FIELDS = new Set<string>([
  ...KIND_FIELDS,
  ...MICRO_FIELDS,
  ...COMPOUND_FIELDS,
]);
import { ESTIMATE_CONFIDENCE } from "./meal";
import {
  mealCatalogs,
  readRecipeFamily,
  recipeName,
  type RecipeNameError,
} from "./recipes";
import { mealEstimateFits } from "./meal-estimate";

export type { ValueSources };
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

/**
 * Pure: a food's or a brand's label values to copy onto a new brand, each with its own source and
 * confidence (W-201): a copy is never «typed» unless what it copies was.
 */
export function labelCopy(
  rows: readonly {
    field: string;
    num: string | null;
    source: string;
    confidence: string;
  }[],
): { values: Partial<Record<FoodField, string>>; sources: ValueSources } {
  const values: Partial<Record<FoodField, string>> = {};
  const sources: ValueSources = {};
  for (const f of SNAPSHOT_FIELDS) {
    const r = rows.find((x) => x.field === f);
    if (!r || r.num === null) continue;
    values[f] = r.num;
    sources[f] = { source: r.source, confidence: r.confidence };
  }
  return { values, sources };
}

/** These things' rows, sent together with the verb's other writes. */
export async function addNew(w: Writer, things: readonly NewRows[]) {
  await w.addLater(
    catalogItems,
    things.map((x) => x.item),
  );
  await w.addLater(
    catalogValues,
    things.flatMap((x) => x.values),
  );
}

/** A live ingrediente of this name, asked. */
export const foodNamed = (w: Writer, name: string) =>
  twinAsked(w.db, w.owner, "food", name, isNull(catalogItems.parentId));

/** A new food with its unit (g or ml) and typed values; "taken" if a live food has the name. */
export const createFoodVerb = defineVerb({
  name: "createFood",
  input: newFood,
  write: async (w, f, given): Promise<{ id: string } | "taken"> => {
    // under the lock: of two of one name at once, the second finds the first's
    const { twin } = await w.underLock({ twin: foodNamed(w, f.name) });
    if (twin.length) return "taken";
    const id = given ?? crypto.randomUUID();
    await addNew(w, [foodRows(id, f)]);
    return { id };
  },
});

export function createFood(
  db: Db,
  owner: Owner,
  name: string,
  unit: "g" | "ml",
  values: Partial<Record<FoodField, string>>,
  /** Its barcode, when it came from one: a second scan finds it (`readFoodByBarcode`). */
  barcode: string | null = null,
  /** Values beyond the label's eight (micros, caffeine, package size), checked by the caller. */
  extra: Readonly<Record<string, string>> = {},
  /** Where each value read elsewhere comes from; one not named is typed (MOD-12). */
  sources?: ValueSources,
): Promise<{ id: string } | "taken"> {
  return call(db, owner, createFoodVerb, {
    name,
    unit,
    values,
    barcode,
    extra,
    ...(sources ? { sources } : {}),
  });
}

/**
 * A new product of a food (ADR-0055): its brand as its name, the values its
 * label gives (the others are the food's); "taken" if the food has a live
 * product with that name, "gone" if the food is not a live one of the owner. A value copied
 * from elsewhere names its source in `sources`; the others are typed (W-201). `barcode`: a code
 * that came with no size, so with no pack to hold it (`readFoodByBarcode` finds it here too).
 */
export const createProductVerb = defineVerb({
  name: "createProduct",
  input: newBrand.extend({ foodId: z.string() }),
  write: async (w, { foodId, ...b }, given) => {
    const { asked } = await w.underLock({ asked: brandAsked(w, foodId, b) });
    const [food] = asked;
    if (!food) return "gone" as const;
    if (food.twin) return "taken" as const;
    const id = given ?? crypto.randomUUID();
    const made = brandRows(id, foodId, b);
    await addNew(w, [made]);
    await keepBeside(w, food.past, made);
    return { id };
  },
});

/** The live food a marca goes on, with its live marca of that name and what was eaten of it, asked. */
export function brandAsked(
  w: Writer,
  foodId: string,
  { brand, values }: { brand: string; values: object },
) {
  const twin = alias(catalogItems, "twin");
  return w.db
    .select({
      twin: sql<string | null>`(select "twin"."id" from ${catalogItems} as "twin"
        where ${ownedBy(twin, w.owner)} and ${twin.catalog} = 'product'
          and ${twin.parentId} = ${foodId} and ${twin.deletedAt} is null
          and lower(${twin.name}) = lower(${brand}) limit 1)`,
      past: isRead(Object.keys(values))
        ? pastOf(w, [foodId])
        : sql<Past | null>`null::json`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.id, foodId),
        eq(catalogItems.catalog, "food"),
        isNull(catalogItems.deletedAt),
      ),
    );
}

/** A new marca moves its ingrediente's mean: what was eaten of it says what it said. */
export async function keepBeside(w: Writer, past: Past | null, made: NewRows) {
  if (!past) return;
  const says = made.values.filter((v) => v.num != null);
  await keepLater(w, asPast(past), [
    { table: "catalog_items", before: [], after: [made.item] },
    { table: "catalog_values", before: [], after: says },
  ]);
}

export function createProduct(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
  values: Partial<Record<FoodField, string>>,
  sources?: ValueSources,
  barcode?: string | null,
): Promise<{ id: string } | "taken" | "gone"> {
  return call(db, owner, createProductVerb, {
    foodId,
    brand,
    values,
    ...(sources ? { sources } : {}),
    ...(barcode ? { barcode } : {}),
  });
}

/**
 * «+» on a food's brands (his §197): a new product named `brand`, its label's values copied from
 * `fromId` — the most used brand, picked by the caller — when that is a live product of this food;
 * else only the food's. Each value keeps its source (W-201). Its price and its formats stay its
 * own (bought, scanned).
 */
export async function createProductFrom(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
  fromId: string | null,
): Promise<{ id: string } | "taken" | "gone"> {
  let copy: ReturnType<typeof labelCopy> = { values: {}, sources: {} };
  if (fromId) {
    const rows = await db
      .select({
        field: catalogValues.field,
        num: catalogValues.num,
        source: catalogValues.source,
        confidence: catalogValues.confidence,
      })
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
    copy = labelCopy(rows);
  }
  return createProduct(db, owner, foodId, brand, copy.values, copy.sources);
}

/** A kind's or micro's value before it was changed, to put it back (his §224: «Annulla»). */
export type EstimateBefore = {
  num: string | null;
  source: string | null;
  confidence: string | null;
};

/**
 * One kind, micro or compound per 100 of a live food or brand, typed in place (his §224): stored as yours
 * (source «typed», confidence 1); null removes it. On a brand it stays on that brand. On a stima,
 * any of its totals (W-56), as the estimate it is (0.6, MOD-12). Answers
 * what was there before, or "gone" / "field" when the item or the field is not one of these.
 */
export const setEstimateVerb = defineVerb({
  name: "setEstimate",
  input: z.object({
    itemId: z.string(),
    field: z.string(),
    num: z.string().nullable(),
    as: z.object({ source: z.string(), confidence: z.string() }).optional(),
  }),
  write: async (
    w,
    { itemId, field, num, as },
  ): Promise<EstimateBefore | "gone" | "field"> => {
    // a food's own factor per prep (Q-336 (a)): % kept, on the food only (its brands read it)
    const factor = OWN_FACTOR_FIELDS.includes(field);
    const at = and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field))!;
    const thing = w.db
      .select({
        catalog: catalogItems.catalog,
        past: pastOf(w, foodOf(w.owner, itemId)),
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.id, itemId),
          inArray(catalogItems.catalog, ["food", "product", ...mealCatalogs()]),
          isNull(catalogItems.deletedAt),
        ),
      );
    const was = w.db
      .select()
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, w.owner), at));
    const read = await w.underLock({ thing, was });
    const [[item], [old]] = [read.thing, read.was];
    const meal = !!item && mealCatalogs().includes(item.catalog);
    if (meal && !(await readRecipeFamily(w.db, w.owner)).mealEstimates.has(itemId))
      return "gone";
    if (
      meal
        ? !mealEstimateFits(field, Number(num ?? 0))
        : !ESTIMATE_FIELDS.has(field) && !factor
    )
      return "field";
    // sodium is read from the label's salt (micros.ts, the EU rule): a stored copy is never
    // read, so only its removal passes (Q-550 (a))
    if (field === "na" && num !== null) return "field";
    if (factor && num !== null && !(Number(num) > 0 && Number(num) <= 200))
      return "field";
    if (!item || (factor && !isLevelsRoot(item.catalog))) return "gone";
    const says = {
      ...{ num, source: "typed", confidence: "1" },
      ...(meal ? { confidence: ESTIMATE_CONFIDENCE } : {}),
      ...as,
    };
    // a number over a number: its row changed in place
    if (num !== null && old?.num != null)
      await w.changeLater(catalogValues, at, { ...says, unit: null });
    else {
      if (old) await w.dropLater(catalogValues, at);
      if (num !== null) await w.addLater(catalogValues, [{ itemId, field, ...says }]);
    }
    const key = { itemId, field };
    await keepLater(w, asPast(item.past), [
      {
        table: "catalog_values",
        before: [key],
        after: num === null ? [] : [{ ...key, ...says }],
      },
    ]);
    return {
      num: old?.num ?? null,
      source: old?.source ?? null,
      confidence: old?.confidence ?? null,
    };
  },
});

export function setEstimate(
  db: Db,
  owner: Owner,
  itemId: string,
  field: string,
  num: string | null,
  as?: { source: string; confidence: string },
): Promise<EstimateBefore | "gone" | "field"> {
  return call(db, owner, setEstimateVerb, { itemId, field, num, ...(as ? { as } : {}) });
}

/**
 * A pack's price typed in place (his Q-52 (a), §317: «alcune confezioni hanno prezzi diversi»):
 * stored as a purchase of that pack today, shop unnamed, source «manual» — so it is its latest
 * price beside any shop's (core/food/cost). Typed twice the same day, the second replaces the
 * first. Answers the price it replaced that day (for «Annulla»; null: none), or "gone" when the
 * pack is not a live one of the owner, or has no size.
 */
export const setPackPriceVerb = defineVerb({
  name: "setPackPrice",
  input: z.object({ formatId: z.string(), cents: z.number().finite(), day: isoDay }),
  write: async (
    w,
    { formatId, cents, day },
  ): Promise<{ before: number | null } | "gone"> => {
    const f = await liveItem(w.db, w.owner, formatId, "format");
    if (!f) return "gone";
    const vals = await w.db
      .select({
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
      })
      .from(catalogValues)
      .where(and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, formatId)));
    const size = vals.find((v) => v.field === "size")?.num;
    if (!size) return "gone";
    const unit = vals.find((v) => v.field === "unit")?.text ?? "g";
    const same = and(
      eq(priceObservations.formatId, formatId),
      eq(priceObservations.day, day),
      eq(priceObservations.shop, ""),
      eq(priceObservations.source, "manual"),
    )!;
    const [was] = await w.db
      .select({ cents: priceObservations.cents })
      .from(priceObservations)
      .where(and(ownedBy(priceObservations, w.owner), same))
      // two after a merge of packs: the last written, the price it was read at (W-245)
      .orderBy(desc(priceObservations.createdAt), desc(priceObservations.id));
    await w.drop(priceObservations, same);
    if (cents > 0)
      await w.add(priceObservations, [
        {
          formatId,
          shop: "",
          day,
          cents: Math.round(cents),
          packageQty: size,
          unit,
          source: "manual",
        },
      ]);
    return { before: was?.cents ?? null };
  },
});

export function setPackPrice(
  db: Db,
  owner: Owner,
  formatId: string,
  cents: number,
  day: string,
): Promise<{ before: number | null } | "gone"> {
  // not a number: no price written, the day's replaced (as `NaN > 0` did); ∞ still throws
  return call(db, owner, setPackPriceVerb, {
    formatId,
    cents: Number.isNaN(cents) ? 0 : cents,
    day,
  });
}

/**
 * A pack's size changed in place (his §221): its size and its name («750 g») together; false
 * when the format is not a live one of the owner, "name" when the name is not a weight (W-201) nor
 * the one it has.
 */
export const setPackSizeVerb = defineVerb({
  name: "setPackSize",
  input: z.object({ formatId: z.string(), size: z.string(), name: z.string() }),
  write: async (w, { formatId, size, name }): Promise<boolean | "name"> => {
    if (!isPackName(name)) {
      const was = await liveItem(w.db, w.owner, formatId, "format");
      if (was?.name !== name) return was ? "name" : false;
    }
    const [f] = await w.change(
      catalogItems,
      and(
        eq(catalogItems.id, formatId),
        eq(catalogItems.catalog, "format"),
        isNull(catalogItems.deletedAt),
      )!,
      { name },
    );
    if (!f) return false;
    await w.drop(
      catalogValues,
      and(eq(catalogValues.itemId, formatId), eq(catalogValues.field, "size"))!,
    );
    await w.add(catalogValues, [{ itemId: formatId, field: "size", num: size }]);
    return true;
  },
});

export function setPackSize(
  db: Db,
  owner: Owner,
  formatId: string,
  size: string,
  name: string,
): Promise<boolean | "name"> {
  return call(db, owner, setPackSizeVerb, { formatId, size, name });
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

type PackRefused = "taken" | "name";
/** Whether `createFormat` answers a pack: else no live brand, a size it has, a name not a weight. */
export const packMade = (r: string | null | PackRefused): r is string =>
  r !== null && r !== "taken" && r !== "name";

/**
 * A format of a product (ADR-0055, ADR-0060): its name («500 g»), its size in
 * the food's unit and its barcode; null when the product is not a live one, "name" when the name
 * is not a weight (W-201). A size it has is "taken", but for a barcode: the pack there answers its
 * id when it has that one, or none and takes it; another is never written over (door-3).
 */
export const createFormatVerb = defineVerb({
  name: "createFormat",
  input: newPack.extend({ productId: z.string() }),
  write: async (w, { productId, ...f }, given): Promise<string | null | PackRefused> => {
    const product = w.db
      .select({ id: catalogItems.id })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          eq(catalogItems.id, productId),
          eq(catalogItems.catalog, "product"),
          isNull(catalogItems.deletedAt),
        ),
      );
    const read = await w.underLock({
      product,
      pack: packAsked(w, eq(catalogItems.parentId, productId), f.name),
    });
    if (!read.product.length) return null;
    if (!isPackName(f.name)) return "name";
    const there = read.pack[0];
    if (there) return packTakes(w, there, f.barcode);
    const id = given ?? crypto.randomUUID();
    await addNew(w, [packRows(id, productId, f)]);
    return id;
  },
});

/** The live confezione of this name under `under`, with its code, asked. */
export const packAsked = (w: Writer, under: SQL, name: string) =>
  w.db
    .select({
      id: catalogItems.id,
      code: sql<string | null>`(select v.text from ${catalogValues} v
        where v.user_id = ${w.owner.id} and v.item_id = "catalog_items"."id"
          and v.field = 'barcode')`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.catalog, "format"),
        under,
        isNull(catalogItems.deletedAt),
        sql`lower(${catalogItems.name}) = lower(${name})`,
      ),
    )
    .limit(1);

/** One pack per size and brand (his §317): the one there answers its id when it has the code, or takes it. */
export async function packTakes(
  w: Writer,
  there: { id: string; code: string | null },
  barcode: string | null,
): Promise<string> {
  if (!barcode) return "taken";
  if (there.code !== null) return there.code === barcode ? there.id : "taken";
  await w.addLater(catalogValues, [
    { itemId: there.id, field: "barcode", text: barcode },
  ]);
  return there.id;
}

export function createFormat(
  db: Db,
  owner: Owner,
  productId: string,
  f: { name: string; unit: "g" | "ml"; size: string | null; barcode: string | null },
): Promise<string | null | PackRefused> {
  return call(db, owner, createFormatVerb, { productId, ...f });
}

/**
 * A pack split in two joined (FD-01, Q-99 (a), his W-23 «una confezione che ha valore
 * "confezione"»): a barcode that gave no size made a sizeless pack beside the sized one he
 * priced; the barcode moves onto the sized one and the sizeless one is deleted (at `at`). Refused
 * unless both are live packs of the same brand, the sizeless one has no size and no line or
 * price, and the sized one has a size and no barcode of its own.
 */
export const joinPackVerb = defineVerb({
  name: "joinPack",
  input: z.object({ sizelessId: z.string(), intoId: z.string(), at: time }),
  write: async (
    w,
    { sizelessId, intoId, at },
  ): Promise<"joined" | "gone" | "not twins" | "in use" | "has a barcode"> => {
    const owner = w.owner;
    const packs = await w.db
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
    const values = await w.db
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
    const [line] = await w.db
      .select({ id: entryLines.id })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.formatId, sizelessId)))
      .limit(1);
    const [price] = await w.db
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
    await w.change(
      catalogValues,
      and(eq(catalogValues.itemId, sizelessId), eq(catalogValues.field, "barcode"))!,
      { itemId: intoId },
    );
    await w.change(catalogItems, eq(catalogItems.id, sizelessId), { deletedAt: at });
    return "joined";
  },
});

export function joinPack(
  db: Db,
  owner: Owner,
  sizelessId: string,
  intoId: string,
): Promise<"joined" | "gone" | "not twins" | "in use" | "has a barcode"> {
  return call(db, owner, joinPackVerb, { sizelessId, intoId, at: new Date() });
}

/** The live product of a food with this brand (ignoring case), or null. */
export async function productByBrand(
  db: Db,
  owner: Owner,
  foodId: string,
  brand: string,
): Promise<string | null> {
  return liveTwin(db, owner, "product", brand, foodId);
}

/**
 * Marks a live food as an «assunzione» or not (FOOD-44, ADR-0060), with the dose
 * one tap logs and its name («capsula»): the three fields written again.
 */
export const setIntakeVerb = defineVerb({
  name: "setIntake",
  input: z.object({
    foodId: z.string(),
    intake: z.boolean(),
    dose: z.string().nullable(),
    doseName: z.string().nullable(),
  }),
  write: async (w, { foodId, ...i }): Promise<boolean> => {
    const food = await liveItem(w.db, w.owner, foodId, "food");
    if (!food) return false;
    await w.drop(
      catalogValues,
      and(
        eq(catalogValues.itemId, foodId),
        inArray(catalogValues.field, ["intake", "dose", "doseName"]),
      )!,
    );
    await w.add(catalogValues, [
      { itemId: foodId, field: "intake", bool: i.intake },
      ...(i.dose ? [{ itemId: foodId, field: "dose", num: i.dose }] : []),
      ...(i.doseName ? [{ itemId: foodId, field: "doseName", text: i.doseName }] : []),
    ]);
    return true;
  },
});

export function setIntake(
  db: Db,
  owner: Owner,
  foodId: string,
  i: { intake: boolean; dose: string | null; doseName: string | null },
): Promise<boolean> {
  return call(db, owner, setIntakeVerb, { foodId, ...i });
}
