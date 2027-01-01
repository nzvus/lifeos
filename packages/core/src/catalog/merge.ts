/**
 * core/catalog/merge.ts — «Unisci» (capture.md §4, data-repair R5): two items
 * of one catalog that are the same thing (Run and Run) become one. Every
 * reference to the one that goes moves to the one kept (what was logged, the
 * routines and cycles, day models, other items pointing at it), so its history
 * continues on the kept one. The kept one takes the values it lacked and the
 * other's name as an alias; the other is archived with `mergedInto`, never
 * deleted. A recipe's own parts stay with it (they are its composition, not a
 * reference); one that goes into a meal holding it leaves its foods there. No number a past day
 * showed moves (`keep-past.ts`, MOD-11). One verb through the door (PAT-24): one transaction, owned
 * by the owner, one «Annulla» (PAT-21).
 */
import { and, eq, gte, isNull, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  entries,
  entryLines,
  entryValues,
  moneyLines,
  priceObservations,
  receiptAliases,
  settings,
} from "../db/schema";
import { together, type Answers } from "../db/together";
import { dockOf } from "../account/dock-row";
import { notTwinsOf } from "../account/not-twins";
import { clockFrom, clockJson } from "../day/read";
import { addDays, logicalDay, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { LINE_ENTRY, USED_IN } from "../food/foods-asked";
import { USE_DAYS } from "../food/choices";
import { saysAll } from "../food/kept-line";
import { MEAL_ESTIMATE_FIELDS } from "../food/meal-estimate";
import {
  ESTIMATE_MARK,
  mealCatalogs,
  readRecipeFamily,
  rewriteParts,
} from "../food/recipes";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { letGo, MERGED_INTO, type Part } from "./family";
import { WAY_FIELD } from "../kinds/object-types";
import { levelOf } from "../kinds/traits";
import { asPast, keepJoined, keepPast, pastAsked, pastOf } from "./keep-past";
import type { Past } from "./past-read";
import { pairKey } from "./twins";

/** The names an item answers to besides its own, one per line. */
export const ALIASES = "aliases";
export { MERGED_INTO };

export type MergeResult = {
  moved: { entries: number; lines: number; plans: number };
} | null;

/** How many entries, lines and steps of a ciclo are of this thing, asked. */
export function usesAsked(db: Pick<Db, "select">, owner: Owner, id: string) {
  const count = (from: SQL) => sql<number>`(select count(*)::int from ${from})`;
  return db
    .select({
      entries: count(sql`${entries} e
        where e.user_id = ${owner.id} and e.item_id = ${id} and e.deleted_at is null`),
      lines: count(
        sql`${entryLines} l where l.user_id = ${owner.id} and l.item_id = ${id}`,
      ),
      plans: count(sql`${cycleStepItems} c
        where c.user_id = ${owner.id} and c.item_id = ${id}`),
    })
    .from(sql`(select 1) as "one"`);
}

/** How much would move: the summary the person reads before «Unisci». */
export async function mergePreview(
  db: Db,
  owner: Owner,
  goneId: string,
): Promise<{ entries: number; lines: number; plans: number }> {
  return (await usesAsked(db, owner, goneId))[0]!;
}

export const mergeItemsVerb = defineVerb({
  name: "mergeItems",
  input: z.object({ keepId: z.string(), goneId: z.string(), at: time }),
  write: (w, { keepId, goneId, at }): Promise<MergeResult> =>
    keepId === goneId
      ? Promise.resolve(null)
      : mergeIn(w, keepId, goneId, at, { held: foodsStay }),
});

export async function mergeItems(
  db: Db,
  owner: Owner,
  keepId: string,
  goneId: string,
): Promise<MergeResult> {
  if (keepId === goneId) return null;
  return call(db, owner, mergeItemsVerb, { keepId, goneId, at: new Date() });
}

/**
 * Where a thing of the cibo is named besides `item_id`, by its type: the column of a logged line,
 * the key of a saved meal's part, the prices. A type not here is named nowhere else.
 */
const NAMED: Partial<
  Record<string, { line: "productId" | "formatId"; part: string; priced?: true }>
> = {
  product: { line: "productId", part: "preferredProduct" },
  format: { line: "formatId", part: "preferredFormat", priced: true },
};
/** The foods whose lines may read something else once two are joined, by the two's type. */
const READ_BY: Partial<
  Record<string, (parent: string | null, ids: string[]) => string[]>
> = {
  food: (_, ids) => ids,
  product: (parent) => (parent ? [parent] : []),
};
/** `READ_BY` in a statement, before the two are read. */
function foodsAsked(w: Writer, keepId: string, goneId: string): SQL {
  const { id, parentId, catalog } = catalogItems;
  return sql`select case when ${catalog} = 'food' then ${id} else ${parentId} end
    from ${catalogItems} where ${ownedBy(catalogItems, w.owner)}
      and ${id} in (${keepId}, ${goneId}) and ${catalog} in ('food', 'product')`;
}

/** What a join asks of the two: each with its children, what they say, what names the one gone. */
function joinAsked({ db, owner }: Writer, keepId: string, goneId: string) {
  const two = sql`(${keepId}, ${goneId})`;
  const outer = sql.raw('"catalog_items"."id"');
  const k = alias(catalogItems, "k");
  const count = (from: SQL) => sql<number>`(select count(*)::int from ${from})`;
  return {
    items: db
      .select({
        id: catalogItems.id,
        name: catalogItems.name,
        catalog: catalogItems.catalog,
        parentId: catalogItems.parentId,
        key: sql<string>`lower(${catalogItems.name})`,
        archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
        deleted: sql<boolean>`${catalogItems.deletedAt} is not null`,
        merged: sql<boolean>`exists (select 1 from ${catalogValues}
          where ${catalogValues.userId} = ${owner.id} and ${catalogValues.itemId} = ${outer}
            and ${catalogValues.field} = ${MERGED_INTO})`,
        /** How many lines of a pasto or of a repeat hold it. */
        parts: count(sql`${catalogParts}
          where ${catalogParts.userId} = ${owner.id} and ${catalogParts.partItemId} = ${outer}`),
      })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, owner),
          sql`(${catalogItems.id} in ${two} or ${catalogItems.parentId} in ${two})`,
        ),
      )
      // of several marche offered, the one made first takes a food's lines (`brand-of.ts`)
      .orderBy(catalogItems.createdAt, catalogItems.id),
    /** The two's, and their marche's: what was eaten reads these too. */
    values: db
      .select()
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          sql`${catalogValues.itemId} in (select ${k.id} from ${catalogItems} as "k"
            where ${ownedBy(k, owner)} and (${k.id} in ${two}
              or (${k.parentId} in ${two} and ${k.catalog} = 'product')))`,
        ),
      ),
    counts: db
      .select({
        entries: count(
          sql`${entries} e where e.user_id = ${owner.id} and e.item_id = ${goneId}`,
        ),
        lines: count(
          sql`${entryLines} l where l.user_id = ${owner.id} and l.item_id = ${goneId}`,
        ),
        plans: count(
          sql`${cycleStepItems} c where c.user_id = ${owner.id} and c.item_id = ${goneId}`,
        ),
        /** Whether the kept one is made of parts. */
        composed: sql<boolean>`exists (select from ${catalogParts} p
          where p.user_id = ${owner.id} and p.item_id = ${keepId})`,
      })
      .from(sql`(select 1) as "one"`),
  };
}
export type Joining = Answers<ReturnType<typeof joinAsked>>;
type Item = Joining["items"][number];
type Value = Joining["values"][number];

