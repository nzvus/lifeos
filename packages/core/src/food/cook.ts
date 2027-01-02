/**
 * core/food/cook.ts — a cooked dish made an ingrediente, and weighed again (W-286 (2b), Q-693 (a);
 * `cooked.ts` works it out): a food based on its ricetta (`based_on_id`), its numbers per 100 g rows with
 * the source `cooked`. The pasto, its ricette, plans and days are never written. Weighed again, the
 * numbers still `cooked` are those of today's ricetta; one typed since stays the person's, and what was
 * eaten says what it said (`keepSaid`, ADR-0068). One verb through the door (PAT-24).
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import { keepSaid } from "../catalog/keep-past";
import { liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { catalogItems, catalogValues } from "../db/schema";
import { together } from "../db/together";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { DEFAULT_ROLE_BOUNDS } from "../kinds";
import { isoDay } from "../kinds/recurrence";
import { asked as askedIds } from "../sync/asked";
import { lockOwner, wroteBy } from "../sync/list";
import { defineVerb, run } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { estimatesAsked, estimatesFrom, named } from "./catalog";
import type { RecipeChoice } from "./choices";
import { COMPOUND_FIELDS } from "./compounds";
import { changedSince, cookedRows, potOf, weighs, type Pot } from "./cooked";
import { COOKED, COOKED_GRAMS, COOKED_WEIGHT } from "./cooked-source";
import { formatPrices } from "./cost";
import { choicesFrom, foodParts, packsFrom } from "./foods-asked";
import { dishParts, recipesFrom } from "./recipe-choices";
import { mealCatalogs } from "./recipes";
import { START_FIELD } from "./states";
import { titledWays } from "./ways";

/** A food's use in a role is not read here: any clock says the same foods. */
const ANY_CLOCK = {
  clock: { timeZone: "UTC", boundaryMin: 0 },
  roleBounds: DEFAULT_ROLE_BOUNDS,
};
const FROM_DISH = [COOKED, COOKED_GRAMS];

/** A live ricetta and all it holds today; `pot` null: no foods, or a rough one. */
export type Cookable = Pick<RecipeChoice, "recipeId" | "name" | "estimate" | "parts"> & {
  pot: Pot | null;
};

/** These live ricette as pots, by id, in one statement; one archived, binned or not the owner's is out. */
export async function readCookable(
  db: Db,
  owner: Owner,
  today: IsoDate,
  ids: readonly string[],
): Promise<Map<string, Cookable>> {
  const food = foodParts(db, owner, today, ids);
  const due = sql`(select id from due)`;
  const theirs = db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        or(inArray(catalogItems.id, due), inArray(catalogItems.parentId, due)),
      ),
    );
  const got = await together(
    db,
    {
      ...food.parts,
      ...dishParts(db, owner, today),
      estimates: estimatesAsked(db, owner, theirs),
    },
    food.names,
  );
  const { foods, foodValues, foodUses, bought, packs, packValues } = got;
  const choices = choicesFrom(foods, foodValues, foodUses, bought, today, ANY_CLOCK);
  const estimates = named(
    estimatesFrom(
      got.estimates,
      foods.map((f) => f.id),
      choices,
    ),
  );
  const by = new Map(choices.map((c) => [c.key, c]));
  // a pack's price per 100 as the pasto's box reads it: the whole pack's, over its size
  const priced = new Map(
    [...packsFrom(packs, packValues, formatPrices(bought, today)).values()]
      .flat()
      .flatMap((p) =>
        p.cents && p.size ? [[p.id, (p.cents / p.size) * 100] as const] : [],
      ),
  );
  const recipes = recipesFrom(
    got.dishes,
    got.dishParts,
    got.dishUses,
    got.dishValues,
    choices,
    true,
  );
  return new Map(
    titledWays(recipes)
      .filter((r) => ids.includes(r.recipeId))
      .map((r) => [r.recipeId, { ...r, pot: potOf(r, by, estimates, priced) }]),
  );
}

