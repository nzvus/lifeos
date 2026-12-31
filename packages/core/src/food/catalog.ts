/**
 * core/food/catalog.ts — the composer's choices read for an owner (V-04):
 * live foods and products, their values, their use in the last 90 days;
 * `choices.ts` makes them choices.
 *
 * The snapshot a line keeps (ADR-0007) is taken from here, on the server:
 * never from values a client sends.
 */
import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { itemValues } from "../catalog/item-values";
import { recentDays } from "../catalog/uses";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entries,
  entryLines,
  priceObservations,
} from "../db/schema";
import { addDays, localParts, type DayClock, type IsoDate } from "../engines/time";
import type { Use } from "../engines/standard";
import { readClock } from "../day/read";
import { levelOf, mealRoleAt, type MealRole, type RoleBounds } from "../kinds";
import { ownedBy, type Owner } from "../identity/owner";
import { entryRows } from "../read/rows";
import {
  FOOD_DRAWING_FIELDS,
  foodChoices,
  GUESS,
  isOffered,
  SNAPSHOT_FIELDS,
  prepsFood,
  USE_DAYS,
  type FoodChoice,
  weighed,
} from "./choices";
import { acrossBrands } from "./across-brands";
import { overBrands, type BrandChoice, type EstimateRow } from "./brands";
import { COMPOUND_FIELDS } from "./compounds";
import { EDIBLE_FIELD } from "./edible";
import { isTyped } from "./source";
import { eatenWith, NAME_FIELD, OWN_FACTOR_FIELDS, START_FIELD } from "./states";
import { INTAKE_FIELDS } from "./intake";
import { choicePrices, formatPrices, PRICE_FIELD } from "./cost";
import { FIBRE_TYPES, GRAMS_FIELD, KIND_FIELDS } from "./kinds";
import { ESTIMATE_CONFIDENCE } from "./meal";
import { typedMark } from "./typed-kinds";
import { MICRO_FIELDS } from "./micros";
import { WATER_FIELD } from "./water";

export { readRecipeChoices, savedEstimates } from "./recipe-choices";

const RECENT = 24;

/** A line with its entry: the join every count of a food's use makes. */
export const LINE_ENTRY = and(
  eq(entries.id, entryLines.entryId),
  eq(entries.userId, entryLines.userId),
);
/**
 * The entries whose lines count as a use: meals and «assunzioni» (FOOD-44: a coffee's last dose is
 * its last capsule), done, not trashed.
 */
export const USED_IN = and(
  inArray(entries.kind, ["meal", "intake"]),
  eq(entries.status, "done"),
  isNull(entries.deletedAt),
);

/** Each use's quantity with its meal's role from its local time (`mealRoleAt`), newest first. */
function recentUses(
  qty: readonly (string | null)[] | null,
  at: readonly (string | number | null)[] | null,
  clock: DayClock,
  bounds: RoleBounds,
): Use<MealRole>[] {
  return (qty ?? []).flatMap((q, i) => {
    const value = Number(q);
    if (q === null || !(value > 0)) return [];
    const t = at?.[i];
    const ctx =
      t === null || t === undefined
        ? null
        : mealRoleAt(
            localParts(new Date(Number(t) * 1000), clock.timeZone).minute,
            bounds,
          );
    return [{ value, ctx }];
  });
}

/**
 * Purchases newest first; two of a pack on one day: the last written first, the one `formatPrices`
 * keeps (W-245). The id only settles rows written in one go.
 */
const LAST_WRITTEN = [
  desc(priceObservations.day),
  desc(priceObservations.createdAt),
  desc(priceObservations.id),
];

/**
 * The owner's live foods and products as choices, with their use up to `today`; and, marked
 * `archived`, the archived foods some pasto still holds, so it reads and logs them whole. A list
 * that offers foods keeps `isOffered` alone (MOD-20, W-286 (2)).
 */