/** `joinAsked` read again, after the verb's own writes. */
async function readJoining(w: Writer, keepId: string, goneId: string): Promise<Joining> {
  await w.send();
  return together(w.db, joinAsked(w, keepId, goneId));
}

/** The one gone as a marca of the kept one (`brand-of.ts`). */
export type Brand = {
  /** The marca its lines with none go to; `made`: a new one. */
  main: string;
  made: { id: string; name: string } | null;
  /** What its marche lacked and the food said. */
  values: Value[];
  /** Which of the meals' lines of it have no marca offered, and what these say then. */
  plain: SQL;
  on: SQL;
};

/** The uses of the foods' marche by day, as `USED_IN`: a day after `last` is said as `last`. */
const usesByDay = ({ db, owner }: Writer, foods: SQL, first: IsoDate, last: IsoDate) =>
  db
    .select({
      productId: entryLines.productId,
      itemId: entryLines.itemId,
      day: sql<string>`least(${entries.day}, ${last}::date)::text`,
      n: sql<number>`count(*)::int`,
    })
    .from(entryLines)
    .innerJoin(entries, LINE_ENTRY)
    .where(
      and(
        ownedBy(entryLines, owner),
        USED_IN,
        sql`${entryLines.itemId} in (${foods})`,
        gte(entries.day, first),
      ),
    )
    .groupBy(entryLines.productId, entryLines.itemId, sql`3`);

