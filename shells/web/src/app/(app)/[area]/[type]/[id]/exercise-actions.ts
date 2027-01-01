"use server";
/**
 * «+ Nuovo esercizio» in the Library (W-42, PAT-60, VIS-110): made with only its name, as a cibo
 * is; its movimento, attrezzo and lati are then changed in its box (PAT-13).
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { recipeName } from "@lifeos/core/food/recipes";
import { thingOnce } from "@lifeos/core/catalog/once";
import { createExercise } from "@lifeos/core/training";
import { training } from "@/i18n/training";
import type { MadeInPlace } from "./food-actions";

const W = training.exercise.make;

export async function newExercise(name: string, id?: string): Promise<MadeInPlace> {
  const n = recipeName(name);
  if (!n.ok) return { refused: n.error === "empty" ? W.noName : W.long };
  const db = await getDb();
  const owner = await requireOwner();
  const none = { pattern: null, equipment: null, sides: "both" } as const;
  const made = await thingOnce(
    db,
    owner,
    id,
    (id) => createExercise(db, owner, n.name, none, id),
    (id) => ({ id }),
    undefined,
    n.name,
  );
  if (made === "taken") return { refused: W.taken };
  revalidatePath("/", "layout");
  return { made: n.name };
}
