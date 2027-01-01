/**
 * core/food/foods-asked.ts — the reads behind the foods' choices and their packs, asked and not sent
 * (`…Asked`), and what their rows say (`…From`): one maker for the readers that send them one by one
 * (`catalog.ts`, each kept until its own rows are written) and for a verb, that sends them together
 * (`foodParts`, db/together.ts; W-280 (5)).
 */
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { itemValuesAsked } from "../catalog/item-values";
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
import { levelOf, mealRoleAt, type MealRole, type RoleBounds } from "../kinds";
import { ownedBy, type Owner } from "../identity/owner";
import { among } from "../plans/items";
import {
  FOOD_DRAWING_FIELDS,
  foodChoices,
  GUESS,
  SNAPSHOT_FIELDS,
  USE_DAYS,
  type FoodChoice,
} from "./choices";
import { acrossBrands } from "./across-brands";
import { COMPOUND_FIELDS } from "./compounds";
import { COOKED_WEIGHT } from "./cooked-source";
import { EDIBLE_FIELD } from "./edible";
import { OWN_FACTOR_FIELDS } from "./states";
import { INTAKE_FIELDS } from "./intake";
import { choicePrices, formatPrices, PRICE_FIELD } from "./cost";
import { FIBRE_TYPES, GRAMS_FIELD, KIND_FIELDS } from "./kinds";
import { ESTIMATE_CONFIDENCE } from "./meal";

/** Things by id, or by a select of ids. */
export type Ids = readonly string[] | SQLWrapper;
/** What an `…Asked` answers. */
export type Rows<F extends (...a: never[]) => PromiseLike<unknown>> = Awaited<
  ReturnType<F>
>;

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
export const LAST_WRITTEN = [
  desc(priceObservations.day),
  desc(priceObservations.createdAt),
  desc(priceObservations.id),
];

/** The live foods and products, and the archived foods some pasto still holds. */
const offered = (owner: Owner) =>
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
  );

/** `readFoodChoices`' items, asked; here and below `only`: some alone. */
export const foodItemsAsked = (db: Db, owner: Owner, only?: SQL) =>
  db
    .select({
      id: catalogItems.id,
      catalog: catalogItems.catalog,
      name: catalogItems.name,
      parentId: catalogItems.parentId,
      createdAt: catalogItems.createdAt,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
    })
    .from(catalogItems)
    .where(and(offered(owner), only))
    // Products keep the order they were made in: «the first inserted» breaks a tie (§130).
    .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id));

/** A value of a thing, as the choices read it. */
export const VALUE = {
  itemId: catalogValues.itemId,
  field: catalogValues.field,
  num: catalogValues.num,
  text: catalogValues.text,
  bool: catalogValues.bool,
};
/** Their values. */
export const foodValuesAsked = (db: Db, owner: Owner, ids: Ids) =>
  db
    .select({
      ...VALUE,
      // the source only where it is read: a food's own factors (Q-331 (a)), a kind typed (Q-689 (a))
      source: sql<
        string | null
      >`case when ${catalogValues.field} like 'stato.%' or (split_part(${catalogValues.source}, ':', 1) = 'typed' and ${catalogValues.field} ~ '^(protein|carbs|fat|fibre)_') then ${catalogValues.source} when ${catalogValues.field} = 'kcal' and ${catalogValues.confidence} = ${ESTIMATE_CONFIDENCE}::numeric then ${GUESS} end`,
    })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        among(catalogValues.itemId, ids),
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
          // the weight of the dish it is, once cooked (W-286 (2b))
          COOKED_WEIGHT,
          ...FOOD_DRAWING_FIELDS,
          // its own factors per prep (Q-331 (a): FD-95 folded)
          ...OWN_FACTOR_FIELDS,
        ]),
      ),
    );

/** Every food's uses by its brand up to `today`, counted in the last `days`. */
export function foodUsesAsked(
  db: Db,
  owner: Owner,
  today: IsoDate,
  days = USE_DAYS,
  only?: SQL,
) {
  // the uses count in the window; its whole life rides on the same read (MOD-20 «disusato»)
  const recently = sql`${entries.day} >= ${addDays(today, -days)}`;
  // two at one time: the last written first, by when its entry was made (never rewritten), then a
  // meal's own lines by their place; the id only settles entries written in one go (W-255)
  const newestFirst = sql`order by ${entries.day} desc, ${entries.startAt} desc nulls last, ${entries.createdAt} desc, ${entries.id} desc, ${entryLines.position} desc`;
  return (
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
      .where(and(ownedBy(entryLines, owner), USED_IN, only))
      .groupBy(entryLines.itemId, entryLines.productId)
      // level groups in a fixed order: `acrossBrands` keeps it for two uses at one time
      .orderBy(
        desc(sql`count(*) filter (where ${recently})`),
        asc(entryLines.itemId),
        asc(entryLines.productId),
      )
  );
}

