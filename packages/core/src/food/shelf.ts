/**
 * core/food/shelf.ts — his saved meals as «Nell'Elenco» reads and writes them (`to-library.ts`):
 * every live one with its lines, values and ricette, asked as parts of the verb's one read, then
 * held here as its writes leave them. Those wait for the verb's end (`Writer.addLater`), so what is
 * read after one comes from here, never from the database.
 */
import { and, asc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type { Answers } from "../db/together";
import { catalogItems, catalogParts, catalogValues, entryLines } from "../db/schema";
import type { Sources } from "../entries/line-sources";
import { ownedBy } from "../identity/owner";
import { expandParts, type FamilyItem, type Part } from "../catalog/family";
import { storedBrand } from "../catalog/offered";
import { WAY_FIELD } from "../kinds/object-types";
import { levelOf } from "../kinds/traits";
import type { Writer } from "../verbs/writer";
import { ESTIMATE_CONFIDENCE } from "./meal";
import { isMealEstimateField, MEAL_ESTIMATE_FIELDS } from "./meal-estimate";
import { ESTIMATE_MARK, mealCatalogs } from "./recipes";
import { wayLabels, type NamedWay } from "./ways";

/** A stima's totals, by field. */
type Totals = Readonly<Record<string, string>>;
export const round = (n: number) => String(+n.toFixed(4));
/** A line by its food and marca. */
export const nameOn = (p: Part) => p.partItemId + ":" + storedBrand(p);

/** Every live meal, each ricetta too: its item, lines and values, its foods' names, its marche still offered. */
export function mealsAsked({ db, owner }: Writer, id: string) {
  const live = and(
    ownedBy(catalogItems, owner),
    inArray(catalogItems.catalog, mealCatalogs()),
    isNull(catalogItems.deletedAt),
  );
  const meals = db.select({ id: catalogItems.id }).from(catalogItems).where(live);
  const inMeals = and(ownedBy(catalogParts, owner), inArray(catalogParts.itemId, meals));
  return {
    meals: db
      .select({
        id: catalogItems.id,
        parentId: catalogItems.parentId,
        catalog: catalogItems.catalog,
        name: catalogItems.name,
        archivedAt: catalogItems.archivedAt,
      })
      .from(catalogItems)
      .where(live)
      .orderBy(asc(catalogItems.createdAt), asc(catalogItems.id)),
    parts: db
      .select({
        itemId: catalogParts.itemId,
        partItemId: catalogParts.partItemId,
        quantity: catalogParts.quantity,
        unit: catalogParts.unit,
        defaults: catalogParts.defaults,
      })
      .from(catalogParts)
      .where(inMeals)
      .orderBy(asc(catalogParts.position)),
    values: db
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        num: catalogValues.num,
        text: catalogValues.text,
        bool: catalogValues.bool,
        unit: catalogValues.unit,
        source: catalogValues.source,
        confidence: catalogValues.confidence,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, meals),
          inArray(catalogValues.field, [
            WAY_FIELD,
            ESTIMATE_MARK,
            ...MEAL_ESTIMATE_FIELDS,
          ]),
        ),
      ),
    // the voce's too, which a meal may hold once written
    foods: db
      .select({ id: catalogItems.id, name: catalogItems.name })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          or(
            inArray(
              catalogItems.id,
              db
                .select({ id: catalogParts.partItemId })
                .from(catalogParts)
                .where(inMeals),
            ),
            inArray(
              catalogItems.id,
              db
                .select({ id: entryLines.itemId })
                .from(entryLines)
                .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id))),
            ),
          ),
        ),
      ),
    brands: db
      .select({ id: catalogItems.id, foodId: catalogItems.parentId })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          eq(catalogItems.catalog, "product"),
          inArray(
            sql`${catalogItems.id}::text`,
            db
              .select({ id: sql`${catalogParts.defaults}->>'preferredProduct'` })
              .from(catalogParts)
              .where(inMeals),
          ),
          isNull(catalogItems.deletedAt),
          isNull(catalogItems.archivedAt),
        ),
      ),
  };
}

type Meals = Answers<ReturnType<typeof mealsAsked>>;
type Value = Meals["values"][number];

/** His saved meals as this verb's writes leave them: each write is noted here as it is asked. */
export type Shelf = {
  w: Writer;
  family: Map<string, FamilyItem & { archived: boolean }>;
  /** Each meal's lines as stored, a stima's too. */
  lines: Map<string, readonly Part[]>;
  values: Map<string, readonly Value[]>;
  /** The names of the foods they hold, and of the voce's. */
  foods: ReadonlyMap<string, string>;
  /** Whether a line's marca is offered still. */
  offers: (p: Part) => boolean;
  /** The stime among them. */
  mealEstimates: { has: (id: string) => boolean };
  /** A meal's lines, a held meal left as a line; null for a food or a stima (`expandParts`). */
  partsOf: (id: string) => readonly Part[] | null;
};