export async function readFoodChoices(
  db: Db,
  owner: Owner,
  today: IsoDate,
  days = USE_DAYS, // the days its uses count; the Library asks 30 (his §241 (k))
  known?: { clock: DayClock; roleBounds: RoleBounds }, // the page's clock row: no read (5e)
): Promise<FoodChoice[]> {
  const items = await db
    .select({
      id: catalogItems.id,
      catalog: catalogItems.catalog,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
      createdAt: catalogItems.createdAt,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, ["food", "product"]),
        isNull(catalogItems.deletedAt),
        // the outer row by its table: alone, «id» would be the part's own
        or(
          isNull(catalogItems.archivedAt),
          and(
            eq(catalogItems.catalog, "food"),
            sql`exists (select 1 from ${catalogParts} where ${catalogParts.userId} = ${owner.id}
              and ${catalogParts.partItemId} = ${sql.raw('"catalog_items"."id"')})`,
          ),
        ),
      ),
    )
    // Products keep the order they were made in: «the first inserted» breaks a tie (§130).
    .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id));
  if (items.length === 0) return [];
  // the uses count in the window; its whole life rides on the same read (MOD-20 «disusato»)
  const recently = sql`${entries.day} >= ${addDays(today, -days)}`;
  // two at one time: the last written first, by when its entry was made (never rewritten), then a
  // meal's own lines by their place; the id only settles entries written in one go (W-255)
  const newestFirst = sql`order by ${entries.day} desc, ${entries.startAt} desc nulls last, ${entries.createdAt} desc, ${entries.id} desc, ${entryLines.position} desc`;
  const [values, uses, prices] = await Promise.all([
    db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
        bool: catalogValues.bool,
        // the source only where it is read: a food's own factors (Q-331 (a)), a kind typed (Q-689 (a))
        source: sql<
          string | null
        >`case when ${catalogValues.field} like 'stato.%' or (split_part(${catalogValues.source}, ':', 1) = 'typed' and ${catalogValues.field} ~ '^(protein|carbs|fat|fibre)_') then ${catalogValues.source} when ${catalogValues.field} = 'kcal' and ${catalogValues.confidence} = ${ESTIMATE_CONFIDENCE}::numeric then ${GUESS} end`,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(
            catalogValues.itemId,
            items.map((i) => i.id),
          ),
          inArray(catalogValues.field, [
            ...INTAKE_FIELDS,
            ...COMPOUND_FIELDS,
            ...SNAPSHOT_FIELDS,
            ...KIND_FIELDS,
            FIBRE_TYPES,
            "unit",
            // its own price, typed in place (his §221)
            PRICE_FIELD,
            // the share eaten of what he weighs (FD-09)
            EDIBLE_FIELD,
            // the portion it was as a typed pasto (W-56)
            GRAMS_FIELD,
            ...FOOD_DRAWING_FIELDS,
            // its own factors per prep (Q-331 (a): FD-95 folded)
            ...OWN_FACTOR_FIELDS,
          ]),
        ),
      ),
    db
      .select({
        itemId: entryLines.itemId,
        productId: entryLines.productId,
        uses: sql<number>`(count(*) filter (where ${recently}))::int`,
        all: sql<number>`count(*)::int`,
        last: sql<string | null>`max(${entries.day})::text`,
        // the days of the preferito's window he logged it on (MOD-20, Q-313 (a))
        days: recentDays(today),
        lastQty: sql<
          string | null
        >`(array_agg(${entryLines.quantity}::text ${newestFirst}) filter (where ${recently}))[1]`,
        // The newest uses with their time, for the standard (MOD-51, Q-50 (a)): 24 rows cover
        // the last 8 of a role for anything eaten at more than one meal.
        recentQty: sql<
          (string | null)[]
        >`(array_agg(${entryLines.quantity}::text ${newestFirst}) filter (where ${recently}))[1:${RECENT}]`,
        recentAt: sql<
          (string | number | null)[]
        >`(array_agg(extract(epoch from ${entries.startAt})::bigint ${newestFirst}) filter (where ${recently}))[1:${RECENT}]`,
        // each one's day as a count of days: `acrossBrands` puts a use with no start in its day
        recentDay: sql<
          (string | number | null)[]
        >`(array_agg(${entries.day} - ${today}::date ${newestFirst}) filter (where ${recently}))[1:${RECENT}]`,
      })
      .from(entryLines)
      .innerJoin(entries, LINE_ENTRY)
      .where(and(ownedBy(entryLines, owner), USED_IN))
      .groupBy(entryLines.itemId, entryLines.productId)
      // level groups in a fixed order: `acrossBrands` keeps it for two uses at one time
      .orderBy(
        desc(sql`count(*) filter (where ${recently})`),
        asc(entryLines.itemId),
        asc(entryLines.productId),
      ),
    readChoicePrices(db, owner, today, items),
  ]);
  const { clock, roleBounds } = known ?? (await readClock(db, owner));
  const whole = acrossBrands(uses, RECENT);
  const rows = uses.flatMap(({ recentQty, recentAt, recentDay: _day, ...u }) => {
    if (u.itemId === null) return [];
    const all = u.productId === null ? whole.get(u.itemId) : undefined;
    if (all) whole.delete(u.itemId);
    return [
      {
        ...u,
        itemId: u.itemId,
        ...(all ? { lastQty: all.qty[0] ?? u.lastQty } : {}),
        // used only before the window: as never used there, as before its life was read
        ...(all
          ? { recent: recentUses(all.qty, all.at, clock, roleBounds) }
          : u.uses > 0
            ? { recent: recentUses(recentQty, recentAt, clock, roleBounds) }
            : {}),
      },
    ];
  });
  // a food logged only on its brands: its own row has no line, its «Di solito» has them all
  for (const [itemId, all] of whole)
    rows.push({
      itemId,
      productId: null,
      uses: 0,
      all: 0,
      last: null,
      days: null,
      lastQty: all.qty[0] ?? null,
      recent: recentUses(all.qty, all.at, clock, roleBounds),
    });
  return foodChoices(items, values, rows, prices);
}