/**
 * «Unisci» through the verb's Writer; `at` stamps the one gone. Null, nothing written: not two live
 * things of one catalog and one parent — two marche of two ingredienti would leave past lines on one
 * with the other's marca (FD-01): their ingredienti are joined first. One read, with the owner's lock,
 * of all it asks, then its writes, which wait for the verb's others (`changeLater`).
 */
export async function mergeIn(
  w: Writer,
  keepId: string,
  goneId: string,
  at: Date,
  opts: {
    /** What is done where a meal holds the one gone (`foodsStay`); two foods hold nothing. */
    held?: typeof foodsStay;
    /** Only things of this catalog. */
    of?: string;
    /** Two ricette made alike, a pasto's first too, whichever pasto each is of (`joinMeal`). */
    ways?: true;
    /** The one gone is a marca of the kept one from now on (`makeBrandOf`): by this name, if new. */
    brand?: { name: string; of: (its: Joining) => Brand };
    /** What was eaten is read again after the writes, as the test asks to compare. */
    way?: "read again";
  } = {},
): Promise<MergeResult> {
  await w.send();
  const read = await w.underLock({
    ...joinAsked(w, keepId, goneId),
    ...pastOfBoth(w, keepId, goneId, at),
    set: w.db
      .select({ clock: clockJson, prefs: settings.prefs })
      .from(settings)
      .where(ownedBy(settings, w.owner)),
    // the name as the database compares it
    named: w.db
      .select({ key: sql<string>`lower(${opts.brand?.name ?? ""}::text)` })
      .from(sql`(select 1) as "one"`),
  });
  const live = (id: string) =>
    read.items.find((i) => i.id === id && !i.archived && !i.deleted);
  const [keep, gone] = [live(keepId), live(goneId)];
  if (!keep || !gone || (opts.of && keep.catalog !== opts.of)) return null;
  const alike = keep.catalog === gone.catalog && keep.parentId === gone.parentId;
  const ways = opts.ways && [keep, gone].every((i) => mealCatalogs().includes(i.catalog));
  if (!alike && !ways) return null;
  const { clock } = clockFrom(read.set[0]?.clock);
  const today = logicalDay(at, clock);
  const foods = READ_BY[keep.catalog]?.(keep.parentId, [keepId, goneId]) ?? [];
  const brand = opts.brand?.of(read);
  const twice =
    twinsOf(read, keepId, goneId).length > 0 ||
    (!!brand?.made &&
      read.items.some(
        (i) =>
          i.parentId === keepId &&
          levelOf(i.catalog) === 1 &&
          !i.deleted &&
          i.key === read.named[0]!.key,
      ));
  const into = () =>
    fold(w, keepId, goneId, read, at, {
      ...(opts.held ? { held: opts.held } : {}),
      ...(brand ? { brand, twice } : {}),
    });
  const eaten = foods.length > 0 && asPast(read.past[0]!.past);
  let done: NonNullable<MergeResult>;
  if (!eaten || eaten.lines.every((l) => saysAll(l.values))) done = await into();
  else {
    // children of one name are joined too, by writes of their own: what is left is read again
    const known =
      !twice && opts.way !== "read again"
        ? pastJoined(read, eaten, { keepId, goneId, foods, today, brand })
        : null;
    if (!known) done = await keepPast(w, foods, today, into);
    else {
      done = await into();
      // a statement takes so many values: a food of many marche leaves its room to the lines
      if ((brand?.values.length ?? 0) > MANY) await w.send();
      await keepJoined(w, known.was, known.then);
    }
  }
  const prefs = read.set[0]?.prefs;
  const was = { dock: dockOf(prefs).pins, notTwins: [...notTwinsOf(prefs)] };
  await movePrefs(w, was, keepId, goneId);
  return done;
}
/** The rows of values that still go in one statement with the most a line's keep adds at once. */
const MANY = 400;

