/**
 * app/_server/place.ts — where the server runs one of Oggi's acts (`oggi/day-acts.ts`): the
 * session's owner, now, his clock, the undo sealed, the pages drawn again once it landed. The
 * device's own is `@lifeos/app/device/acts`.
 */
import "server-only";
import { revalidatePath } from "next/cache";
import type { Place } from "@/app/(app)/oggi/day-acts";
import { ownerClock } from "./clock";
import { requireOwner } from "./owner";
import { getDb } from "./runtime";
import { withUndo } from "./undo";

export async function here(): Promise<Place> {
  const owner = await requireOwner();
  return {
    db: await getDb(),
    owner,
    now: new Date(),
    clock: async () => (await ownerClock()).clock,
    keep: (write, before) => withUndo(owner, write, before),
    landed: () => revalidatePath("/", "layout"),
  };
}