/**
 * Each live food's and product's price per 100 on `today` (core/food/cost): the
 * price observations of their live formats, one narrow query.
 */
async function readChoicePrices(
  db: Db,
  owner: Owner,
  today: IsoDate,
  items: readonly { id: string; catalog: string; parentId: string | null }[],
): Promise<Map<string, string>> {
  const rows = await db
    .select({
      formatId: priceObservations.formatId,
      productId: catalogItems.parentId,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
      shop: priceObservations.shop,
      day: priceObservations.day,
      cents: priceObservations.cents,
      packageQty: priceObservations.packageQty,
    })
    .from(priceObservations)
    .innerJoin(
      catalogItems,
      and(
        eq(catalogItems.id, priceObservations.formatId),
        eq(catalogItems.userId, priceObservations.userId),
      ),
    )
    .where(and(ownedBy(priceObservations, owner), isNull(catalogItems.deletedAt)))
    .orderBy(...LAST_WRITTEN);
  if (rows.length === 0) return new Map();
  const formats = new Map(
    rows.flatMap((r) => (r.productId ? [[r.formatId, r.productId] as const] : [])),
  );
  const products = new Map(
    items.flatMap((i) =>
      levelOf(i.catalog) === 1 && i.parentId ? [[i.id, i.parentId] as const] : [],
    ),
  );
  const away = new Set(rows.flatMap((r) => (r.archived ? [r.formatId] : [])));
  return choicePrices(formatPrices(rows, today), formats, products, away);
}

export type FoodFormat = {
  productId: string;
  name: string;
  /** The package or piece size in the food's unit, when known. */
  size: string | null;
  /** Cents per 100 g/ml today (the median over shops of each one's latest), when priced. */
  centsPer100: string | null;
};

