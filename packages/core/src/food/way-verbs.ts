/**
 * core/food/way-verbs.ts — a new ricetta of a dish (MOD-21, OBJ-88, Q-565 (b)), as «+» on a food's
 * brands makes one (`createProductFrom`): its name, and whole lines copied from the ricetta he starts
 * from; and a saved meal of his joined to a dish as one (`makeWayOf`, «È una ricetta di…», Q-569 (a)).
 * Through the verbs' door (PAT-24), so «Annulla» takes it back.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { liveItem, liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { WAY_FIELD } from "../kinds/object-types";
import { call, defineVerb, within } from "../verbs/door";
import type { Part } from "../catalog/family";
import { mergeIn } from "../catalog/merge";
import { joinRepeats } from "../plans/join-repeats";
import { ESTIMATE_MARK, readRecipeFamily } from "./recipes";
import { MEAL_ESTIMATE_FIELDS } from "./meal-estimate";
import { presetPreps } from "./states";

export const createWayVerb = defineVerb({
  name: "createWay",
  input: z.object({ dishId: z.string(), name: z.string(), fromId: z.string() }),
  write: async (w, { dishId, name, fromId }, given) => {
    const dish = await liveItem(w.db, w.owner, dishId, "recipe");
    const from =
      fromId === dishId ? dish : await liveItem(w.db, w.owner, fromId, "recipe_way");
    if (!dish || !from || (fromId !== dishId && from.parentId !== dishId))
      return "gone" as const;
    const copied = [ESTIMATE_MARK, ...MEAL_ESTIMATE_FIELDS];
    const values = await w.db
      .select()
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          inArray(catalogValues.itemId, [dishId, fromId]),
          inArray(catalogValues.field, [WAY_FIELD, ...copied]),
        ),
      );
    // the first way's name is the dish's until it is given one
    const first =
      values.find((v) => v.itemId === dishId && v.field === WAY_FIELD)?.text ?? dish.name;
    if (
      first.toLowerCase() === name.toLowerCase() ||
      (await liveTwin(w.db, w.owner, "recipe_way", name, dishId))
    )
      return "taken" as const;
    const [row] = await w.add(catalogItems, [
      {
        ...(given ? { id: given } : {}),
        catalog: "recipe_way",
        name,
        parentId: dishId,
        basedOnId: fromId,
      },
    ]);
    const id = row!.id;
    await w.add(
      catalogValues,
      values
        .filter((v) => v.itemId === fromId && copied.includes(v.field))
        .map((v) => ({ ...v, itemId: id })),
    );
    const parts = await w.db
      .select()
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, fromId)));
    await w.add(
      catalogParts,
      parts.map((p) => ({ ...p, itemId: id })),
    );
    return { id };
  },
});

/** A new ricetta of `dishId` named `name`, its lines those of `fromId` (the dish: its first way). */
export const createWay = (
  db: Db,
  owner: Owner,
  dishId: string,
  name: string,
  fromId: string,
): Promise<{ id: string } | "taken" | "gone"> =>
  call(db, owner, createWayVerb, { dishId, name, fromId });

/**
 * «È una ricetta di…» (Q-569 (a), MOD-21): a saved meal of his becomes a ricetta of another dish. Its
 * row stays the same row, one level down, so nothing that names it moves: its voci (their name and
 * totals), the meals holding it as a line, a blocco. Its own ricette go under the dish beside it, an
 * archived one still archived. «taken»: two of them, or one and the dish's first way, have one name.
 * «gone»: not two different live meals out of the archive (a joined one would come back unasked, or
 * leave the lists with its dish).
 */
