"use server";
/**
 * A food's box, read when it opens (W-10, his «l'elenco è molto lento a caricarsi»): its
 * nutrients per 100 g, «Usato in», its doubts and each brand's box — judged as the list judges
 * it (`readLibrary`, one truth: «valore» against all his priced foods). Never for the whole list.
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@lifeos/core/engines/time";
import type { FoodView } from "@/features/library/library";
import { readLibrary } from "../../../oggi/elenco/library-data";

export async function foodView(foodId: string): Promise<FoodView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, weights } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const lib = await readLibrary(
    db,
    owner,
    today,
    clock,
    weights,
    true,
    false,
    false,
    "foods",
    foodId,
  );
  return lib.opened;
}