/**
 * A food's formats under its live products (ADR-0055, ADR-0060): name, size and
 * price per 100 today — «gnocchi 1 kg 1,00 €/kg · gnocchetti 500 g 1,60 €/kg».
 */
export async function readFoodFormats(
  db: Db,
  owner: Owner,
  foodId: string,
  today: IsoDate,
): Promise<FoodFormat[]> {
  const products = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "product"),
        eq(catalogItems.parentId, foodId),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    );
  if (products.length === 0) return [];
  const formats = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      productId: catalogItems.parentId,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "format"),
        inArray(
          catalogItems.parentId,
          products.map((p) => p.id),
        ),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    )
    // in the order made, as `readPacks` (W-245)
    .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id));
  if (formats.length === 0) return [];
  const ids = formats.map((f) => f.id);
  const [sizes, obs] = await Promise.all([
    db
      .select({ itemId: catalogValues.itemId, num: catalogValues.num })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, ids),
          eq(catalogValues.field, "size"),
        ),
      ),
    purchasesOf(db, owner, ids),
  ]);
  const prices = formatPrices(obs, today);
  const size = new Map(sizes.map((x) => [x.itemId, x.num]));
  return formats.map((f) => ({
    productId: f.productId!,
    name: f.name,
    size: size.get(f.id) ?? null,
    centsPer100: prices.get(f.id)?.toFixed(2) ?? null,
  }));
}

/** These packs' purchases, in the order `formatPrices` reads them (core/food/cost). */
export const purchasesOf = (db: Db, owner: Owner, ids: readonly string[]) =>
  db
    .select({
      formatId: priceObservations.formatId,
      shop: priceObservations.shop,
      day: priceObservations.day,
      cents: priceObservations.cents,
      packageQty: priceObservations.packageQty,
    })
    .from(priceObservations)
    .where(
      and(
        ownedBy(priceObservations, owner),
        inArray(priceObservations.formatId, [...ids]),
      ),
    )
    .orderBy(...LAST_WRITTEN);

export type Pack = {
  id: string;
  name: string;
  size: number | null;
  /** The whole pack's price in cents on `day` (his Q-52 (a)): its latest per shop, the median. */
  cents?: number | null;
  /** Its barcode, when it has one (FD-03: a barcode belongs to the formato). */
  code?: string;
  /** Its own values per 100 where its label differs from its brand's (FD-01, Q-153 (a)). */
  values?: Record<string, number>;
};

/**
 * Every live format by its product (ADR-0060), in one read for the Library's boxes: a brand's
 * packs («500 g», «1 kg»; his §217 «grammi», §221), each with its size when known.
 */
/** A pack's own facts, not label values: its size, its code, how it is packed. */
const PACK_FACTS = new Set(["size", "barcode", "shape", "unit", "description", "origin"]);