export const makeWayOfVerb = defineVerb({
  name: "makeWayOf",
  input: z.object({ mealId: z.string(), dishId: z.string() }),
  write: async (w, { mealId, dishId }): Promise<"ok" | "taken" | "gone"> => {
    const both = [mealId, dishId];
    const dishes = await w.db
      .select({ id: catalogItems.id, name: sql<string>`lower(${catalogItems.name})` })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          inArray(catalogItems.id, both),
          eq(catalogItems.catalog, "recipe"),
          isNull(catalogItems.deletedAt),
          isNull(catalogItems.archivedAt),
        ),
      );
    const meal = dishes.find((d) => d.id === mealId);
    const dish = dishes.find((d) => d.id === dishId);
    if (!meal || !dish || mealId === dishId) return "gone";
    const ways = await w.db
      .select({ name: sql<string>`lower(${catalogItems.name})` })
      .from(catalogItems)
      .where(
        and(
          ownedBy(catalogItems, w.owner),
          inArray(catalogItems.parentId, both),
          isNull(catalogItems.deletedAt),
        ),
      );
    const [first] = await w.db
      .select({ name: sql<string>`lower(${catalogValues.text})` })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, w.owner),
          eq(catalogValues.itemId, dishId),
          eq(catalogValues.field, WAY_FIELD),
        ),
      );
    const names = [first?.name ?? dish.name, meal.name, ...ways.map((x) => x.name)];
    if (new Set(names).size < names.length) return "taken";
    // the binned ones too: put back, each is under the dish
    await w.change(catalogItems, eq(catalogItems.parentId, mealId), { parentId: dishId });
    await w.change(catalogItems, eq(catalogItems.id, mealId), {
      catalog: "recipe_way",
      parentId: dishId,
    });
    return "ok";
  },
});

/** The saved meal `mealId` a ricetta of the dish `dishId` (`makeWayOfVerb`). */
export const makeWayOf = (
  db: Db,
  owner: Owner,
  mealId: string,
  dishId: string,
): Promise<"ok" | "taken" | "gone"> => call(db, owner, makeWayOfVerb, { mealId, dishId });

/**
 * The same foods in the same amounts, in any order, each on the same marca and confezione and with the
 * same stati: one ricetta written twice. A line that differs in one of them is another way of making
 * it, as the box draws it (PA-02 of W-286; web `way-of.tsx` `said`).
 */
type SaidPart = Pick<Part, "partItemId" | "quantity"> & Partial<Pick<Part, "defaults">>;
export function sameFoods(
  a: readonly SaidPart[] | null,
  b: readonly SaidPart[] | null,
): boolean {
  const said = (xs: typeof a) =>
    (xs ?? [])
      .map((p) =>
        JSON.stringify([
          p.partItemId,
          Number(p.quantity ?? 0),
          p.defaults?.["preferredProduct"] ?? null,
          p.defaults?.["preferredFormat"] ?? null,
          presetPreps(p.defaults ?? {}) ?? [],
        ]),
      )
      .sort()
      .join("|");
  return !!a?.length && said(a) === said(b);
}

/**
 * Two saved meals that are one dish (change 2026-12-24-recipe-rough, R1 and R2), asked of no kind:
 * the meal made as the dish, or as one of its ricette, becomes that one, its days with it; made
 * otherwise, it is a ricetta beside them (`makeWayOf`). Its repeat at the dish's own hour becomes the
 * dish's (PA-32, PL-44). «Annulla» puts either back.
 */
export const joinMealVerb = defineVerb({
  name: "joinMeal",
  input: z.object({ mealId: z.string(), dishId: z.string(), at: time }),
  write: async (
    w,
    { mealId, dishId, at },
  ): Promise<"same" | "way" | "taken" | "gone"> => {
    const { family, partsOf } = await readRecipeFamily(w.db, w.owner);
    const under = (id: string) =>
      [...family].filter(([, i]) => i.parentId === id).map(([x]) => x);
    const mine = partsOf(mealId);
    const twin =
      under(mealId).length > 0
        ? undefined
        : [dishId, ...under(dishId)].find((x) => sameFoods(mine, partsOf(x)));
    const join = async () => {
      if (twin === dishId)
        return (await mergeIn(w, dishId, mealId, at)) ? "same" : "gone";
      const r = await within(w, makeWayOfVerb, { mealId, dishId });
      if (r !== "ok") return r;
      if (twin === undefined) return "way";
      return (await mergeIn(w, twin, mealId, at)) ? "same" : "gone";
    };
    let did: Awaited<ReturnType<typeof join>> = "gone";
    const keepIds = [dishId, ...(twin ? [twin] : [])];
    await joinRepeats(w, { goneId: mealId, keepIds, at }, async () => {
      did = await join();
      return did === "same" || did === "way";
    });
    return did;
  },
});

/** The saved meal `mealId` and the dish `dishId` as one dish (`joinMealVerb`). */
export const joinMeal = (db: Db, owner: Owner, mealId: string, dishId: string) =>
  call(db, owner, joinMealVerb, { mealId, dishId, at: new Date() });
