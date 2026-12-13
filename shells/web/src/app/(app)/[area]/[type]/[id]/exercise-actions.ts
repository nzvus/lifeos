"use server";
/** «Nuovo esercizio» (`/corpo/esercizio/nuovo`, PAT-04, PAT-11): the form checked, then created. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { GUIDES, SIDES, type GuideKey } from "@lifeos/core/engines/training";
import { recipeName } from "@lifeos/core/food/recipes";
import { createExercise, EQUIPMENT } from "@lifeos/core/training";
import type { ExerciseFormState } from "@/features/library/ExerciseForm";

export async function saveExercise(
  prev: ExerciseFormState,
  data: FormData,
): Promise<ExerciseFormState> {
  const owner = await requireOwner();
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  const again = (errors: Record<string, string>) => ({
    errors,
    values: form,
    n: prev.n + 1,
  });
  const name = recipeName(form["name"] ?? "");
  if (!name.ok)
    return again({
      name:
        name.error === "empty"
          ? "Dai un nome all’esercizio."
          : "Al massimo 80 caratteri.",
    });
  const pattern =
    (form["pattern"] ?? "") in GUIDES ? (form["pattern"] as GuideKey) : null;
  const equipment = EQUIPMENT.find((x) => x === form["equipment"]) ?? null;
  const made = await createExercise(await getDb(), owner, name.name, {
    pattern,
    equipment,
    sides: SIDES.find((x) => x === form["sides"]) ?? "both",
  });
  if (made === "taken") return again({ name: "Hai già un esercizio con questo nome." });
  revalidatePath("/", "layout");
  redirect("/corpo/esercizio/" + made.id);
}