export async function readPacks(
  db: Db,
  owner: Owner,
  /** With a day, each pack's price on it too. */
  day?: IsoDate,
): Promise<Map<string, Pack[]>> {
  const rows = await db
    .select({
      id: catalogItems.id,
      productId: catalogItems.parentId,
      name: catalogItems.name,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "format"),
        isNull(catalogItems.deletedAt),
        // an archived confezione is out of every choice (MOD-20, Q-463 (M1))
        isNull(catalogItems.archivedAt),
      ),
    )
    // in the order made, as the brands: «the first inserted» breaks a tie (§130, Q-302 (a))
    .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id));
  if (rows.length === 0) return new Map();
  // its size, its barcode and its own label's numbers in one read (W-40; FD-01, FD-03)
  const vals = await itemValues(
    db,
    owner,
    rows.map((r) => r.id),
  );
  const size = new Map(
    vals
      .filter((x) => x.field === "size")
      .map((x) => [x.itemId, x.num === null ? null : Number(x.num)]),
  );
  const own = new Map<string, Record<string, number>>();
  for (const x of vals)
    if (!PACK_FACTS.has(x.field) && x.num !== null && Number.isFinite(Number(x.num)))
      own.set(x.itemId, { ...own.get(x.itemId), [x.field]: Number(x.num) });
  const code = new Map(
    vals.flatMap((x) =>
      x.field === "barcode" && (x.text ?? x.num)
        ? [[x.itemId, String(x.text ?? x.num)]]
        : [],
    ),
  );
  const per100 = day
    ? formatPrices(
        await purchasesOf(
          db,
          owner,
          rows.map((r) => r.id),
        ),
        day,
      )
    : null;
  const by = new Map<string, Pack[]>();
  for (const r of rows)
    if (r.productId) {
      const n = size.get(r.id) ?? null;
      const p = per100?.get(r.id);
      by.set(r.productId, [
        ...(by.get(r.productId) ?? []),
        {
          id: r.id,
          name: r.name,
          size: n,
          ...(code.get(r.id) ? { code: code.get(r.id)! } : {}),
          ...(own.get(r.id) ? { values: own.get(r.id)! } : {}),
          ...(per100
            ? { cents: p && n ? Math.round(p.times(n).div(100).toNumber()) : null }
            : {}),
        },
      ]);
    }
  return by;
}

/** The fields a food reads from its brands (ADR-0068): every number of a kind, micro or compound. */
export const OVER_BRANDS: ReadonlySet<string> = new Set([
  ...KIND_FIELDS,
  ...MICRO_FIELDS,
  ...COMPOUND_FIELDS,
]);

/**
 * The estimate rows of some items, the fields asked (kinds, micros…), with their source; a food
 * with live brands reads their values (ADR-0068, `overBrands`). The brands, their food and their
 * uses (the weight) come from `choices`, the page's own (`readFoodChoices`): no new read, no
 * second test in the statement (floors: on his Today either cost 1–2 ms on 8,6).
 */
async function estimateRows(
  db: Db,
  owner: Owner,
  itemIds: readonly string[],
  fields: readonly string[],
  choices: readonly BrandChoice[],
) {
  if (itemIds.length === 0) return estimatesFrom([], itemIds, choices);
  const food = brandFoods(new Set(itemIds), choices);
  const rows = await db
    .select({
      itemId: catalogValues.itemId,
      field: catalogValues.field,
      num: catalogValues.num,
      text: catalogValues.text,
      source: catalogValues.source,
      name: catalogItems.name,
    })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, owner),
        inArray(catalogValues.itemId, [...new Set([...itemIds, ...food.keys()])]),
        inArray(catalogValues.field, [...fields]),
      ),
    );
  return estimatesFrom(rows, itemIds, choices);
}

/** The asked foods' brands among the choices, each with its food. */
const brandFoods = (asked: ReadonlySet<string>, choices: readonly BrandChoice[]) =>
  new Map(
    choices.flatMap((c) =>
      c.productId && c.foodId && asked.has(c.foodId)
        ? [[c.productId, c.foodId] as const]
        : [],
    ),
  );

/** The estimates the rows of `estimateRows` give (also `catalog/keep-past.ts`'s own read of them). Pure. */
export function estimatesFrom(
  rows: readonly {
    itemId: string;
    field: string;
    num: string | null;
    text: string | null;
    source: string;
    name: string;
  }[],
  itemIds: readonly string[],
  choices: readonly BrandChoice[],
) {
  const asked = new Set(itemIds);
  const food = brandFoods(asked, choices);
  const text = new Set([FIBRE_TYPES, "group", START_FIELD]);
  const est: EstimateRow[] = rows.map((r) => ({
    itemId: r.itemId,
    field: r.field,
    value: (text.has(r.field) ? r.text : r.num) || null,
    source: r.source,
    parentId: food.get(r.itemId) ?? null,
  }));
  const names = new Map(rows.map((r) => [r.itemId, r.name]));
  const uses = new Map(
    choices.flatMap((c) => (c.productId ? [[c.productId, c.uses] as const] : [])),
  );
  const both = overBrands(est, [...asked], OVER_BRANDS, uses);
  // the kinds typed by hand (Q-689 (a)): the item's own, or a mean whose brands all typed it
  const kinds = new Set(KIND_FIELDS);
  if (est.some((r) => isTyped(r.source) && kinds.has(r.field))) {
    const read = new Set(
      est.flatMap((r) =>
        r.parentId && !isTyped(r.source) ? [r.parentId + r.field] : [],
      ),
    );
    for (const [id, from] of both.sources) {
      const hand = KIND_FIELDS.filter(
        (f) => isTyped(from[f]) || (from[f]?.startsWith("brands:") && !read.has(id + f)),
      );
      Object.assign(both.values.get(id) ?? {}, typedMark(hand));
    }
  }
  return { ...both, names };
}

