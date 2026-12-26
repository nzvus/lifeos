"use server";
/**
 * A saved meal made or changed in the composer (ledger FOOD-42): the same
 * lines and estimate checks as a meal of the day (`formLines`, the catalog
 * read again here), its name new among the person's saved meals, and no
 * day entry written. «Parti da…» keeps the meal it started from
 * (`based_on`, FOOD-33: no «Duplica»).
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { loggedHref } from "@/app/_server/undo";
import { ownerToday } from "@/app/_server/clock";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import {
  createEstimateRecipe,
  createRecipe,
  recipeName,
  recipeNameTaken,
  replaceRecipe,
} from "@lifeos/core/food/recipes";
import type { MealState } from "@/features/food/Composer";
import { parseLines, RECIPE_WORDS } from "@/features/food/composer";
import { errorsAt, mealOver, savedMeal } from "@/features/food/meal-form";
import { OPENED, openedOf } from "@/features/typed-over";
import { formLines } from "../../../aggiungi/pasto/meal-input";
import { readRecipeName } from "@lifeos/core/food/kin";
import { logNow } from "@/app/(app)/oggi/[[...day]]/actions";

const NO_FOOD = "Aggiungi almeno un ingrediente, o scrivi una stima.";

/**
 * `id`: the meal being changed, whose longer old name may stay (the name cap, §158), and whose
 * name and foods left as they were opened stay as they are now (MOD-11).
 */
async function read(prev: MealState, data: FormData, id?: string) {
  const owner = await requireOwner();
  const db = await getDb();
  const typed = formOf(data);
  const drawn = parseLines(typed["lines"] ?? "");
  const today = await ownerToday();
  const choices = await readFoodChoices(db, owner, today);
  const { form, lines } = id
    ? mealOver(
        prev,
        typed,
        savedMeal(await readRecipeChoices(db, owner, today, choices), id, true),
      )
    : { form: typed, lines: drawn.map((l, at) => ({ ...l, at })) };
  const checked = formLines(form, lines, choices);
  const name = recipeName(
    form["recipeName"] ?? "",
    id ? await readRecipeName(db, owner, id) : null,
  );
  const errors: Record<string, string> = checked.ok
    ? {}
    : errorsAt(checked.errors, lines);
  if (!name.ok) errors["recipeName"] = RECIPE_WORDS[name.error];
  if (checked.ok && !checked.estimate && !checked.lines.some((l) => l.itemId))
    errors["lines"] = NO_FOOD;
  const again = (more: Record<string, string> = {}): MealState => ({
    errors: { ...errors, ...more },
    values: { ...typed, [OPENED]: openedOf(prev) },
    lines: drawn,
    n: prev.n + 1,
  });
  return { owner, db, form, today, choices, checked, name, errors, again };
}

/** «+ Nuovo pasto» or «Parti da…» (`basedOn`): a new saved meal, then its page. */
export async function createSaved(
  basedOn: string | null,
  prev: MealState,
  data: FormData,
): Promise<MealState> {
  const r = await read(prev, data);
  if (!r.checked.ok || !r.name.ok || Object.keys(r.errors).length > 0) return r.again();
  if (await recipeNameTaken(r.db, r.owner, r.name.name))
    return r.again({ recipeName: RECIPE_WORDS.taken });
  // «Parti da…» only from a live saved meal of the person's own.
  const recipes = everyWay(await readRecipeChoices(r.db, r.owner, r.today, r.choices));
  const base = recipes.some((x) => x.recipeId === basedOn) ? basedOn : null;
  const id = r.checked.estimate
    ? await createEstimateRecipe(r.db, r.owner, r.name.name, r.checked.lines[0]!.per100)
    : await createRecipe(r.db, r.owner, r.name.name, r.checked.lines, base);
  revalidatePath("/", "layout");
  redirect("/cibo/pasto/" + id);
}

/** «Modifica» on a saved meal: its name and foods (or totals) written again. */
export async function replaceSaved(
  id: string,
  prev: MealState,
  data: FormData,
): Promise<MealState> {
  const r = await read(prev, data, id);
  if (!r.checked.ok || !r.name.ok || Object.keys(r.errors).length > 0) return r.again();
  const done = await replaceRecipe(r.db, r.owner, id, r.name.name, r.checked);
  if (done === "taken") return r.again({ recipeName: RECIPE_WORDS.taken });
  if (done === "gone") return r.again({ form: "Questo pasto non c’è più." });
  if (done === "empty") return r.again({ lines: NO_FOOD });
  revalidatePath("/", "layout");
  redirect("/cibo/pasto/" + id);
}

/**
 * «Registra» on a meal saved's page: logged now by the one verb (PAT-60, Q-178 (a)), then Today,
 * whose `?fatto` toast says it with «Annulla» (capture.md §6); false when refused. `made`: its
 * entry's id, made by the tap: tried again, it is stored once.
 */
export async function logRecipeNow(id: string, made: string): Promise<false> {
  // the key checked by `logPick` (an item id or refused)
  const p = await logNow("item:" + id, { id: made });
  if (!("id" in p)) return false;
  redirect(loggedHref("/oggi", p));
}
