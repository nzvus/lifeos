"use server";
/**
 * A cooked dish as an ingrediente (W-286 (2b), Q-693 (a); `core/food/cook.ts`): what a ricetta holds,
 * read when its key is tapped, and the ingrediente made, or weighed again, with its «Annulla». And the
 * ricetta's own cooked weight (W-159, `core/food/weigh-dish.ts`).
 */
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { withUndo } from "@/app/_server/undo";
import { food } from "@/i18n/food";
import { logicalDay } from "@lifeos/core/engines/time";
import {
  cookDish,
  cookDishVerb,
  readCookable,
  type CookRefusal,
} from "@lifeos/core/food/cook";
import type { Pot } from "@lifeos/core/food/cooked";
import { weighDish, weighDishVerb } from "@lifeos/core/food/weigh-dish";
import type { Asked } from "@lifeos/core/sync/asked";
import type { VerbAnswer } from "./actions";

const W = food.brands.facts.notTurned;
const NOT: Record<CookRefusal, string> = {
  gone: W.gone,
  empty: W.gone,
  weight: W.weight,
  taken: W.taken,
};

const today = async () => logicalDay(new Date(), (await ownerClock()).clock);

/** What the whole ricetta holds today; null: it is there no more, or has no foods. */
export async function dishPot(recipeId: string): Promise<Pot | null> {
  if (!z.uuid().safeParse(recipeId).success) return null;
  const owner = await requireOwner();
  const read = await readCookable(await getDb(), owner, await today(), [recipeId]);
  return read.get(recipeId)?.pot ?? null;
}

/** The ricetta `id` at its cooked weight as an ingrediente; `again`, the cooked food `id` weighed anew. */
export async function dishCook(
  id: string,
  grams: number,
  again: boolean,
  by: Asked,
): Promise<VerbAnswer> {
  const p = cookDishVerb.input.safeParse({
    ...{ id, grams, again, asked: by },
    today: await today(),
  });
  if (!p.success) return { ok: false, refused: W.weight };
  const owner = await requireOwner();
  const db = await getDb();
  const { value: r, undo } = await withUndo(
    owner,
    () => cookDish(db, owner, p.data),
    (v) => (v.ok ? v.before : []),
  );
  if (!r.ok)
    return { ok: false, refused: (r.name ? r.name + " · " : "") + NOT[r.refused] };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}

/** What the whole ricetta `id` weighs once cooked (W-159): no day it was eaten on moves. */
export async function dishWeigh(id: string, grams: number): Promise<VerbAnswer> {
  const p = weighDishVerb.input.safeParse({ id, grams, today: await today() });
  if (!p.success) return { ok: false, refused: W.weight };
  const owner = await requireOwner();
  const db = await getDb();
  const { value: no, undo } = await withUndo(owner, () => weighDish(db, owner, p.data));
  if (no) return { ok: false, refused: NOT[no] };
  revalidatePath("/", "layout");
  return { ok: true, undo };
}
