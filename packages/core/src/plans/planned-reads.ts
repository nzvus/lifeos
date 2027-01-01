/**
 * core/plans/planned-reads.ts — what the rows of a day still to be written read (`plannedRows`,
 * `write-day.ts`): the user's kinds, and as they are due the foods with their packs, the pasti, the
 * routines' exercises, the percorsi. `readPlanned`: one by one, as Oggi's page reads them, each kept
 * and asked again by the page itself; `readPlannedOnce`: in one statement, for a verb, that reads
 * inside its transaction, where nothing is kept (as `plan-day-once.ts`, W-280 (5)).
 */
import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { itemValues, itemValuesAsked } from "../catalog/item-values";
import { readUserKinds } from "../day";
import { clockFrom, clockJson } from "../day/read";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, settings } from "../db/schema";
import { together } from "../db/together";
import type { IsoDate } from "../engines/time";
import { readFoodChoices, readRecipeChoices } from "../food/catalog";
import type { FoodChoice, RecipeChoice } from "../food/choices";
import { formatPrices } from "../food/cost";
import { choicesFrom, foodParts, packsFrom } from "../food/foods-asked";
import { dishParts, recipesFrom } from "../food/recipe-choices";
import { onBrands, onUsualBrand, packUsesFrom } from "../food/usual-brand";
import { everyWay } from "../food/ways";
import { ownedBy, type Owner } from "../identity/owner";
import type { UserKindRow } from "../kinds";
import { runExercise } from "../training/run";
import type { Writer } from "../verbs/writer";
import { among } from "./items";
import type { KnownClock } from "./plan-day-once";
import type { OnBrand } from "./repeat-lines";

/** What the rows due hold: nothing is read for what none has. */
type Due = {
  /** The foods of the lines repeated. */
  foods: readonly string[];
  /** The pasti saved; what they hold is due too. */
  meals: readonly string[];
  routines: readonly string[];
  routes: readonly string[];
};
type Read = {
  kinds: UserKindRow[];
  /** At least those of the foods due. */
  choices: FoodChoice[];
  /** Every ricetta, whole when it is due. */
  recipes: RecipeChoice[];
  onBrand: OnBrand;
  exercises: Map<string, string[]>;
  along: Map<string, Along>;
};

export async function readPlanned(
  db: Db,
  owner: Owner,
  day: IsoDate,
  due: Due,
): Promise<Read> {
  const kinds = await readUserKinds(db, owner);
  const eats = due.foods.length + due.meals.length > 0;
  const choices = eats ? await readFoodChoices(db, owner, day) : [];
  const recipes = due.meals.length
    ? await readRecipeChoices(db, owner, day, choices)
    : [];
  return {
    kinds,
    choices,
    recipes: everyWay(recipes),
    onBrand: (lines, of, preps) => onUsualBrand(db, owner, day, lines, of, preps),
    exercises: due.routines.length
      ? exercisesFrom(await exercisesAsked(db, owner, due.routines))
      : new Map(),
    along: await alongOf(db, owner, due.routes),
  };
}

/**
 * `of`, with the reads of one thing (`readTapped`): its catalog, live, and the dish's ricette; `held`,
 * with `hold`: the things a row due may name, locked as its foreign keys lock them (`Writer.holds`).
 */
type Once = Read & { of: string | null; ways: string[]; held: string[] };

/** `tapped`: one thing due as whatever it is, with no day read before it: the clock's row too. */
export async function readPlannedOnce(
  db: Db,
  owner: Owner,
  day: IsoDate,
  due: Due,
  p: { known: KnownClock; hold?: boolean } | { tapped: string; by: Writer },
): Promise<Once> {
  const tapped = "tapped" in p ? p.tapped : null;
  const eaten = [...due.foods, ...due.meals];
  const food = eaten.length ? foodParts(db, owner, day, eaten) : null;
  const ask: Pick<Writer, "underLock"> =
    "by" in p ? p.by : { underLock: (parts, names) => together(db, parts, names) };
  const got = await ask.underLock(
    {
      kinds: readUserKinds(db, owner),
      ...food?.parts,
      ...(due.meals.length && dishParts(db, owner, day)),
      ...(due.routines.length && {
        exercises: exercisesAsked(db, owner, due.routines),
      }),
      ...(due.routes.length && {
        routeValues: itemValuesAsked(db, owner, due.routes),
      }),
      ...(tapped && {
        set: db.select({ of: clockJson }).from(settings).where(ownedBy(settings, owner)),
        is: liveAsked(db, owner, tapped),
      }),
      ...("hold" in p && p.hold && { held: namedAsked(db, owner, due, !!food) }),
    },
    food?.names,
  );
  // what was not asked is as nothing found
  const { foods = [], foodValues = [], foodUses = [], bought = [] } = got;
  const { dishes = [], dishParts: held = [], dishUses = [], dishValues = [] } = got;
  const known = "known" in p ? p.known : clockFrom(got.set?.[0]?.of);
  const choices = choicesFrom(foods, foodValues, foodUses, bought, day, known);
  const brands = {
    packs: packsFrom(got.packs ?? [], got.packValues ?? []),
    used: packUsesFrom(got.packUses ?? []),
    prices: formatPrices(bought, day),
  };
  return {
    kinds: got.kinds,
    choices,
    recipes: everyWay(recipesFrom(dishes, held, dishUses, dishValues, choices)),
    onBrand: (lines, of, preps) => onBrands(brands, lines, of, preps),
    exercises: exercisesFrom(got.exercises ?? []),
    along: await alongFrom(db, owner, due.routes, got.routeValues ?? []),
    held: (got.held ?? []).map((x) => x.id),
    of: got.is?.[0]?.catalog ?? null,
    ways: dishes.flatMap((d) => (d.parentId === tapped ? [d.id] : [])),
  };
}