/**
 * What was eaten of the two, and the uses that weigh their marche, whose ninety days end on the day of
 * `at`: his clock is read with them, so the uses come by day round the first of those days.
 */
function pastOfBoth(w: Writer, keepId: string, goneId: string, at: Date) {
  const foods = foodsAsked(w, keepId, goneId);
  const utc = at.toISOString().slice(0, 10) as IsoDate;
  // a zone is at most fourteen hours from UTC, a day begins within one of its midnight
  const [first, last] = [addDays(utc, -2 - USE_DAYS), addDays(utc, 1 - USE_DAYS)];
  return {
    past: pastAsked(w, pastOf(w, foods)),
    uses: usesByDay(w, foods, first, last),
  };
}
type Uses = Answers<{ uses: ReturnType<typeof usesByDay> }>["uses"];

/**
 * What was eaten as it reads before the join and after it, worked out from the one read; null: a line
 * of another food names one of these marche, whose uses are not in it.
 */
function pastJoined(
  read: Joining & { uses: Uses },
  eaten: Past,
  {
    keepId,
    goneId,
    foods,
    today,
    brand,
  }: {
    keepId: string;
    goneId: string;
    foods: readonly string[];
    today: IsoDate;
    brand: Brand | undefined;
  },
): { was: Past; then: Past } | null {
  const since = addDays(today, -USE_DAYS);
  const to = <T extends string | null>(id: T) => (id === goneId ? keepId : id);
  type On = { itemId: string | null; productId: string | null };
  const moved = <T extends On>(l: T): T => ({
    ...l,
    itemId: to(l.itemId),
    productId:
      brand && l.itemId === goneId && l.productId === null ? brand.main : to(l.productId),
  });
  const uses = read.uses.filter((u) => u.day >= since);
  const usedIn = (of: Uses, t: { id: string; parentId: string | null }) =>
    of.reduce(
      (n, u) => n + (u.productId === t.id && u.itemId === t.parentId ? u.n : 0),
      0,
    );
  type Thing = Past["things"][number];
  const things = new Map(
    read.items.map((i): [string, Thing] => [
      i.id,
      {
        ...{ id: i.id, name: i.name, parentId: i.parentId, parts: i.parts, uses: 0 },
        ...{ gone: i.deleted, archived: i.archived },
        says: read.values.filter((v) => v.itemId === i.id),
      },
    ]),
  );
  for (const t of eaten.things) things.set(t.id, t);
  if (brand?.made)
    things.set(brand.made.id, {
      ...{ ...brand.made, parentId: goneId, parts: 0, uses: 0 },
      ...{ gone: false, archived: false, says: [] },
    });
  const added = [...taken(read, keepId, goneId), ...(brand?.values ?? [])];
  const usesThen = uses.map(moved);
  const after = [...things.values()].map((t) => {
    const at = { ...t, parentId: to(t.parentId) };
    const parts = t.id === keepId ? t.parts + (things.get(goneId)?.parts ?? 0) : t.parts;
    return {
      ...at,
      parts: t.id === goneId ? 0 : parts,
      uses: usedIn(usesThen, at),
      archived: t.archived || t.id === goneId,
      says: [...t.says, ...added.filter((v) => v.itemId === t.id)],
    };
  });
  const lines = eaten.lines.filter((l) => !saysAll(l.values)).map(moved);
  const on = new Set(lines.flatMap((l) => l.itemId ?? []));
  const named = new Set([...on, ...lines.flatMap((l) => l.productId ?? [])]);
  const reads = after.filter((t) => named.has(t.id) || on.has(t.parentId ?? ""));
  const counted = (t: Thing) => !t.parentId || foods.includes(t.parentId);
  if (
    [...named].some((id) => !things.has(id)) ||
    ![...eaten.things, ...reads].every(counted)
  )
    return null;
  const was = eaten.things.map((t) => ({ ...t, uses: usedIn(uses, t) }));
  return {
    was: { ...eaten, things: was },
    then: asPast({ ...eaten, lines, things: reads }),
  };
}

