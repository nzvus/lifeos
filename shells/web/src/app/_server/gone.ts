/**
 * The page of an entry that is no more (W-216 (5)): one in the trash gives its place to its day,
 * since a step back, a reload or an old link still has its address, whatever way it was deleted;
 * put back by «Annulla», the same address opens it again. Any other is no page.
 */
import "server-only";
import { notFound, redirect } from "next/navigation";
import type { Db } from "@lifeos/core/db/db";
import { trashedDay } from "@lifeos/core/entries";
import type { Owner } from "@lifeos/core/identity/owner";

export async function toItsDay(db: Db, owner: Owner, id: string): Promise<never> {
  const day = await trashedDay(db, owner, id);
  if (day) redirect("/oggi/" + day);
  notFound();
}
