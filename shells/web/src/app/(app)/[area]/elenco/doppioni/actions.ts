"use server";
/**
 * «Possibili doppioni» (ADR-0060 slice f): each answer, then the list again; what it wrote goes back
 * sealed, for the toast's «Annulla» (PAT-21, W-286).
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { withUndo } from "@/app/_server/undo";
import type { Answer } from "@/features/objects/use-object-verbs";
import { addNotTwins } from "@lifeos/core/account/not-twins";
import { makeBrandOf } from "@lifeos/core/catalog/brand-of";
import { mergeItems } from "@lifeos/core/catalog/merge";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { UUID } from "@lifeos/core/shapes";

/** One answer on two things of his, written; `did` says false when they are not there any more. */
async function answered(
  ids: string[],
  did: (db: Db, owner: Owner) => Promise<boolean>,
): Promise<Answer> {
  if (!ids.every((id) => UUID.test(id))) return { ok: false, refused: "invalid" };
  const owner = await requireOwner();
  const db = await getDb();
  const { value, undo } = await withUndo(owner, () => did(db, owner));
  revalidatePath("/", "layout");
  return value ? { ok: true, undo } : { ok: false, refused: "not_found" };
}

/** «È una marca di …»: `gone` becomes the brand `brand` of `keep`. */
export async function asBrand(
  gone: string,
  keep: string,
  data: FormData,
): Promise<Answer> {
  const brand = String(data.get("brand") ?? "");
  return answered([gone, keep], (db, o) => makeBrandOf(db, o, gone, keep, brand));
}

/** «Uniscili»: one thing, the other's name an alias. */
export async function asOne(keep: string, gone: string): Promise<Answer> {
  return answered(
    [gone, keep],
    async (db, o) => (await mergeItems(db, o, keep, gone)) !== null,
  );
}

/** «Sono diversi»: never asked again. */
export async function notTwins(a: string, b: string): Promise<Answer> {
  return answered([a, b], async (db, o) => {
    await addNotTwins(db, o, a, b);
    return true;
  });
}
