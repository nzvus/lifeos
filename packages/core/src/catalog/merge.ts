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
import { and, eq, isNull, or, sql } from "drizzle-orm";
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
import { readClock } from "../day/read";
import { logicalDay } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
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
import { keepPast } from "./keep-past";
import { pairKey } from "./twins";

/** The names an item answers to besides its own, one per line. */
export const ALIASES = "aliases";
export { MERGED_INTO };

export type MergeResult = {
  moved: { entries: number; lines: number; plans: number };
} | null;

/**
 * How much would move: the summary the person reads before «Unisci». The counts run one after
 * the other: «Elimina» calls this inside a script's transaction, one client, where pg warns on
 * queries at once (W-36's run, 30 Nov).
 */
export async function mergePreview(
  db: Db,
  owner: Owner,
  goneId: string,
): Promise<{ entries: number; lines: number; plans: number }> {
  const count = async (q: PromiseLike<{ n: number }[]>) => Number((await q)[0]?.n ?? 0);
  const n = sql<number>`count(*)`;
  const e = await count(
    db
      .select({ n })
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          eq(entries.itemId, goneId),
          isNull(entries.deletedAt),
        ),
      ),
  );
  const l = await count(
    db
      .select({ n })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.itemId, goneId))),
  );
  const c = await count(
    db
      .select({ n })
      .from(cycleStepItems)
      .where(and(ownedBy(cycleStepItems, owner), eq(cycleStepItems.itemId, goneId))),
  );
  return { entries: e, lines: l, plans: c };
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

type Item = { id: string; name: string; catalog: string };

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

/**
 * «Unisci» through the verb's Writer; `at` stamps the one gone. Null, nothing written: not two live
 * things of one catalog and one parent — two marche of two ingredienti would leave past lines on one
 * with the other's marca (FD-01): their ingredienti are joined first.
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
    /** Written just before the join, once it is not refused (`makeBrandOf`). */
    first?: () => Promise<void>;
  } = {},
): Promise<MergeResult> {
  const both = await w.db
    .select()
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
        sql`${catalogItems.id} in (${keepId}, ${goneId})`,
      ),
    );
  const keep = both.find((i) => i.id === keepId);
  const gone = both.find((i) => i.id === goneId);
  if (!keep || !gone || (opts.of && keep.catalog !== opts.of)) return null;
  const alike = keep.catalog === gone.catalog && keep.parentId === gone.parentId;
  const ways = opts.ways && [keep, gone].every((i) => mealCatalogs().includes(i.catalog));
  if (!alike && !ways) return null;
  const { clock, dock, notTwins } = await readClock(w.db, w.owner);
  const foods = READ_BY[keep.catalog]?.(keep.parentId, [keepId, goneId]) ?? [];
  const done = await keepPast(w, foods, logicalDay(at, clock), async () => {
    await opts.first?.();
    return fold(w, keep, gone, at, opts.held);
  });
  await movePrefs(w, { dock: dock.pins, notTwins: [...notTwins] }, keepId, goneId);
  return done;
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
  await w.change(settings, sql`true`, { prefs } as never);
}

/** What was bought as the one gone, by a receipt's word or its line, is the kept one's. */
export async function moveBought(w: Writer, keepId: string, goneId: string) {
  const to = { productId: keepId };
  await w.changeLater(receiptAliases, eq(receiptAliases.productId, goneId), to);
  await w.changeLater(moneyLines, eq(moneyLines.productId, goneId), to);
}

/**
 * Which of two children of one name stays: the live one, so what he uses stays live, whichever
 * parent it hung from; of two archived, the one not already merged into another (that one is a
 * name left behind, out of «Disusati»: `archived.ts`); else the kept parent's.
 */
function staying(kept: Child, other: Child): [Child, Child] {
  const rank = (c: Child) => (!c.archived ? 0 : !c.merged ? 1 : 2);
  return rank(other) < rank(kept) ? [other, kept] : [kept, other];
}
type Child = Item & { archived: boolean; merged: boolean };

/**
 * A meal that goes into one that holds it, straight or through another meal: moved like the rest,
 * its line would make the kept meal a part of itself, and its foods would be in none (MOD-23). So
 * each meal on that way lets it go: its foods × the line's amount stay as the meal's own.
 */