/** Every food and marca out of the trash, the archived too, by id. */
export async function readFoodIds(db: Db, owner: Owner): Promise<string[]> {
  const rows = await db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, ["food", "product"]),
        isNull(catalogItems.deletedAt),
      ),
    )
    .orderBy(catalogItems.id);
  return rows.map((r) => r.id);
}

/** The fields a food's estimates are read from (`readFoodEstimates`). */
export const ESTIMATE_FIELDS: readonly string[] = [
  ...KIND_FIELDS,
  FIBRE_TYPES,
  ...MICRO_FIELDS,
  ...COMPOUND_FIELDS,
  // the share eaten of what he weighs, so a line's estimates are per 100 g weighed (FD-09)
  EDIBLE_FIELD,
  // the water in the food, for the day's (FD-71)
  WATER_FIELD,
  // The food's group, for a meal's variety (E7 FOOD v2).
  "group",
  // how the food is bought, his own (W-141 M2)
  START_FIELD,
  // its own factors per prep, for a line's saved preps (Q-331 (a), Q-332 (a))
  ...OWN_FACTOR_FIELDS,
];

/**
 * The estimates of these foods (core/food/kinds and micros) and their compounds, by food: for the
 * lines of a day. A food with brands reads their values (ADR-0068), from the page's `choices`.
 */
export async function readFoodEstimates(
  db: Db,
  owner: Owner,
  itemIds: readonly string[],
  /** The page's choices: each brand, its food and its uses (ADR-0068). */
  choices: readonly BrandChoice[],
): Promise<Map<string, Record<string, string>>> {
  const { values: out, names } = await estimateRows(
    db,
    owner,
    itemIds,
    ESTIMATE_FIELDS,
    choices,
  );
  // the food's name, for the factors a study measured on that very food (Q-449 (a)): no new read
  for (const [id, v] of out) {
    v[NAME_FIELD] = names.get(id)!;
    // given to many readers and changed by none: `frozenText` remembers it
    Object.freeze(v);
  }
  return out;
}

/**
 * What `foodWater` reads of these foods and marche, alone: for the device's water box and the
 * pages that hold no estimates. The same litres as with `readFoodEstimates`' (`water.db.test.ts`).
 */
export async function readFoodWater(
  db: Db,
  owner: Owner,
  itemIds: readonly string[],
): Promise<Map<string, Record<string, string>>> {
  const fields = [WATER_FIELD, EDIBLE_FIELD, "group"];
  return (await estimateRows(db, owner, itemIds, fields, [])).values;
}

/** The label's numbers: where each comes from is read only for a box that is open (MOD-12). */
export const LABEL_FIELDS: readonly string[] = SNAPSHOT_FIELDS.filter(
  (f) => f !== "nova",
);

/**
 * Where each kind's and micro's number comes from, by item and field (his §224): the source the
 * value was stored with («typed», «off», «ciqual»…), for the food's box to say beside it; a food's
 * field read from its brands: the brand's, or «brands:n» (ADR-0068).
 */