/** Where a cooked food comes from, for its box. */
export type CookedFood = {
  /** Its ricetta, and its name; not `live`: archived or binned, its box does not open. */
  recipeId: string;
  name: string;
  live: boolean;
  /** What the whole dish weighed. */
  grams: number;
  /** The ricetta is no more the one cooked; never said of one that is not live. */
  changed: boolean;
};

const dish = alias(catalogItems, "dish");
const isFrom = and(
  eq(dish.id, catalogItems.basedOnId),
  eq(dish.userId, catalogItems.userId),
  inArray(dish.catalog, mealCatalogs()),
);

/**
 * The cooked ones among these foods, each with its ricetta and whether that changed since; a copy of one
 * («Parti da…») is a food like any other. Nothing is read when none of them has a cooked weight.
 */
export async function readCooked(
  db: Db,
  owner: Owner,
  today: IsoDate,
  foods: readonly { foodId: string | null; productId: string | null; cooked?: number }[],
): Promise<Map<string, CookedFood>> {
  const grams = new Map(
    foods.flatMap((f) =>
      f.foodId && !f.productId && f.cooked ? [[f.foodId, f.cooked] as const] : [],
    ),
  );
  if (grams.size === 0) return new Map();
  const rows = await db
    .select({
      id: catalogItems.id,
      recipeId: dish.id,
      name: dish.name,
      field: catalogValues.field,
      num: catalogValues.num,
    })
    .from(catalogItems)
    .innerJoin(dish, isFrom)
    .leftJoin(
      catalogValues,
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.itemId, catalogItems.id),
        inArray(catalogValues.source, FROM_DISH),
      ),
    )
    .where(
      and(ownedBy(catalogItems, owner), inArray(catalogItems.id, [...grams.keys()])),
    );
  if (rows.length === 0) return new Map();
  const pots = await readCookable(db, owner, today, [
    ...new Set(rows.map((r) => r.recipeId)),
  ]);
  const out = new Map<string, CookedFood>();
  for (const { id, recipeId, name } of rows) {
    if (out.has(id)) continue;
    const now = pots.get(recipeId);
    const stored = rows.flatMap(({ id: of, field, num }) =>
      of === id && field !== null && num !== null ? [{ field, num }] : [],
    );
    out.set(id, {
      recipeId,
      name: now?.name ?? name,
      live: now !== undefined,
      grams: grams.get(id)!,
      changed: now !== undefined && changedSince(stored, now.pot, grams.get(id)!),
    });
  }
  return out;
}

export type CookRefusal =
  /** The ricetta, or the food weighed again, is not a live one of the owner's. */
  | "gone"
  /** No foods in it, or a rough one. */
  | "empty"
  /** A weight 100 g of which cannot hold its macros. */
  | "weight"
  /** A food has the name already. */
  | "taken";
export type Cooked =
  /** `before`: what the same command wrote when its answer was lost, for its «Annulla». */
  { ok: true; before: Change[] } | { ok: false; refused: CookRefusal; name?: string };

const no = (refused: CookRefusal, name?: string): Cooked => ({
  ok: false,
  refused,
  ...(name ? { name } : {}),
});

/** The rows of a cooked food: its numbers, what it is, and that it is no assunzione. */
function rowsOf(itemId: string, pot: Pot, grams: number) {
  const carries = COMPOUND_FIELDS.some((f) => pot.sums[f] !== undefined);
  return [
    { itemId, field: COOKED_WEIGHT, num: String(grams) },
    ...cookedRows(pot, grams).map((r) => ({ itemId, ...r })),
    ...(pot.group ? [{ itemId, field: "group", text: pot.group, source: COOKED }] : []),
    // a dish with some coffee in it is eaten, not taken (FOOD-44)
    ...(carries ? [{ itemId, field: "intake", bool: false, source: COOKED }] : []),
  ];
}

