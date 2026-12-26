"use server";
/** «Spesa» (V-11): the session's owner, the amount and the time checked, the movement written or changed. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ownerClock } from "@/app/_server/clock";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { instantAt } from "@lifeos/core/engines/time";
import { readEntry, trashEntry } from "@lifeos/core/entries";
import { onceById } from "@lifeos/core/entries/once";
import {
  createMovement,
  readCategories,
  updateMovement,
  type Movement,
} from "@lifeos/core/money";
import type { MovementState } from "@/features/money/MovementForm";
import { amountCents, movementForm } from "@/features/money/movement-form";
import { MADE, OPENED, openedOf, typedOver } from "@/features/typed-over";
import { ISO_DAY, UUID } from "@lifeos/core/shapes";

const GONE = "Questa spesa non c’è più.";

/**
 * The form read and checked: the movement, or the form again with the errors in words. `id`: the
 * movement being changed, whose fields left as they were opened stay as it holds them now.
 */
async function readForm(prev: MovementState, data: FormData, id?: string) {
  const owner = await requireOwner();
  const db = await getDb();
  const typed = formOf(data);
  const again = (errors: Record<string, string>): MovementState => ({
    errors,
    values: { ...typed, [OPENED]: openedOf(prev) },
    n: prev.n + 1,
  });
  const no = (errors: Record<string, string>) => ({
    ok: false as const,
    state: again(errors),
  });
  const { clock } = await ownerClock();
  let form = typed;
  let held: string | null = null;
  if (id !== undefined) {
    const item = UUID.test(id) ? await readEntry(db, owner, id) : null;
    if (!item?.money) return no({ form: GONE });
    const now = movementForm(item, item.money, clock.timeZone);
    held = item.money.categoryId;
    form = typedOver(prev, typed, { ...now, day: item.day }, (k, v) =>
      k === "amount" ? String(amountCents(v) ?? v) : v,
    ).form;
  }
  const day = form["day"] ?? "";
  if (!ISO_DAY.test(day)) return no({ form: "Il giorno non torna: riapri da ⊕." });
  const cents = amountCents(form["amount"] ?? "");
  if (cents === null) return no({ amount: "Scrivi quanto, per esempio 12,50." });
  const t = /^(\d{2}):(\d{2})$/.exec(form["start"] ?? "");
  if ((form["start"] ?? "") !== "" && !t) return no({ start: "Un’ora come 13:30." });
  const cats = await readCategories(db, owner, held);
  const category = cats.find((c) => c.id === form["category"]) ?? null;
  const m: Omit<Movement, "id"> = {
    day,
    startAt: t ? instantAt(day, Number(t[1]) * 60 + Number(t[2]), clock) : null,
    cents: form["direction"] === "in" ? cents : -cents,
    categoryId: category?.id ?? null,
    shop: (form["shop"] ?? "").trim().slice(0, 80),
    method: form["method"] === "cash" ? "cash" : "card",
    note: (form["note"] ?? "").trim().slice(0, 200),
  };
  const made = UUID.test(form[MADE] ?? "") ? form[MADE] : undefined;
  return { ok: true as const, db, owner, m, made, again };
}

export async function saveMovement(
  prev: MovementState,
  data: FormData,
): Promise<MovementState> {
  const r = await readForm(prev, data);
  if (!r.ok) return r.state;
  const { db, owner, m } = r;
  // sent again after an answer that never came: stored once, with what was typed since
  await onceById(
    db,
    owner,
    r.made,
    (id) => createMovement(db, owner, m, id),
    async (id) => (await updateMovement(db, owner, id, m), id),
  );
  revalidatePath("/", "layout");
  redirect("/oggi/" + r.m.day);
}

export async function changeMovement(
  id: string,
  prev: MovementState,
  data: FormData,
): Promise<MovementState> {
  const r = await readForm(prev, data, id);
  if (!r.ok) return r.state;
  const { day: _day, ...rest } = r.m;
  if (!(await updateMovement(r.db, r.owner, id, rest))) return r.again({ form: GONE });
  revalidatePath("/", "layout");
  redirect("/oggi/" + r.m.day);
}

export async function removeMovement(id: string, day: string): Promise<void> {
  if (!UUID.test(id) || !ISO_DAY.test(day)) return;
  await trashEntry(await getDb(), await requireOwner(), id);
  revalidatePath("/", "layout");
  redirect("/oggi/" + day);
}