/**
 * What his settings say of the one gone is the kept one's: its pin in the dock, in its place, once
 * (PAT-99); each pair he said differ, but the two's own (IN-06 of W-286).
 */
async function movePrefs(
  w: Writer,
  was: { dock: readonly string[]; notTwins: readonly string[] },
  keepId: string,
  goneId: string,
) {
  const to = (id: string) => (id === goneId ? keepId : id);
  const pairs = was.notTwins.map((k) => k.split("|").map(to) as [string, string]);
  const now = {
    dock: was.dock.map(to),
    notTwins: pairs.flatMap(([a, b]) => (a === b ? [] : [pairKey(a, b)])),
  };
  const moved = ([key]: [string, unknown]) =>
    was[key as keyof typeof was].some((x) => x.split("|").includes(goneId));
  const sets = Object.entries(now).filter(moved);
  if (sets.length === 0) return;
  const prefs = sets.reduce(
    (of, [key, list]) =>
      sql`jsonb_set(${of}, array[${key}], ${JSON.stringify([...new Set(list)])}::jsonb)`,
    sql`${settings.prefs}`,
  );
  await w.changeLater(settings, sql`true`, { prefs } as never);
}

/** What was bought as the one gone, by a receipt's word or its line, is the kept one's. */
async function moveBought(w: Writer, keepId: string, goneId: string) {
  const to = { productId: keepId };
  await w.changeLater(receiptAliases, eq(receiptAliases.productId, goneId), to);
  await w.changeLater(moneyLines, eq(moneyLines.productId, goneId), to);
}

/**
 * Which of two children of one name stays: the live one, so what he uses stays live, whichever
 * parent it hung from; of two archived, the one not already merged into another (that one is a
 * name left behind, out of «Disusati»: `archived.ts`); else the kept parent's.
 */
function staying(kept: Item, other: Item): [Item, Item] {
  const rank = (c: Item) => (!c.archived ? 0 : !c.merged ? 1 : 2);
  return rank(other) < rank(kept) ? [other, kept] : [kept, other];
}

/**
 * A meal that goes into one that holds it, straight or through another meal: moved like the rest,
 * its line would make the kept meal a part of itself, and its foods would be in none (MOD-23). So
 * each meal on that way lets it go: its foods × the line's amount stay as the meal's own.
 */
export async function foodsStay(
  w: Writer,
  keepId: string,
  goneId: string,
): Promise<void> {
  const { family, partsOf } = await readRecipeFamily(w.db, w.owner);
  if (!family.has(keepId) || !family.has(goneId)) return;
  const seen = new Set<string>();
  const walk = (id: string) => {
    if (seen.has(id) || id === goneId) return;
    seen.add(id);
    for (const p of partsOf(id) ?? []) if (family.has(p.partItemId)) walk(p.partItemId);
  };
  walk(keepId);
  for (const id of seen) {
    // a meal may hold it on more than one line
    let mine: readonly Part[] = partsOf(id) ?? [];
    let held = false;
    for (
      let next = letGo(mine, goneId, partsOf);
      next;
      next = letGo(mine, goneId, partsOf)
    ) {
      mine = next;
      held = true;
    }
    if (held) await rewriteParts(w, id, mine);
  }
}

/**
 * The children both have with the same name (the brand «Mutti» under both foods, the «500 g» under
 * both brands), each the one that stays and the one that goes. The archived too: the index
 * `catalog_items_live_name_uq` counts every child not deleted, and compares names by the database's
 * `lower` (W-246).
 */
function twinsOf({ items }: Joining, keepId: string, goneId: string): [Item, Item][] {
  const kids = items.filter((i) => !i.deleted);
  return kids.flatMap((g) => {
    const twin =
      g.parentId === goneId &&
      kids.find(
        (k) => k.parentId === keepId && k.catalog === g.catalog && k.key === g.key,
      );
    return twin ? [staying(twin, g)] : [];
  });
}