async function foodsStay(w: Writer, keepId: string, goneId: string): Promise<void> {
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

/** `gone` into `keep`, two items of one owner and catalog, live or archived. */
async function fold(
  w: Writer,
  keep: Item,
  gone: Item,
  at: Date,
  held?: typeof foodsStay,
): Promise<NonNullable<MergeResult>> {
  const db = w.db;
  const owner = w.owner;
  const keepId = keep.id;
  const goneId = gone.id;

  // Children both have with the same name (the brand «Mutti» under both foods, the
  // «500 g» under both brands) are one thing too: folded first, deepest first, or
  // moving the other's children would give a parent two of the same name (3 Nov,
  // «Possibili doppioni» failed on catalog_items_live_name_uq). The archived too: the index
  // counts every child not deleted, and compares names by the database's `lower` (W-246).
  const outer = sql.raw('"catalog_items"."id"');
  const kids = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      catalog: catalogItems.catalog,
      parentId: catalogItems.parentId,
      key: sql<string>`lower(${catalogItems.name})`,
      archived: sql<boolean>`${catalogItems.archivedAt} is not null`,
      merged: sql<boolean>`exists (select 1 from ${catalogValues}
        where ${catalogValues.userId} = ${owner.id} and ${catalogValues.itemId} = ${outer}
          and ${catalogValues.field} = ${MERGED_INTO})`,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        isNull(catalogItems.deletedAt),
        sql`${catalogItems.parentId} in (${keepId}, ${goneId})`,
      ),
    );
  for (const g of kids.filter((k) => k.parentId === goneId)) {
    const twin = kids.find(
      (k) => k.parentId === keepId && k.catalog === g.catalog && k.key === g.key,
    );
    if (!twin) continue;
    const [stays, goes] = staying(twin, g);
    await fold(w, stays, goes, at, held);
    // Fully merged: out of the live names, so the parent's move below finds no clash.
    await w.change(catalogItems, eq(catalogItems.id, goes.id), { deletedAt: at });
  }

  // What points at it as a brand or a format: logged lines, prices, saved meals' brand
  // and pack. Only what its catalog can be: a food, a meal or an exercise is neither.
  const named = NAMED[gone.catalog];
  if (named) {
    const { line, part } = named;
    await w.change(entryLines, eq(entryLines[line], goneId), { [line]: keepId });
    if (named.priced)
      await w.change(priceObservations, eq(priceObservations.formatId, goneId), {
        formatId: keepId,
      });
    await w.change(catalogParts, sql`${catalogParts.defaults}->>${part} = ${goneId}`, {
      defaults: sql`jsonb_set(${catalogParts.defaults}, array[${part}], ${JSON.stringify(keepId)}::jsonb)`,
    } as never);
  }

  const moved = await w.change(entries, eq(entries.itemId, goneId), { itemId: keepId });
  const lines = await w.change(entryLines, eq(entryLines.itemId, goneId), {
    itemId: keepId,
  });
  await w.changeLater(entryValues, eq(entryValues.refItemId, goneId), {
    refItemId: keepId,
  });
  if (READ_BY[gone.catalog]) await moveBought(w, keepId, goneId);
  const steps = await w.change(cycleStepItems, eq(cycleStepItems.itemId, goneId), {
    itemId: keepId,
  });
  await held?.(w, keepId, goneId);
  // Other items using it (a recipe's ingredient, a reference value, a variant, «Parti da»).
  await w.change(catalogParts, eq(catalogParts.partItemId, goneId), {
    partItemId: keepId,
  });
  await w.change(catalogValues, eq(catalogValues.refItemId, goneId), {
    refItemId: keepId,
  });
  const moves = (col: typeof catalogItems.parentId | typeof catalogItems.basedOnId) =>
    sql`case when ${col} = ${goneId} then ${keepId}::uuid else ${col} end`;
  await w.change(
    catalogItems,
    or(eq(catalogItems.parentId, goneId), eq(catalogItems.basedOnId, goneId))!,
    {
      parentId: moves(catalogItems.parentId),
      basedOnId: moves(catalogItems.basedOnId),
    } as never,
  );

  // The kept one takes the values it lacked (a guide, a pattern), then the other's names.
  const values = await db
    .select()
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        sql`${catalogValues.itemId} in (${keepId}, ${goneId})`,
      ),
    );
  const has = new Set(values.filter((v) => v.itemId === keepId).map((v) => v.field));
  const [composed] = values.some((v) => v.itemId === goneId && v.field === ESTIMATE_MARK)
    ? await db
        .select({ id: catalogParts.itemId })
        .from(catalogParts)
        .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, keepId)))
        .limit(1)
    : [];
  const estimated = new Set<string>([ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS]);
  const take = values.filter(
    (v) =>
      v.itemId === goneId &&
      !has.has(v.field) &&
      // a meal of foods never becomes the estimate folded into it, nor takes a number of it (W-56)
      !(composed && estimated.has(v.field)) &&
      v.field !== ALIASES &&
      v.field !== MERGED_INTO,
  );
  await w.add(
    catalogValues,
    take.map(({ userId: _u, ...v }) => ({ ...v, itemId: keepId })),
  );
  const aliasesOf = (id: string) =>
    (values.find((v) => v.itemId === id && v.field === ALIASES)?.text ?? "")
      .split("\n")
      .filter(Boolean);
  const aliases = [
    ...new Set([...aliasesOf(keepId), gone.name, ...aliasesOf(goneId)]),
  ].filter((a) => a !== keep.name);
  const text = aliases.join("\n");
  await w.put(catalogValues, { itemId: keepId, field: ALIASES, text }, { text });
  await w.put(
    catalogValues,
    { itemId: goneId, field: MERGED_INTO, refItemId: keepId },
    { refItemId: keepId, text: null, num: null, bool: null },
  );
  await w.change(catalogItems, eq(catalogItems.id, goneId), { archivedAt: at });
  return {
    moved: { entries: moved.length, lines: lines.length, plans: steps.length },
  };
}