export function shelfOf(w: Writer, read: Meals): Shelf {
  const family = new Map(
    read.meals.map(({ archivedAt, ...i }) => [i.id, { ...i, archived: !!archivedAt }]),
  );
  const lines = new Map<string, Part[]>();
  for (const { itemId, ...p } of read.parts)
    lines.set(itemId, [...(lines.get(itemId) ?? []), p]);
  const values = new Map<string, readonly Value[]>();
  for (const v of read.values) values.set(v.itemId, [...(values.get(v.itemId) ?? []), v]);
  const offered = new Set(read.brands.map((b) => b.foodId + ":" + b.id));
  const mealEstimates = {
    has: (id: string) =>
      !!values.get(id)?.some((v) => v.field === ESTIMATE_MARK && v.bool),
  };
  return {
    ...{ w, family, lines, values, mealEstimates },
    foods: new Map(read.foods.map((f) => [f.id, f.name])),
    offers: (p) => storedBrand(p) === null || offered.has(nameOn(p)),
    partsOf: (id) =>
      family.has(id) && !mealEstimates.has(id) ? (lines.get(id) ?? []) : null,
  };
}

/** His saved meal of this name, any case; null: none. */
export const mealNamed = ({ family }: Shelf, name: string) =>
  [...family.values()].find(
    (i) => levelOf(i.catalog) === 0 && i.name!.toLowerCase() === name.toLowerCase(),
  )?.id ?? null;

/** A saved meal's estimate values, null when it is a meal of foods. */
export function savedTotals({ values }: Shelf, id: string) {
  const kept = values.get(id) ?? [];
  if (!kept.some((v) => v.field === ESTIMATE_MARK)) return null;
  return Object.fromEntries(
    kept.flatMap(({ field, num }) =>
      isMealEstimateField(field) ? [[field, round(Number(num))]] : [],
    ),
  );
}

/** A new meal of these lines and values, a dish or a ricetta under one; answers its id. */
export async function addMeal(
  s: Shelf,
  item: { name: string; catalog?: string; parentId?: string; basedOnId?: string },
  given: string | null,
  lines: readonly Part[],
  valuesOf: (id: string) => readonly Value[] = () => [],
): Promise<string> {
  const row = { id: given ?? crypto.randomUUID(), catalog: "recipe", ...item };
  await s.w.addLater(catalogItems, [row]);
  s.family.set(row.id, { parentId: null, ...row, archived: false });
  await addValues(s, row.id, valuesOf(row.id));
  await addLines(s, row.id, lines);
  return row.id;
}
async function addValues(s: Shelf, id: string, rows: readonly Value[]) {
  await s.w.addLater(catalogValues, [...rows]);
  s.values.set(id, [...(s.values.get(id) ?? []), ...rows]);
}
async function addLines(s: Shelf, id: string, parts: readonly Part[]) {
  const rows = parts.map((p) => ({ ...p, quantity: p.quantity && asStored(p.quantity) }));
  await s.w.addLater(
    catalogParts,
    rows.map((p, position) => ({ ...p, itemId: id, position })),
  );
  s.lines.set(id, rows);
}
/** An amount as the database keeps it: two decimals, a half up. */
const asStored = (q: string) => (Math.round(Number(q + "e2")) / 100).toFixed(2);

/** A meal's lines written again. */
export async function setLines(s: Shelf, id: string, parts: readonly Part[]) {
  await s.w.dropLater(catalogParts, eq(catalogParts.itemId, id));
  await addLines(s, id, parts);
}

/**
 * The stima `id` with these totals, from the rows `was` it had: those of the same number stay, with
 * their source (W-201); `add`: the others, and the mark it has not.
 */
export function estimateRows(
  id: string,
  was: readonly Value[],
  totals: Totals,
  sources: Sources | undefined,
) {
  const same = ({ field, num }: Value) =>
    field === ESTIMATE_MARK ||
    (totals[field] !== undefined && Number(num) === Number(totals[field]));
  const stay = was.filter(same);
  const blank = { itemId: id, num: null, text: null, bool: null, unit: null };
  const mark = { field: ESTIMATE_MARK, bool: true, source: "typed", confidence: "1" };
  const add: Value[] = stay.some((v) => v.field === ESTIMATE_MARK)
    ? []
    : [{ ...blank, ...mark }];
  for (const field of MEAL_ESTIMATE_FIELDS)
    if (totals[field] !== undefined && !stay.some((v) => v.field === field))
      add.push({
        ...{ ...blank, field, num: totals[field] },
        ...{ source: sources?.[field] || "typed", confidence: ESTIMATE_CONFIDENCE },
      });
  return { stay, add };
}