/** The values the kept one lacked and takes (a guide, a pattern), as its own. */
function taken({ values, counts }: Joining, keepId: string, goneId: string): Value[] {
  const of = (id: string) => values.filter((v) => v.itemId === id);
  const has = new Set(of(keepId).map((v) => v.field));
  const gives = of(goneId);
  // a meal of foods never becomes the estimate folded into it, nor takes a number of it (W-56)
  const stays =
    counts[0]!.composed && gives.some((v) => v.field === ESTIMATE_MARK)
      ? [ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS]
      : [];
  // its own names stay its own: a pasto's first ricetta is not called as the other's
  const own = new Set<string>([ALIASES, MERGED_INTO, WAY_FIELD, ...stays]);
  return gives
    .filter((v) => !has.has(v.field) && !own.has(v.field))
    .map((v) => ({ ...v, itemId: keepId }));
}

/**
 * `gone` into `keep`, two items of one owner and catalog, live or archived, as they were `read`; the
 * last writes wait. Children both have are one thing too: folded first, deepest first, or moving the
 * other's children would give a parent two of the same name (3 Nov, «Possibili doppioni» failed on
 * `catalog_items_live_name_uq`).
 */
async function fold(
  w: Writer,
  keepId: string,
  goneId: string,
  read: Joining,
  at: Date,
  opts: {
    held?: typeof foodsStay;
    brand?: Brand;
    /** A marca of the one gone is the kept one's by name: they are made before they are folded. */
    twice?: boolean;
    /** A child: fully merged, out of the live names, so its parent's move finds no clash. */
    child?: true;
  } = {},
): Promise<NonNullable<MergeResult>> {
  let its = read;
  let { brand } = opts;
  if (brand && opts.twice) {
    await brandFirst(w, goneId, brand);
    its = await readJoining(w, keepId, goneId);
    brand = undefined;
  }
  const { held } = opts;
  const twins = twinsOf(its, keepId, goneId);
  for (const [stays, goes] of twins) {
    const two = [stays.id, goes.id] as const;
    const deeper = { ...(held ? { held } : {}), child: true } as const;
    await fold(w, ...two, await readJoining(w, ...two), at, deeper);
  }
  const gone = its.items.find((i) => i.id === goneId)!;
  const inMeal = held && gone.parts > 0 && mealCatalogs().includes(gone.catalog);
  if (inMeal) {
    await w.send();
    await held(w, keepId, goneId);
  }
  if (twins.length > 0 || inMeal) its = await readJoining(w, keepId, goneId);
  await foldWrites(w, keepId, goneId, its, at, { brand, child: opts.child });
  const { composed: _, ...moved } = its.counts[0]!;
  return { moved };
}

/** The food as a marca still under itself, its lines and the meals' on it. */
async function brandFirst(w: Writer, goneId: string, brand: Brand) {
  const { made, main, values, plain, on } = brand;
  if (made)
    await w.addLater(catalogItems, [{ ...made, catalog: "product", parentId: goneId }]);
  await w.addLater(catalogValues, values.map(owned));
  await moveBought(w, main, goneId);
  const bare = and(eq(entryLines.itemId, goneId), isNull(entryLines.productId))!;
  await w.changeLater(entryLines, bare, { productId: main });
  await w.changeLater(catalogParts, and(eq(catalogParts.partItemId, goneId), plain)!, {
    defaults: on,
  } as never);
}
const owned = ({ userId: _, ...v }: Value) => v;