async function make(
  w: Writer,
  recipeId: string,
  grams: number,
  today: IsoDate,
  id: string,
) {
  const r = (await readCookable(w.db, w.owner, today, [recipeId])).get(recipeId);
  if (!r) return no("gone");
  if (!r.pot) return no("empty");
  if (!weighs(r.pot, grams)) return no("weight");
  if (await liveTwin(w.db, w.owner, "food", r.name, null)) return no("taken", r.name);
  await w.add(catalogItems, [{ id, catalog: "food", name: r.name, basedOnId: recipeId }]);
  await w.add(catalogValues, [
    { itemId: id, field: "unit", text: "g" },
    // its preps are those of a thing already cooked: kept, and warmed (FD-96)
    { itemId: id, field: START_FIELD, text: "giàCotto" },
    ...rowsOf(id, r.pot, grams),
  ]);
  return { ok: true as const, before: [] };
}

async function weighAgain(w: Writer, foodId: string, grams: number, today: IsoDate) {
  const had = await w.db
    .select({
      recipeId: dish.id,
      field: catalogValues.field,
      source: catalogValues.source,
    })
    .from(catalogItems)
    .innerJoin(dish, isFrom)
    .innerJoin(
      catalogValues,
      and(ownedBy(catalogValues, w.owner), eq(catalogValues.itemId, catalogItems.id)),
    )
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        eq(catalogItems.id, foodId),
        eq(catalogItems.catalog, "food"),
        isNull(catalogItems.deletedAt),
      ),
    );
  // a copy of a cooked food is based on a food: it has no ricetta to weigh again
  if (!had.some((v) => v.field === COOKED_WEIGHT)) return no("gone");
  const { recipeId } = had[0]!;
  const r = (await readCookable(w.db, w.owner, today, [recipeId])).get(recipeId);
  if (!r) return no("gone");
  if (!r.pot) return no("empty");
  if (!weighs(r.pot, grams)) return no("weight");
  // what was typed on it since is the person's, and stays
  const theirs = new Set(
    had.flatMap((v) =>
      FROM_DISH.includes(v.source) || v.field === COOKED_WEIGHT ? [] : [v.field],
    ),
  );
  const rows = rowsOf(foodId, r.pot, grams).filter((v) => !theirs.has(v.field));
  await keepSaid(w, [foodId], async () => {
    await w.drop(
      catalogValues,
      and(
        eq(catalogValues.itemId, foodId),
        or(
          inArray(catalogValues.source, FROM_DISH),
          eq(catalogValues.field, COOKED_WEIGHT),
        ),
      )!,
    );
    await w.add(catalogValues, rows);
  });
  return { ok: true as const, before: [] };
}

export const cookDishVerb = defineVerb({
  name: "cookDish",
  input: z.object({
    /** The ricetta that becomes an ingrediente; or, `again`, the cooked food weighed again. */
    id: z.uuid(),
    again: z.boolean(),
    grams: z.number().finite(),
    today: isoDay,
    asked: askedIds.optional(),
  }),
  write: async (w, { id, again, grams, today, asked }, given): Promise<Cooked> => {
    // one at a time: the same sent twice waits here for the first, then finds it (ADR-0070)
    await lockOwner(w.db, w.owner);
    const lost = asked ? await wroteBy(w.db, w.owner, [...asked.lost, asked.id]) : [];
    const before = lost.flatMap((l) => l.rows);
    if (lost.some((l) => l.id === asked?.id)) return { ok: true, before };
    const r = again
      ? await weighAgain(w, id, grams, today)
      : await make(w, id, grams, today, given ?? crypto.randomUUID());
    return r.ok ? { ok: true, before } : r;
  },
});

/** The same, by the screen's one command. */
export async function cookDish(
  db: Db,
  owner: Owner,
  p: z.infer<typeof cookDishVerb.input>,
): Promise<Cooked> {
  const r = await run(db, owner, cookDishVerb, p, { changeId: p.asked?.id });
  if (!r.ok) throw new Error(`cookDish: ${r.refused} ${r.detail}`);
  return r.value;
}