/** A saved stima takes other totals. */
export async function setTotals(
  s: Shelf,
  id: string,
  totals: Totals,
  sources: Sources | undefined,
) {
  const all = s.values.get(id) ?? [];
  const was = all.filter((v) => v.field !== WAY_FIELD);
  const { stay, add } = estimateRows(id, was, totals, sources);
  const gone = was.filter((v) => !stay.includes(v)).map((v) => v.field);
  if (gone.length)
    await s.w.dropLater(
      catalogValues,
      and(eq(catalogValues.itemId, id), inArray(catalogValues.field, gone))!,
    );
  s.values.set(
    id,
    all.filter((v) => !gone.includes(v.field)),
  );
  await addValues(s, id, add);
  await setLines(s, id, []);
  // its row too, so its «changed at» says so
  await s.w.changeLater(catalogItems, eq(catalogItems.id, id), {
    name: s.family.get(id)!.name!,
  });
}

/** One more ricetta of the dish, under the first of these names no other has: these lines, or typed numbers. Null: each is taken. */
export async function addWay(
  s: Shelf,
  dishId: string,
  names: Iterable<string>,
  fromId: string,
  made: { lines: readonly Part[] } | { typed: Totals; sources: Sources | undefined },
  given: string | null,
): Promise<{ id: string; name: string } | null> {
  const [first, ...more] = waysUnder(s, dishId);
  const used = new Set(
    [firstWay(s, first!), ...more.map((x) => s.family.get(x)!.name)].map((n) =>
      (n ?? s.family.get(dishId)!.name!).toLowerCase(),
    ),
  );
  for (const name of names) {
    if (used.has(name.toLowerCase())) continue;
    const item = { name, catalog: "recipe_way", parentId: dishId, basedOnId: fromId };
    if ("lines" in made) return { id: await addMeal(s, item, given, made.lines), name };
    const was = (s.values.get(fromId) ?? []).filter((v) => v.field !== WAY_FIELD);
    const id = await addMeal(s, item, given, [], (id) => {
      const { stay, add } = estimateRows(id, was, made.typed, made.sources);
      return [...stay.map((v) => ({ ...v, itemId: id })), ...add];
    });
    return { id, name };
  }
  return null;
}

export const sameTotals = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => b[k] !== undefined && Number(b[k]) === Number(v));

/** The ricetta `id` as its dish's chips say it, the first too, whose row is the dish's own (W-159); null for a dish made one way. */
export function wayOf(s: Shelf, id: string) {
  const own = s.family.get(id);
  const dishId = (own && dishOver(own)) ?? id;
  const said = waysUnder(s, dishId).length > 1 ? dishWays(s, dishId) : null;
  return said && { dish: said.dish, way: said.labels.get(id)! };
}

/** The dish a ricetta is under; null for a dish. */
export const dishOver = (i: FamilyItem) => (levelOf(i.catalog) === 1 ? i.parentId : null);

/** A dish's ricette, its first first. */
export const waysUnder = ({ family }: Shelf, dishId: string) => [
  dishId,
  ...[...family.keys()].filter((x) => family.get(x)!.parentId === dishId),
];

/** A dish's ricette and what each chip says, with one `coming` too when it is offered. */
export function dishWays(s: Shelf, dishId: string, coming?: NamedWay) {
  const dish = s.family.get(dishId)?.name;
  if (!dish) return null;
  const ids = waysUnder(s, dishId);
  const labels = wayLabels(dish, [
    ...ids.map((x) => ({
      id: x,
      name: (x === dishId ? firstWay(s, x) : null) ?? s.family.get(x)!.name ?? "",
      foods: expandParts(x, s.partsOf).map((p) => ({
        id: p.partItemId,
        name: s.foods.get(p.partItemId) ?? s.family.get(p.partItemId)?.name ?? "",
        quantity: Number(p.quantity ?? 0),
        unit: p.unit ?? "",
      })),
    })),
    ...(coming ? [coming] : []),
  ]);
  return { dish, ids, labels };
}

/** The name a dish's first ricetta was given, if any. */
const firstWay = (s: Shelf, dishId: string) =>
  s.values.get(dishId)?.find((v) => v.field === WAY_FIELD)?.text;