/** The writes of a join, one a table and then its new rows, so that one statement takes them all. */
async function foldWrites(
  w: Writer,
  keepId: string,
  goneId: string,
  its: Joining,
  at: Date,
  { brand, child }: { brand: Brand | undefined; child: true | undefined },
) {
  const nameOf = (id: string) => its.items.find((i) => i.id === id)!;
  const [keep, gone] = [nameOf(keepId), nameOf(goneId)];
  const when = (is: SQL, then: SQL, col: AnyColumn) =>
    sql`case when ${is} then ${then} else ${col} end`;
  const moves = (col: AnyColumn) => when(eq(col, goneId), sql`${keepId}::uuid`, col);

  // What points at it, as the thing or as a brand or a format: logged lines, prices, saved meals' brand
  // and pack. Only what its catalog can be: a food, a meal or an exercise is neither.
  await w.changeLater(entries, eq(entries.itemId, goneId), { itemId: keepId });
  const named = NAMED[gone.catalog];
  const cols = named ? (["itemId", named.line] as const) : (["itemId"] as const);
  await w.changeLater(entryLines, or(...cols.map((c) => eq(entryLines[c], goneId)))!, {
    ...Object.fromEntries(cols.map((c) => [c, moves(entryLines[c])])),
    ...(brand && {
      productId: sql`coalesce(${entryLines.productId}, ${brand.main}::uuid)`,
    }),
  } as never);
  if (named?.priced)
    await w.changeLater(priceObservations, eq(priceObservations.formatId, goneId), {
      formatId: keepId,
    });
  await w.changeLater(entryValues, eq(entryValues.refItemId, goneId), {
    refItemId: keepId,
  });
  if (READ_BY[gone.catalog]) await moveBought(w, brand?.main ?? keepId, goneId);
  await w.changeLater(cycleStepItems, eq(cycleStepItems.itemId, goneId), {
    itemId: keepId,
  });

  // Other items using it (a recipe's ingredient, a reference value, a variant, «Parti da»).
  const { defaults, partItemId } = catalogParts;
  const offers = named && sql`${defaults}->>${named.part} = ${goneId}`;
  await w.changeLater(catalogParts, or(eq(partItemId, goneId), offers)!, {
    partItemId: moves(partItemId),
    ...(offers && {
      defaults: when(
        offers,
        sql`jsonb_set(${defaults}, array[${named.part}], ${JSON.stringify(keepId)}::jsonb)`,
        defaults,
      ),
    }),
    ...(brand && { defaults: when(brand.plain, brand.on, defaults) }),
  } as never);
  const { id, parentId, basedOnId, archivedAt, deletedAt } = catalogItems;
  const stamp = (col: AnyColumn) =>
    when(eq(id, goneId), sql`${at.toISOString()}::timestamptz`, col);
  await w.changeLater(
    catalogItems,
    or(eq(id, goneId), eq(parentId, goneId), eq(basedOnId, goneId))!,
    {
      ...{ parentId: moves(parentId), basedOnId: moves(basedOnId) },
      archivedAt: stamp(archivedAt),
      ...(child && { deletedAt: stamp(deletedAt) }),
    } as never,
  );
  if (brand?.made)
    await w.addLater(catalogItems, [
      { ...brand.made, catalog: "product", parentId: keepId },
    ]);

  // The kept one takes the values it lacked, then the other's names.
  const row = (itemId: string, field: string) =>
    its.values.find((v) => v.itemId === itemId && v.field === field);
  const aliasesOf = (itemId: string) =>
    (row(itemId, ALIASES)?.text ?? "").split("\n").filter(Boolean);
  const text = [...new Set([...aliasesOf(keepId), gone.name, ...aliasesOf(goneId)])]
    .filter((a) => a !== keep.name)
    .join("\n");
  const v = catalogValues;
  const at1 = (itemId: string, field: string) =>
    and(eq(v.itemId, itemId), eq(v.field, field))!;
  const [names, mark] = [at1(keepId, ALIASES), at1(goneId, MERGED_INTO)];
  const none = sql`null`;
  await w.changeLater(catalogValues, or(eq(v.refItemId, goneId), names, mark)!, {
    refItemId: when(
      or(eq(v.refItemId, goneId), mark)!,
      sql`${keepId}::uuid`,
      v.refItemId,
    ),
    text: sql`case when ${names} then ${text} when ${mark} then null else ${v.text} end`,
    ...{ num: when(mark, none, v.num), bool: when(mark, none, v.bool) },
  } as never);
  await w.addLater(catalogValues, [
    ...[...taken(its, keepId, goneId), ...(brand?.values ?? [])].map((x) => ({
      ...owned(x),
      refItemId: x.refItemId === goneId ? keepId : x.refItemId,
    })),
    ...(row(keepId, ALIASES) ? [] : [{ itemId: keepId, field: ALIASES, text }]),
    ...(row(goneId, MERGED_INTO)
      ? []
      : [{ itemId: goneId, field: MERGED_INTO, refItemId: keepId }]),
  ]);
}
