/**
 * core/food/way-verbs.ts — a new ricetta of a dish (MOD-21, OBJ-88, Q-565 (b)), as «+» on a food's
 * brands makes one (`createProductFrom`): its name, and whole lines copied from the ricetta he starts
 * from; and a saved meal of his joined to a dish as one (`makeWayOf`, «È una ricetta di…», Q-569 (a)).
 * Through the verbs' door (PAT-24), so «Annulla» takes it back.
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import * as z from "zod";
import { liveItem, liveTwin } from "../catalog/live";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { WAY_FIELD } from "../kinds/object-types";
import { levelOf } from "../kinds/traits";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import type { Part } from "../catalog/family";
import { mergeIn } from "../catalog/merge";
import { joinRepeats } from "../plans/join-repeats";
import { ESTIMATE_MARK, readRecipeFamily, roughNumbers } from "./recipes";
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
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<{ id: string } | "taken" | "gone"> =>
  call(db, owner, createWayVerb, { dishId, name, fromId }, undefined, id);

/** Who reads, in a verb's transaction or not. */
type On = Pick<Writer, "db" | "owner">;

/**
 * The name two ricette in use under the dish would both have once the meal is joined to it; null for
 * none. An archived one of a name in use stops nothing, and nobody sees it to mend it: it takes a number
 * (`renamed`; their index counts it). `folded`: the meal's that become one of the dish's.
 */
async function namesClash(
  w: On,
  mealId: string,
  dishId: string,
  folded: readonly string[] = [],
): Promise<{ twice: string | null; renamed: { id: string; name: string }[] }> {
  const both = [mealId, dishId];
  // the dish's first ricetta goes by its own name, once it has one
  const first = sql`coalesce(case when ${catalogItems.id} = ${dishId} then nullif(${catalogValues.text}, '') end, ${catalogItems.name})`;
  const rows = await w.db
    .select({
      id: catalogItems.id,
      name: sql<string>`${first}`,
      key: sql<string>`lower(${first})`,
      archivedAt: catalogItems.archivedAt,
    })
    .from(catalogItems)
    .leftJoin(
      catalogValues,
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, catalogItems.id),
        eq(catalogValues.field, WAY_FIELD),
      ),
    )
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        or(inArray(catalogItems.id, both), inArray(catalogItems.parentId, both)),
        isNull(catalogItems.deletedAt),
      ),
    )
    .orderBy(catalogItems.createdAt, catalogItems.id);
  const its = rows.filter((r) => !folded.includes(r.id));
  // those in use first: an archived one gives its name up to them
  its.sort((a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt));
  const again = its.filter((x, i) => its.findIndex((y) => y.key === x.key) < i);
  const twice = again.find((x) => !x.archivedAt)?.name ?? null;
  const taken = new Set(its.map((x) => x.key));
  const renamed = again.map(({ id, name }) => {
    let n = 2;
    while (taken.has(`${name} ${n}`.toLowerCase())) n += 1;
    taken.add(`${name} ${n}`.toLowerCase());
    return { id, name: `${name} ${n}` };
  });
  return { twice, renamed };
}

/** The archived ricette of a name in use, each under its new one, before they are under one dish. */
async function rename(w: Writer, renamed: readonly { id: string; name: string }[]) {
  for (const { id, name } of renamed)
    await w.change(catalogItems, eq(catalogItems.id, id), { name });
}

/** The meal and what is under it, under the dish: the binned ones too, so put back each is there. */
const putUnder = (w: Writer, mealId: string, dishId: string) =>
  w.changeLater(
    catalogItems,
    or(eq(catalogItems.parentId, mealId), eq(catalogItems.id, mealId))!,
    {
      parentId: dishId,
      catalog: sql`case when ${catalogItems.id} = ${mealId} then 'recipe_way' else ${catalogItems.catalog} end`,
    } as never,
  );

/**
 * «È una ricetta di…» (Q-569 (a), MOD-21): a saved meal of his becomes a ricetta of another dish. Its
 * row stays the same row, one level down, so nothing that names it moves: its voci (their name and
 * totals), the meals holding it as a line, a blocco. Its own ricette go under the dish beside it, an
 * archived one still archived. «taken»: two in use, the dish's first way too, have one name.
 * «gone»: not two different live meals out of the archive (a joined one would come back unasked, or
 * leave the lists with its dish).
 */
