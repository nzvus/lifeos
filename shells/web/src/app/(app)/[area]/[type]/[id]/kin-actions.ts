"use server";
/**
 * A meal's lines from its box in the Library (MOD-23, ADR-0065): a meal put inside another, its
 * × k typed or its line taken out (Q-630 (a)); a food's amount, brand and preps; a new meal.
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { withUndo } from "@/app/_server/undo";
import {
  addParentVerb,
  holdMeal,
  setParentK,
  swapHeld,
  swapParentVerb,
} from "@lifeos/core/food/kin";
import { thingOnce } from "@lifeos/core/catalog/once";
import type { Asked } from "@lifeos/core/sync/asked";
import {
  createRecipe,
  recipeName,
  readRecipe,
  recipeNameTaken,
  setRecipeFood,
  setRecipeFoodBrand,
} from "@lifeos/core/food/recipes";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { isOffered, newLineQty } from "@lifeos/core/food/choices";
import { setRecipeFoodPreps } from "@lifeos/core/food/preset";
import { turnFood, type TurnTo } from "@lifeos/core/food/turn";
import { createWay, joinMeal, nameTwice } from "@lifeos/core/food/way-verbs";
import { readUsualBrand } from "@lifeos/core/food/usual-brand";
import type { Db } from "@lifeos/core/db/db";
import type { Change } from "@lifeos/core/verbs/writer";
import type { Owner } from "@lifeos/core/identity/owner";
import { ownerClock } from "@/app/_server/clock";
import { logicalDay } from "@lifeos/core/engines/time";
import { RECIPE_WORDS } from "@/features/food/composer";
import { food } from "@/i18n/food";
import { objects } from "@/i18n/objects";
import type { VerbAnswer } from "./actions";

/** A held meal's × k typed, or its line taken out (null) with its foods; with its undo. */
export async function heldSet(
  mealId: string,
  heldId: string,
  k: number | null,
): Promise<VerbAnswer> {
  return write((db, owner) => setParentK(db, owner, mealId, heldId, k));
}

/**
 * A meal picked in the lines' search: held as a last line × 1; refused when it would loop. `by`: the
 * screen's id for it, so one asked again after a lost answer is stored once (ADR-0070).
 */
export async function heldAdd(
  mealId: string,
  heldId: string,
  by?: Asked,
): Promise<VerbAnswer> {
  const p = addParentVerb.input.safeParse({
    childId: mealId,
    parentId: heldId,
    asked: by,
  });
  if (!p.success) return { ok: false, refused: "invalid" };
  return once((db, owner) => holdMeal(db, owner, p.data));
}

/** A held meal on another ricetta of its dish, its place and × k kept (Q-695 (a)); `by` as above. */
export async function heldSwap(
  mealId: string,
  heldId: string,
  toId: string,
  by?: Asked,
): Promise<VerbAnswer> {
  const p = swapParentVerb.input.safeParse({
    ...{ childId: mealId, parentId: heldId, toId, asked: by },
  });
  if (!p.success) return { ok: false, refused: "invalid" };
  return once((db, owner) => swapHeld(db, owner, p.data));
}

/** A change that says what its lost commands wrote: one «Annulla» takes them all back. */
async function once(
  change: (db: Db, owner: Owner) => Promise<Change[] | null>,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(
    owner,
    () => change(db, owner),
    (before) => before ?? [],
  );
  if (!value) return { ok: false, refused: "invalid" };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

async function write(
  change: (db: Db, owner: Owner) => Promise<boolean>,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () => change(db, owner));
  if (!value) return { ok: false, refused: "invalid" };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/**
 * «+» on a dish's ricette (MOD-21, W-159): a new one, its lines copied from `fromId`, the most used;
 * `made` its id, on at once; with its undo.
 */
export async function wayAdd(
  dishId: string,
  name: string,
  fromId: string,
  /** Its own, made at the tap (ADR-0070): tried again, it is the one stored. */
  made?: string,
): Promise<VerbAnswer & { made?: string }> {
  const n = recipeName(name);
  if (!n.ok || !UUID.test(dishId) || !UUID.test(fromId))
    return { ok: false, refused: "invalid" };
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () =>
    thingOnce(
      db,
      owner,
      made,
      (id) => createWay(db, owner, dishId, n.name, fromId, id),
      (id) => ({ id }),
      undefined,
      n.name,
    ),
  );
  if (typeof value === "string")
    return { ok: false, refused: value === "taken" ? "name_taken" : "not_found" };
  revalidatePath("/", "layout");
  return { ok: true, undo, made: value.id };
}

/** Two saved meals as one dish (`joinMeal`): one ricetta or two, said back, with its undo. */
export async function mealJoin(
  mealId: string,
  dishId: string,
): Promise<VerbAnswer & { did?: "same" | "way" }> {
  if (!UUID.test(mealId) || !UUID.test(dishId)) return { ok: false, refused: "invalid" };
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () =>
    joinMeal(db, owner, mealId, dishId),
  );
  if (value === "gone") return { ok: false, refused: "not_found" };
  if (value === "taken") {
    const detail = await nameTwice(db, owner, mealId, dishId);
    return { ok: false, refused: "name_taken", ...(detail ? { detail } : {}) };
  }
  revalidatePath("/", "layout");
  return { ok: true, undo, did: value };
}

