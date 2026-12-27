"use server";
/** Saving «Nuovo obiettivo» (V-09): the session's owner, the form checked by core, then created from today. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ownerToday } from "@/app/_server/clock";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { checkGoal, createGoal } from "@lifeos/core/goals";
import { ungrouped } from "@lifeos/kit";
import { madeOf } from "@/features/typed-over";
import type { GoalFormState } from "@/features/progress/GoalForm";

const WORDS = {
  kind: "Scegli cosa.",
  goalKind: "Scegli se perdere, aumentare, mantenere o ricomposizione.",
  value: "Un numero sensato: kg tra 30 e 250, passi tra 500 e 50.000, ore tra 0,5 e 80.",
  by: "Una data dopo oggi, come 2026-12-20.",
};

export async function saveGoal(
  prev: GoalFormState,
  data: FormData,
): Promise<GoalFormState> {
  const owner = await requireOwner();
  const db = await getDb();
  const form = formOf(data);
  const today = await ownerToday();
  const checked = checkGoal(
    {
      kind: form["kind"] ?? "",
      goalKind: form["goalKind"] ?? "",
      // «10.000» steps, as the app writes them; a weight or hours stop under a thousand: refused
      value: ungrouped(form["value"] ?? "", true),
      by: form["by"] ?? "",
      weekdays: form["weekdays"] ?? "",
    },
    today,
  );
  if (!checked.ok)
    return {
      errors: Object.fromEntries(
        Object.keys(checked.at).map((k) => [k, WORDS[k as keyof typeof WORDS]]),
      ),
      values: form,
      n: prev.n + 1,
    };
  await createGoal(db, owner, checked, today, madeOf(data));
  revalidatePath("/", "layout");
  redirect("/oggi/andamento/obiettivi");
}