export const makeWayOfVerb = defineVerb({
  name: "makeWayOf",
  input: z.object({ mealId: z.string(), dishId: z.string() }),
  write: async (w, { mealId, dishId }): Promise<"ok" | "taken" | "gone"> => {
    const both = [mealId, dishId];
    const dishes = await w.db
      .select({ id: catalogItems.id })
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
    if (dishes.length < 2) return "gone";
    const { twice, renamed } = await namesClash(w, mealId, dishId);
    if (twice !== null) return "taken";
    await rename(w, renamed);
    await putUnder(w, mealId, dishId);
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
 * The same numbers and the same weight, two rough ones (RP-01 of W-286): one with a number the other
 * has not is another, and two with none are not known to be one (FD-06).
 */
function sameNumbers(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>) {
  return a.size > 0 && a.size === b.size && [...a].every(([f, n]) => b.get(f) === n);
}

/** Each ricetta of the meal, its first too, made as one of the dish's: with that one. */
async function twinsOf(
  w: On,
  { family, partsOf, mealEstimates }: Awaited<ReturnType<typeof readRecipeFamily>>,
  mealId: string,
  dishId: string,
) {
  const ways = (id: string) => [
    id,
    ...[...family].flatMap(([x, i]) => (i.parentId === id && !i.archived ? [x] : [])),
  ];
  const [mine, there] = [ways(mealId), ways(dishId)];
  const rough = (ids: string[]) => ids.filter((x) => mealEstimates.has(x));
  // read only where there is one of each to compare
  const both =
    rough(mine).length && rough(there).length ? rough([...mine, ...there]) : [];
  const numbers = await roughNumbers(w.db, w.owner, both);
  const alike = (a: string, b: string) => {
    const [x, y] = [numbers.get(a), numbers.get(b)];
    return x && y ? sameNumbers(x, y) : sameFoods(partsOf(a), partsOf(b));
  };
  const twins = new Map<string, string>();
  for (const x of mine) {
    const twin = there.find((y) => alike(x, y));
    if (twin) twins.set(x, twin);
  }
  return { twins, all: twins.size === mine.length };
}

/** How the two would be joined, read before anything is written; null: not two live dishes. */
async function joining(w: On, mealId: string, dishId: string) {
  const read = await readRecipeFamily(w.db, w.owner);
  const isDish = (id: string) => {
    const i = read.family.get(id);
    return !!i && levelOf(i.catalog) === 0 && !i.archived;
  };
  if (mealId === dishId || !isDish(mealId) || !isDish(dishId)) return null;
  const { twins, all } = await twinsOf(w, read, mealId, dishId);
  const more = [...read.family.values()].some((i) => i.parentId === mealId);
  // alone and made alike, it brings no name
  const names = more || !twins.has(mealId);
  const clash = names ? await namesClash(w, mealId, dishId, [...twins.keys()]) : null;
  return { twins, all, clash: clash?.twice ?? null, renamed: clash?.renamed ?? [] };
}

/** The name `joinMeal` was refused for, «taken»: two ricette would both have it (PA-07 of W-286). */
export const nameTwice = async (db: Db, owner: Owner, mealId: string, dishId: string) =>
  (await joining({ db, owner }, mealId, dishId))?.clash ?? null;

/**
 * Two saved meals that are one dish (change 2026-12-24-recipe-rough, R1 and R2), asked of no kind:
 * each ricetta of the meal, its first too, made as one of the dish's becomes that one, its days with
 * it; made otherwise, it is a ricetta beside them (PA-06 of W-286). A repeat at the other's own hour
 * becomes the other's (PA-32, PL-44). «Annulla» puts either back.
 */
export const joinMealVerb = defineVerb({
  name: "joinMeal",
  input: z.object({ mealId: z.string(), dishId: z.string(), at: time }),
  write: async (
    w,
    { mealId, dishId, at },
  ): Promise<"same" | "way" | "taken" | "gone"> => {
    const how = await joining(w, mealId, dishId);
    if (!how) return "gone";
    if (how.clash !== null) return "taken";
    const { twins, all } = how;
    const own = twins.get(mealId);
    await rename(w, how.renamed);
    const fold = async (goneId: string, keepId: string) =>
      (await mergeIn(w, keepId, goneId, at, { ways: true })) !== null;
    for (const [goneId, keepId] of twins)
      if (goneId !== mealId)
        await joinRepeats(w, { goneId, keepIds: [keepId], at }, async () => {
          const done = await fold(goneId, keepId);
          // out of the live names, as a marca folded with its ingrediente (`merge.ts`)
          await w.change(catalogItems, eq(catalogItems.id, goneId), { deletedAt: at });
          return done;
        });
    await joinRepeats(
      w,
      { goneId: mealId, keepIds: [dishId, ...(own ? [own] : [])], at },
      async () => {
        // `joining` asked already all that `makeWayOf` would
        if (!own) {
          await putUnder(w, mealId, dishId);
          return true;
        }
        // what is under it goes to the dish, never under a ricetta (MOD-21)
        if (own !== dishId)
          await w.change(catalogItems, eq(catalogItems.parentId, mealId), {
            parentId: dishId,
          });
        return fold(mealId, own);
      },
    );
    return all ? "same" : "way";
  },
});

/** The saved meal `mealId` and the dish `dishId` as one dish (`joinMealVerb`). */
export const joinMeal = (db: Db, owner: Owner, mealId: string, dishId: string) =>
  call(db, owner, joinMealVerb, { mealId, dishId, at: new Date() });
