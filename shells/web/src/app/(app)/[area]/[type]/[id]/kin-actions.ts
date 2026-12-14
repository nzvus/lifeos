"use server";
/**
 * Kinship between meals from their box in the Library (MOD-23, PAT-103, ADR-0065): a parent's
 * multiplier stepped, a parent added, a child made. Each checks the owner and refuses a loop.
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import {
  addChild,
  addParent,
  detachParent,
  linkNear,
  readRecipeName,
  setKin,
} from "@lifeos/core/food/kin";
import {
  createRecipe,
  recipeName,
  recipeNameTaken,
  setRecipeFood,
  setRecipeFoodBrand,
} from "@lifeos/core/food/recipes";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { newLineQty } from "@lifeos/core/food/choices";
import { setRecipeFoodPreps } from "@lifeos/core/food/preset";
import { readUsualBrand } from "@lifeos/core/food/usual-brand";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { ownerClock } from "@/app/_server/clock";
import { logicalDay } from "@lifeos/core/engines/time";
import { RECIPE_WORDS } from "@/features/food/composer";
import { food } from "@/i18n/food";

export async function kinStep(
  childId: string,
  parentId: string,
  k: number,
): Promise<boolean> {
  const ok = await setKin(await getDb(), await requireOwner(), childId, parentId, k);
  if (ok) revalidatePath("/", "layout");
  return ok;
}

export async function kinAddParent(childId: string, parentId: string): Promise<boolean> {
  const ok = await addParent(await getDb(), await requireOwner(), childId, parentId);
  if (ok) revalidatePath("/", "layout");
  return ok;
}

/** A stored parent let go: its foods become the meal's own (W-28, Q-117 (a)). */
export async function kinDetach(childId: string, parentId: string): Promise<boolean> {
  const ok = await detachParent(await getDb(), await requireOwner(), childId, parentId);
  if (ok) revalidatePath("/", "layout");
  return ok;
}

/** The parent offered, linked on his tap (Q-193 (a)); false when it is no longer the offer. */
export async function kinLinkNear(childId: string, parentId: string): Promise<boolean> {
  const ok = await linkNear(await getDb(), await requireOwner(), childId, parentId);
  if (ok) revalidatePath("/", "layout");
  return ok;
}

/** «+ figlio»: the new meal's name, or null. */
export async function kinAddChild(parentId: string): Promise<string | null> {
  const db = await getDb();
  const owner = await requireOwner();
  const id = await addChild(db, owner, parentId);
  if (!id) return null;
  revalidatePath("/", "layout");
  return readRecipeName(db, owner, id);
}

/**
 * A meal's food changed in its box (his §169): grams set, a food added, or taken out (null).
 * `"usual"`: a food picked in the add, no amount typed — it starts at his «Di solito» (MOD-51).
 */
export async function mealFood(
  id: string,
  key: string,
  quantity: number | null | "usual",
): Promise<boolean> {
  const db = await getDb();
  const owner = await requireOwner();
  const grams = quantity === "usual" ? await usualGrams(db, owner, key) : quantity;
  const ok = await setRecipeFood(db, owner, id, key, grams, await usualOf(db, owner));
  if (ok) revalidatePath("/", "layout");
  return ok;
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

/** A meal's food on another of its brands, or none (his §311, Q-51 (a)); false when not. */
export async function mealFoodBrand(
  id: string,
  key: string,
  product: string | null,
  format: string | null = null,
): Promise<boolean> {
  const ok = await setRecipeFoodBrand(
    await getDb(),
    await requireOwner(),
    id,
    key,
    product,
    format,
  );
  if (ok) revalidatePath("/", "layout");
  return ok;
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
): Promise<{ made: string } | { refused: string }> {
  const n = recipeName(name);
  if (!n.ok) return { refused: RECIPE_WORDS[n.error] };
  const db = await getDb();
  const owner = await requireOwner();
  if (await recipeNameTaken(db, owner, n.name)) return { refused: RECIPE_WORDS.taken };
  // the food picked is checked before the meal is made: never an empty one left behind
  const { clock } = await ownerClock();
  const foods = await readFoodChoices(db, owner, logicalDay(new Date(), clock));
  if (!foods.some((f) => f.key === firstKey)) return { refused: food.make.foodGone };
  const id = await createRecipe(db, owner, n.name, []);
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
