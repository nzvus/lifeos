"use server";
/** «Spesa» (V-11): the session's owner, the amount and the time checked, the movement written or changed. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ownerClock } from "@/app/_server/clock";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { instantAt } from "@lifeos/core/engines/time";
import { trashEntry } from "@lifeos/core/entries";
import {
  checkAmount,
  createMovement,
  readCategories,
  updateMovement,
  type Movement,
} from "@lifeos/core/money";
import type { MovementState } from "@/features/money/MovementForm";
import { ISO_DAY, UUID } from "@lifeos/core/shapes";

/** The form read and checked: the movement, or the form again with the errors in words. */
async function readForm(prev: MovementState, data: FormData) {
  const owner = await requireOwner();
  const db = await getDb();
  const form = formOf(data);
  const again = (errors: Record<string, string>): MovementState => ({
    errors,
    values: form,
    n: prev.n + 1,
  });
  const no = (errors: Record<string, string>) => ({
    ok: false as const,
    state: again(errors),
  });
  const day = form["day"] ?? "";
  if (!ISO_DAY.test(day)) return no({ form: "Il giorno non torna: riapri da ⊕." });
  const cents = checkAmount(form["amount"] ?? "");
  if (cents === null) return no({ amount: "Scrivi quanto, per esempio 12,50." });
  const t = /^(\d{2}):(\d{2})$/.exec(form["start"] ?? "");
  if ((form["start"] ?? "") !== "" && !t) return no({ start: "Un’ora come 13:30." });
  const cats = await readCategories(db, owner);
  const category = cats.find((c) => c.id === form["category"]) ?? null;
  const { clock } = await ownerClock();
  const m: Omit<Movement, "id"> = {
    day,
    startAt: t ? instantAt(day, Number(t[1]) * 60 + Number(t[2]), clock) : null,
    cents: form["direction"] === "in" ? cents : -cents,
    categoryId: category?.id ?? null,
    shop: (form["shop"] ?? "").trim().slice(0, 80),
    method: form["method"] === "cash" ? "cash" : "card",
    note: (form["note"] ?? "").trim().slice(0, 200),
  };
  return { ok: true as const, db, owner, m, again };
}

export async function saveMovement(
  prev: MovementState,
  data: FormData,
): Promise<MovementState> {
  const r = await readForm(prev, data);
  if (!r.ok) return r.state;
  await createMovement(r.db, r.owner, r.m);
  revalidatePath("/", "layout");
  redirect("/oggi/" + r.m.day);
}

export async function changeMovement(
  id: string,
  prev: MovementState,
  data: FormData,
): Promise<MovementState> {
  const r = await readForm(prev, data);
  if (!r.ok) return r.state;
  const { day: _day, ...rest } = r.m;
  if (!UUID.test(id) || !(await updateMovement(r.db, r.owner, id, rest)))
    return r.again({ form: "Questa spesa non c’è più." });
  revalidatePath("/", "layout");
  redirect("/oggi/" + r.m.day);
}

export async function removeMovement(id: string, day: string): Promise<void> {
  if (!UUID.test(id) || !ISO_DAY.test(day)) return;
  await trashEntry(await getDb(), await requireOwner(), id);
  revalidatePath("/", "layout");
  redirect("/oggi/" + day);
}