/**
 * All that one tap on a thing of the catalog writes from (`putAndRepeat`), whatever the thing is: in
 * one statement. A stima with ricette under it asks again with their foods: its line is called by its
 * own ricetta's name while another has a food (`withWays`). With the owner's lock, as
 * `readPlanDayOnce` after it: the same thing put twice at once is one repeat (W-280 (6)).
 */
export async function readTapped(w: Writer, today: IsoDate, id: string) {
  const read = (meals: string[]) => {
    const due = { foods: [], meals, routines: [id], routes: [id] };
    return readPlannedOnce(w.db, w.owner, today, due, { tapped: id, by: w });
  };
  const got = await read([id]);
  const guess = got.recipes.some((r) => r.recipeId === id && r.estimate);
  return guess && got.ways.length ? read([id, ...got.ways]) : got;
}

/** What is due, the esercizi of its schede, and its foods with their marche and confezioni: held. */
function namedAsked(db: Db, owner: Owner, due: Due, food: boolean) {
  const own = ownedBy(catalogItems, owner);
  const under = sql`${catalogItems.parentId} in (select id from due)`;
  const brands = db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(and(own, under));
  const lifts = db
    .select({ id: catalogParts.partItemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, owner), among(catalogParts.itemId, due.routines)));
  const its = [
    among(catalogItems.id, [...due.meals, ...due.routines, ...due.routes]),
    ...(due.routines.length ? [inArray(catalogItems.id, lifts)] : []),
    ...(food
      ? [
          sql`${catalogItems.id} in (select id from due)`,
          under,
          inArray(catalogItems.parentId, brands),
        ]
      : []),
  ];
  const all = db.select({ id: catalogItems.id }).from(catalogItems);
  return all.where(and(own, or(...its))).for("key share");
}

const liveAsked = (db: Db, owner: Owner, id: string) =>
  db
    .select({ catalog: catalogItems.catalog })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        isNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
      ),
    );

/** These routines' live exercises, in order. */
const exercisesAsked = (db: Db, owner: Owner, routines: readonly string[]) =>
  db
    .select({ of: catalogParts.itemId, id: catalogParts.partItemId })
    .from(catalogParts)
    .innerJoin(
      catalogItems,
      and(
        eq(catalogItems.id, catalogParts.partItemId),
        ownedBy(catalogItems, owner),
        isNull(catalogItems.archivedAt),
        isNull(catalogItems.deletedAt),
      ),
    )
    .where(and(ownedBy(catalogParts, owner), among(catalogParts.itemId, routines)))
    .orderBy(catalogParts.itemId, catalogParts.position);

function exercisesFrom(rows: Awaited<ReturnType<typeof exercisesAsked>>) {
  const out = new Map<string, string[]>();
  for (const r of rows) out.set(r.of, [...(out.get(r.of) ?? []), r.id]);
  return out;
}

/** A percorso as its add takes it (`logRoute`): a run's esercizio when it is one. */
export type Along = {
  values: Record<string, string>;
  minutes: number | null;
  run: { id: string; name: string } | null;
};

/** These percorsi as they are now; nothing read when there is none. */
const alongOf = async (db: Db, owner: Owner, ids: readonly string[]) =>
  alongFrom(db, owner, ids, await itemValues(db, owner, ids));

/** The same from their values; the esercizio a run is of is read only when one is a run. */
async function alongFrom(
  db: Db,
  owner: Owner,
  ids: readonly string[],
  rows: Awaited<ReturnType<typeof itemValues>>,
) {
  const out = new Map<string, Along>();
  const its = (id: string) => rows.filter((v) => v.itemId === id);
  const runs = rows.some((v) => v.field === "mode" && v.text === "run");
  const run = runs ? await runExercise(db, owner) : undefined;
  for (const id of ids) {
    const said = Object.fromEntries(
      its(id).flatMap((v) => {
        const x = v.num === null ? v.text : String(Number(v.num));
        return x === null ? [] : [[v.field, x]];
      }),
    );
    const { mode = "mixed", distanceKm = "", walkingM = "", durationMin } = said;
    out.set(id, {
      values: { mode, distanceKm, walkingM },
      minutes: durationMin ? Number(durationMin) : null,
      run: mode === "run" ? (run ?? null) : null,
    });
  }
  return out;
}