export async function readEstimateSources(
  db: Db,
  owner: Owner,
  itemIds: readonly string[],
  choices: readonly BrandChoice[],
  fields: readonly string[] = [...KIND_FIELDS, ...MICRO_FIELDS],
): Promise<Map<string, Record<string, string>>> {
  const { sources } = await estimateRows(db, owner, itemIds, fields, choices);
  return sources;
}

/**
 * Each «assunzione» by the day since `since`, its times counted from the door's rows (PAT-114);
 * the dock (PAT-99) ranks its guesses by its uses, and its usual times a day by its days.
 */
export async function readIntakeDays(
  db: Db,
  owner: Owner,
  since: IsoDate,
): Promise<{ itemId: string; day: IsoDate; n: number }[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: ["intake"],
    frame: { from: since },
    fields: [],
    only: { status: ["done"] },
    lines: { fields: [], columns: ["itemId"] },
    columns: ["day", "lines"],
  });
  const by = new Map<string, { itemId: string; day: IsoDate; n: number }>();
  for (const { day, lines } of rows)
    for (const { itemId } of lines) {
      if (!itemId) continue;
      const was = by.get(`${itemId} ${day}`);
      if (was) was.n += 1;
      else by.set(`${itemId} ${day}`, { itemId, day, n: 1 });
    }
  return [...by.values()];
}

/**
 * A choice's values per 100 on one of its packs: the pack's own label over the brand's (FD-01)
 * and the pack's own price when it has purchases (FD-82); with no pack, the choice's own.
 */
export function packed(
  c: Pick<FoodChoice, "per100">,
  pack?: Pick<Pack, "values">,
  price?: { toFixed: (digits: number) => string },
): Record<string, string> {
  const per100: Record<string, string> = { ...c.per100 };
  for (const [f, v] of Object.entries(pack?.values ?? {})) per100[f] = String(v);
  if (pack && price) per100[PRICE_FIELD] = price.toFixed(2);
  return per100;
}

/**
 * A logged line moved to another brand and pack of its food (Q-238 (a), his W-50 «modificare le
 * marche e le confezioni… per i cibi inseriti nella timeline»): what the line becomes — its ids, the
 * name and unit of the choice, and the snapshot it carries from now (ADR-0007): the choice's values
 * per 100 as weighed (FD-09), the pack's own label values over them (FD-01) and the pack's own price
 * on `day` when it has purchases (FD-82); else the brand's. `stati` (Q-332 (a)): the values as
 * eaten after them, each prep a number of the line; null: as weighed (FD-09), as before the preps.
 * Null when the key or pack is not his live one, a pack is named without its brand, or the chain
 * does not allow the pick on this food.
 */
export async function lineOnBrand(
  db: Db,
  owner: Owner,
  day: IsoDate,
  key: string,
  format: string | null,
  preps: readonly string[] | null = null,
): Promise<{
  itemId: string;
  productId: string | null;
  formatId: string | null;
  name: string;
  unit: string;
  per100: Record<string, string>;
} | null> {
  const choices = await readFoodChoices(db, owner, day);
  const c = choices.find((x) => x.key === key && isOffered(x));
  if (!c || !c.foodId) return null;
  const food = choices.find((x) => x.key === c.foodId);
  let per100: Record<string, string> = { ...c.per100 };
  if (format !== null) {
    if (!c.productId) return null;
    const pack = (await readPacks(db, owner))
      .get(c.productId)
      ?.find((p) => p.id === format);
    if (!pack) return null;
    per100 = packed(
      c,
      pack,
      formatPrices(await purchasesOf(db, owner, [format]), day).get(format),
    );
  }
  const eaten = preps === null ? null : eatenWith(per100, prepsFood(c, food), preps);
  if (preps !== null && !eaten) return null;
  return {
    itemId: c.foodId,
    productId: c.productId,
    formatId: format,
    name: c.name,
    unit: c.unit,
    per100: eaten ?? weighed({ per100, ...(c.edible ? { edible: c.edible } : {}) }),
  };
}
