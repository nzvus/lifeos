"use server";
/**
 * ⊕ → «Assunzione» (FOOD-44, ADR-0060): one tap logs an item at its dose and
 * goes back to the day with its toast; «Nuova assunzione» makes the item —
 * a food whose values per 100 come from what one dose carries.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { loggedHref } from "@/app/_server/undo";
import { createFood, setIntake } from "@lifeos/core/food/edit";
import { recipeName } from "@lifeos/core/food/recipes";
import type { IntakeFormState } from "@/features/food/IntakeForm";
import { addWater, logIntake } from "../../oggi/[[...day]]/actions";

export async function logIntakeAndBack(
  day: string,
  drawnToday: boolean,
  foodId: string,
): Promise<void> {
  const made = await logIntake(day, foodId, { drawnToday });
  redirect(made ? loggedHref("/oggi/" + (made.day ?? day), made) : "/oggi/" + day);
}

/** Water from the same door: the water kind (E10), 250 ml. */
export async function waterAndBack(day: string, drawnToday: boolean): Promise<void> {
  const made = await addWater(day, 250, { drawnToday });
  redirect("/oggi/" + (made?.day ?? day));
}

const NUM = /^\d{1,5}(\.\d{1,3})?$/;

/** Per dose → per 100 of the food's unit. */
const per100 = (x: string, dose: string) =>
  String(Math.round((Number(x) / Number(dose)) * 100 * 1000) / 1000);

export async function newIntake(
  back: string,
  prev: IntakeFormState,
  data: FormData,
): Promise<IntakeFormState> {
  const form = Object.fromEntries(
    // a comma is a decimal's only in a number
    Object.entries(formOf(data)).map(([k, v]) => [
      k,
      /^[\d.,\s]*$/.test(v) ? v.trim().replace(",", ".") : v.trim(),
    ]),
  );
  const errors: Record<string, string> = {};
  const name = recipeName(form["name"] ?? "");
  if (!name.ok) errors["name"] = "Dai un nome, per esempio Caffè o Magnesio.";
  const dose = form["dose"] ?? "";
  if (!NUM.test(dose) || !(Number(dose) > 0))
    errors["dose"] = "Quanto pesa una dose, per esempio 7,2 o 3.";
  for (const f of ["kcal", "caffeine", "creatine"])
    if (form[f] && !NUM.test(form[f]!))
      errors[f] = "Scrivi un numero, per esempio 2 o 0,5.";
  if (Object.keys(errors).length > 0 || !name.ok)
    return { errors, values: form, n: prev.n + 1 };
  const unit = form["unit"] === "ml" ? "ml" : "g";
  const db = await getDb();
  const owner = await requireOwner();
  const extra: Record<string, string> = {};
  if (form["caffeine"]) extra["caffeine"] = per100(form["caffeine"], dose);
  if (form["creatine"]) extra["creatine"] = per100(form["creatine"], dose);
  const made = await createFood(
    db,
    owner,
    name.name,
    unit,
    { kcal: form["kcal"] ? per100(form["kcal"], dose) : "0" },
    null,
    extra,
  );
  if (made === "taken")
    return {
      errors: { name: "Hai già un ingrediente con questo nome." },
      values: form,
      n: prev.n + 1,
    };
  await setIntake(db, owner, made.id, {
    intake: true,
    dose,
    doseName: (form["doseName"] ?? "").slice(0, 30) || null,
  });
  revalidatePath("/", "layout");
  redirect(back);
}
