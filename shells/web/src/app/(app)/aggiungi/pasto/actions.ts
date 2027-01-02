"use server";
/**
 * Saving a meal from the composer (V-04): the session's owner; the lines
 * the browser sent, each only a choice's key and a quantity, checked
 * against the catalog read again here (the snapshot comes from the server,
 * ADR-0007); the meal's role, time and status checked as any entry's.
 * «Stima a mano» saves the typed totals as one line instead (confidence 0.60),
 * of a saved estimate when it came from one or is saved as one.
 * On an error the composer gets the words and what was typed; on success
 * the day it was for.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { checkEntry, createEntry, updateEntry } from "@lifeos/core/entries";
import { onceById } from "@lifeos/core/entries/once";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import { DISH_WEIGHT_FIELDS } from "@lifeos/core/food/dish-weight";
import { ESTIMATE_CONFIDENCE } from "@lifeos/core/food/meal";
import { kindRegistry } from "@lifeos/core/kinds";
import { errorWords } from "@/features/day/entry-form";
import type { MealState } from "@/features/food/Composer";
import { mealErrors, parseLines } from "@/features/food/composer";
import { madeOf } from "@/features/typed-over";
import { addContext } from "../kinds";
import {
  formLines,
  mealExtras,
  mealInput,
  recipeOf,
  saveAsRecipe,
  weightOf,
} from "./meal-input";

export async function saveMeal(prev: MealState, data: FormData): Promise<MealState> {
  const owner = await requireOwner();
  const db = await getDb();
  const form = formOf(data);
  const made = madeOf(data);
  const lines = parseLines(form["lines"] ?? "");
  const ctx = await addContext(db, owner, form["day"]);
  const choices = await readFoodChoices(db, owner, ctx.today);
  const recipes = everyWay(await readRecipeChoices(db, owner, ctx.today, choices));
  const checkedLines = formLines(form, lines, choices);
  const recipe = recipeOf(form, recipes, form["estimate"] === "yes");
  const entry = checkEntry(
    kindRegistry().get(form["kind"] === "intake" ? "intake" : "meal"),
    mealInput(
      ctx.day,
      form,
      ctx.clock.boundaryMin,
      ctx.roleBounds,
      weightOf(recipes, recipe),
    ),
    ctx.clock,
  );
  const extras = await mealExtras(db, owner, form, made);
  if (!checkedLines.ok || !entry.ok || Object.keys(extras.errors).length > 0) {
    const errors = {
      ...mealErrors(entry.ok ? null : entry.errors, null, errorWords),
      ...(checkedLines.ok ? {} : checkedLines.errors),
      ...extras.errors,
    };
    return { errors, values: form, lines, n: prev.n + 1 };
  }
  const saved = extras.saveAs
    ? await saveAsRecipe(db, owner, extras.saveAs, checkedLines, made)
    : null;
  const meal = {
    ...entry.entry,
    lines: checkedLines.lines,
    itemId: saved ?? recipe,
    ...(checkedLines.estimate ? { confidence: ESTIMATE_CONFIDENCE } : {}),
  };
  // stored once, with what was typed since
  await onceById(
    db,
    owner,
    made,
    (id) => createEntry(db, owner, meal, undefined, undefined, id),
    async (id) => {
      await updateEntry(db, owner, id, meal, [
        "role",
        "servings",
        "estimated",
        ...DISH_WEIGHT_FIELDS,
      ]);
      return id;
    },
  );
  revalidatePath("/", "layout");
  redirect(ctx.day === ctx.today ? "/oggi" : "/oggi/" + ctx.day);
}