/** «Tipo» (W-56): a typed pasto made an ingrediente, or back; `doubt` says where it is now. */
export async function mealTurn(
  id: string,
  to: TurnTo,
): Promise<VerbAnswer & { doubt?: string }> {
  const W = food.brands.facts;
  if (!UUID.test(id) || !Object.hasOwn(W.turns, to))
    return { ok: false, refused: W.notTurned.gone };
  const owner = await requireOwner();
  const db = await getDb();
  const { value: r, undo } = await withUndo(owner, () => turnFood(db, owner, id, to));
  if (r.ok) {
    revalidatePath("/", "layout");
    return { ok: true, undo, doubt: W.turned[to] };
  }
  const { refused: why, name = "" } = r;
  return {
    ok: false,
    refused:
      why === "held"
        ? objects.heldIn(name)
        : why === "amount"
          ? W.notTurned.amount(name)
          : W.notTurned[why],
  };
}

/**
 * A meal's food changed in its box (his §169): grams set, a food added, or taken out (null).
 * `"usual"`: a food picked in the add, no amount typed — it starts at his «Di solito» (MOD-51).
 * With its undo.
 */
export async function mealFood(
  id: string,
  key: string,
  quantity: number | null | "usual",
): Promise<VerbAnswer> {
  return write(async (db, owner) => {
    const grams = quantity === "usual" ? await usualGrams(db, owner, key) : quantity;
    // an amount typed is a line's of the box: only a pick adds a second line of a food
    const change = quantity !== "usual";
    return setRecipeFood(db, owner, id, key, grams, await usualOf(db, owner), change);
  });
}

/** How much of a food a meal's new line starts with: his «Di solito» today (MOD-51, PAT-107). */
async function usualGrams(db: Db, owner: Owner, key: string): Promise<number> {
  const { clock } = await ownerClock();
  return newLineQty(await readFoodChoices(db, owner, logicalDay(new Date(), clock)), key);
}

/** Where a meal's new ingredient starts: his usual brand · confezione today (Q-302 (a)). */
async function usualOf(db: Db, owner: Owner) {
  const { clock } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  return (food: string, product?: string) =>
    readUsualBrand(db, owner, today, food, product);
}

/** A meal's food on another of its brands, or none (his §311, Q-51 (a)); with its undo. */
export async function mealFoodBrand(
  id: string,
  key: string,
  product: string | null,
  format: string | null = null,
): Promise<VerbAnswer> {
  return write((db, owner) => setRecipeFoodBrand(db, owner, id, key, product, format));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A meal's line's preset preps (Q-410 (a); his W-146 «presettare i loro stati»): the pick's keys
 * on its own line, by the day's own rule (FD-96); a day's line then starts as eaten after them.
 * False when the pick is refused or the line is not the meal's own.
 */
export async function mealFoodPreps(
  id: string,
  key: string,
  preps: readonly string[],
): Promise<boolean> {
  const ids = typeof key === "string" ? key.split(":") : [];
  if (
    !UUID.test(id) ||
    ids.length < 1 ||
    ids.length > 2 ||
    !ids.every((x) => UUID.test(x)) ||
    !Array.isArray(preps) ||
    preps.length > 4 ||
    !preps.every((k) => typeof k === "string" && /^[A-Za-z]{1,20}$/.test(k))
  )
    return false;
  const { clock } = await ownerClock();
  const ok = await setRecipeFoodPreps(
    await getDb(),
    await requireOwner(),
    logicalDay(new Date(), clock),
    id,
    key,
    preps,
  );
  if (ok) revalidatePath("/", "layout");
  return ok;
}

/**
 * «+ Nuovo pasto» in the Library (his §226–§228, K2): its name, then its first food picked in the
 * search makes it at his «Di solito» of it (MOD-51); the rest is changed in its box. Its name, or why not.
 */
export async function newMeal(
  name: string,
  firstKey: string,
  made?: string,
): Promise<{ made: string } | { refused: string }> {
  const n = recipeName(name);
  if (!n.ok) return { refused: RECIPE_WORDS[n.error] };
  const db = await getDb();
  const owner = await requireOwner();
  if (await recipeNameTaken(db, owner, n.name, made))
    return { refused: RECIPE_WORDS.taken };
  // the food picked is checked before the meal is made: never an empty one left behind
  const { clock } = await ownerClock();
  const foods = await readFoodChoices(db, owner, logicalDay(new Date(), clock));
  if (!foods.some((f) => f.key === firstKey && isOffered(f)))
    return { refused: food.make.foodGone };
  const id = await thingOnce<string | null>(
    db,
    owner,
    made,
    // with no id of its own, the one it made before is not its own either
    async (id) =>
      !id && (await recipeNameTaken(db, owner, n.name))
        ? null
        : createRecipe(db, owner, n.name, [], null, id),
    (id) => id,
    (r) => r === null,
    n.name,
  );
  if (!id) return { refused: RECIPE_WORDS.taken };
  // made the first time with its food, then changed in its box: that stays
  if (id === made && (await readRecipe(db, owner, id))?.parts.length)
    return { made: n.name };
  await setRecipeFood(
    db,
    owner,
    id,
    firstKey,
    newLineQty(foods, firstKey),
    await usualOf(db, owner),
  );
  revalidatePath("/", "layout");
  return { made: n.name };
}
