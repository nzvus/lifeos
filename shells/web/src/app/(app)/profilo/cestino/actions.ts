"use server";
/** «Ripristina» from the trash: the session's owner, the id checked, then core's restore. */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { restoreEntry } from "@lifeos/core/entries";
import { UUID } from "@lifeos/core/shapes";

export async function restoreFromTrash(id: string): Promise<void> {
  if (!UUID.test(id)) return;
  await restoreEntry(await getDb(), await requireOwner(), id);
  revalidatePath("/profilo/cestino");
  revalidatePath("/", "layout");
}