/** The purchases of every format out of the Cestino, in the order `formatPrices` reads them. */
export function choicePricesAsked(db: Db, owner: Owner, only?: SQL) {
  return db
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
    .where(and(ownedBy(priceObservations, owner), isNull(catalogItems.deletedAt), only))
    .orderBy(...LAST_WRITTEN);
}

/** What those four say: the choices. */
export function choicesFrom(
  items: Rows<typeof foodItemsAsked>,
  values: Rows<typeof foodValuesAsked>,
  uses: Rows<typeof foodUsesAsked>,
  bought: Rows<typeof choicePricesAsked>,
  today: IsoDate,
  { clock, roleBounds }: { clock: DayClock; roleBounds: RoleBounds },
): FoodChoice[] {
  if (items.length === 0) return [];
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
  return foodChoices(items, values, rows, pricesFrom(bought, today, items));
}

/** Each live food's and product's price per 100 on `today` (core/food/cost), from its formats'. */
function pricesFrom(
  rows: Rows<typeof choicePricesAsked>,
  today: IsoDate,
  items: readonly { id: string; catalog: string; parentId: string | null }[],
): Map<string, string> {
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

/** The live formats, asked: an archived confezione is out of every choice (MOD-20, Q-463 (M1)). */
const livePacks = (owner: Owner) =>
  and(
    ownedBy(catalogItems, owner),
    eq(catalogItems.catalog, "format"),
    isNull(catalogItems.deletedAt),
    isNull(catalogItems.archivedAt),
  );
export const packsAsked = (db: Db, owner: Owner, only?: SQL) =>
  db
    .select({
      id: catalogItems.id,
      productId: catalogItems.parentId,
      name: catalogItems.name,
    })
    .from(catalogItems)
    .where(and(livePacks(owner), only))
    // in the order made, as the brands: «the first inserted» breaks a tie (§130, Q-302 (a))
    .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id));

/** A pack's own facts, not label values: its size, its code, how it is packed. */
const PACK_FACTS = new Set(["size", "barcode", "shape", "unit", "description", "origin"]);

/** The packs by their product; `per100`: their prices on a day, when asked. */
export function packsFrom(
  rows: Rows<typeof packsAsked>,
  vals: Rows<typeof itemValuesAsked>,
  per100: ReturnType<typeof formatPrices> | null = null,
): Map<string, Pack[]> {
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

/** Each pack's lines in his meals and intakes, asked, as `foodUsesAsked` counts a brand's. */
export const packUsesAsked = (
  db: Db,
  owner: Owner,
  today: IsoDate,
  days = USE_DAYS,
  only?: SQL,
) =>
  db
    .select({
      formatId: entryLines.formatId,
      uses: sql<number>`(count(*) filter (where ${entries.day} >= ${addDays(today, -days)}))::int`,
      all: sql<number>`count(*)::int`,
    })
    .from(entryLines)
    .innerJoin(entries, LINE_ENTRY)
    .where(and(ownedBy(entryLines, owner), isNotNull(entryLines.formatId), USED_IN, only))
    .groupBy(entryLines.formatId);

/**
 * All that lines of these foods, and of what these pasti hold at any depth (MOD-23), read to be
 * written on `day`, for one statement (`together`, with `names`): the choices of those foods alone,
 * their packs, what each costs. A food's choice reads its own rows and its brands', no other food's,
 * so it is the one of the whole list; the rest of the list is not read.
 */
export function foodParts(db: Db, owner: Owner, day: IsoDate, of: readonly string[]) {
  const due = sql`(select id from due)`;
  const idsOf = (its: SQL | undefined) =>
    db.select({ id: catalogItems.id }).from(catalogItems).where(its);
  const brands = idsOf(
    and(ownedBy(catalogItems, owner), inArray(catalogItems.parentId, due)),
  );
  const foods = or(inArray(catalogItems.id, due), inArray(catalogItems.parentId, due));
  const theirs = inArray(catalogItems.parentId, brands);
  const packs = idsOf(and(livePacks(owner), theirs));
  return {
    names: [
      sql`due(id) as (
        select id from ${catalogItems}
          where ${ownedBy(catalogItems, owner)} and ${inArray(catalogItems.id, [...of])}
        union select part_item_id from ${catalogParts} join due on due.id = item_id
          where ${ownedBy(catalogParts, owner)})`,
    ],
    parts: {
      foods: foodItemsAsked(db, owner, foods),
      foodValues: foodValuesAsked(db, owner, idsOf(and(offered(owner), foods))),
      foodUses: foodUsesAsked(db, owner, day, USE_DAYS, inArray(entryLines.itemId, due)),
      bought: choicePricesAsked(db, owner, theirs),
      packs: packsAsked(db, owner, theirs),
      packValues: itemValuesAsked(db, owner, packs),
      packUses: packUsesAsked(
        db,
        owner,
        day,
        USE_DAYS,
        inArray(entryLines.formatId, packs),
      ),
    },
  };
}
