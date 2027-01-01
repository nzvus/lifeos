"use server";
/**
 * A routine from its box in the Library (W-42): made with only its name, then one exercise at a
 * time added, moved or taken off. And the old page's form (PAT-62, PAT-16; change
 * 2026-11-07-exercise-scheda): its name through `core/verbs` (create, startFrom, edit), its
 * exercises in order through `core/training` (`setRoutineExercises`), then its page; what was typed
 * comes back on a refusal.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readOrder } from "@lifeos/kit";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { withUndo } from "@/app/_server/undo";
import {
  changeRoutineExercise,
  changeRoutineExerciseVerb,
  setRoutineExercises,
} from "@lifeos/core/training";
import { recipeName } from "@lifeos/core/food/recipes";
import { UUID } from "@lifeos/core/shapes";
import { act, undo } from "@lifeos/core/verbs";
import type { RoutineState } from "@/features/training/RoutineComposer";
import { madeOf } from "@/features/typed-over";
import { training } from "@/i18n/training";
import type { VerbAnswer } from "./actions";
import type { MadeInPlace } from "./food-actions";

const E = training.routine.errors;

/** «+ Nuova scheda» in the Library (W-42, VIS-110): of only its name, its box opens to fill it. */
export async function newRoutine(typed: string, id?: string): Promise<MadeInPlace> {
  const name = recipeName(typed);
  if (!name.ok)
    return { refused: name.error === "empty" ? E.name : training.exercise.make.long };
  const said = { name: name.name };
  const [db, owner] = [await getDb(), await requireOwner()];
  const create = (id?: string) => act(db, owner, "create", "routine", null, said, id);
  let made = await create(id);
  // asked again after a lost answer, renamed or archived since: that one stays as it was, and the
  // name is judged as a new one's (`thingOnce`)
  const was = made.ok && made.undo?.[0]?.before[0];
  if (made.ok && was && (was["name"] !== name.name || was["archivedAt"])) {
    await undo(db, owner, made.undo!);
    made = await create();
  }
  if (!made.ok) return { refused: made.refused === "name_taken" ? E.taken : E.name };
  revalidatePath("/", "layout");
  return { made: name.name };
}

/**
 * One exercise of a routine from its box (W-42): added at the end, moved to a place (from 1), or
 * taken off (null), with its undo. Only the change is sent: it is made on what the routine holds.
 */
export async function routineExercise(
  routineId: string,
  exerciseId: string,
  to: number | "end" | null,
): Promise<VerbAnswer> {
  const change = changeRoutineExerciseVerb.input.safeParse({ routineId, exerciseId, to });
  if (!change.success || !UUID.test(routineId) || !UUID.test(exerciseId))
    return { ok: false, refused: "invalid" };
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () =>
    changeRoutineExercise(db, owner, change.data),
  );
  if (value === "gone") return { ok: false, refused: "not_found" };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/** `id`: compose that routine again; `from`: a new one starting from it («Parti da»). */
export async function saveRoutine(
  mode: { id?: string; from?: string },
  prev: RoutineState,
  data: FormData,
): Promise<RoutineState> {
  const owner = await requireOwner();
  const db = await getDb();
  const name = String(data.get("name") ?? "").trim();
  const order = readOrder((k) =>
    typeof data.get(k) === "string" ? String(data.get(k)) : null,
  );
  const again = (errors: Record<string, string>): RoutineState => ({
    errors,
    name,
    order,
    n: prev.n + 1,
  });
  if (!name) return again({ name: E.name });
  if (order.length === 0) return again({ lines: E.lines });
  const made = mode.id
    ? await act(db, owner, "edit", "routine", mode.id, { name })
    : mode.from
      ? await act(db, owner, "startFrom", "routine", mode.from, { name }, madeOf(data))
      : await act(db, owner, "create", "routine", null, { name }, madeOf(data));
  if (!made.ok)
    return again(
      made.refused === "name_taken"
        ? { name: E.taken }
        : made.refused === "not_found"
          ? { form: E.gone }
          : { name: E.name },
    );
  const done = await setRoutineExercises(db, owner, made.id, order);
  if (done !== "ok") {
    // A new routine with none of his exercises is not kept.
    if (!mode.id && made.undo) await undo(db, owner, made.undo);
    return again(done === "gone" ? { form: E.gone } : { lines: E.lines });
  }
  revalidatePath("/", "layout");
  redirect("/corpo/scheda/" + made.id);
}
