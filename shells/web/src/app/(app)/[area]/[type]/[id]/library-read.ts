/**
 * What a box of the Library read on open starts from (W-10; `lineCibi`, `pastoStati`): the owner,
 * his day, his foods and their packs, and — when asked — what the Library judges with
 * (`readJudgeRefs`, Q-291 (a): one truth). Server only.
 */
import "server-only";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@lifeos/core/engines/time";
import { readFoodChoices, readPacks } from "@lifeos/core/food/catalog";
import { readJudgeRefs } from "../../../oggi/elenco/library-data";

export async function readFoodsOnOpen() {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, weights } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const [choices, packs] = await Promise.all([
    readFoodChoices(db, owner, today),
    readPacks(db, owner, today),
  ]);
  const packById = new Map([...packs.values()].flat().map((p) => [p.id, p]));
  const judge = () =>
    readJudgeRefs(db, owner, today, clock, weights, choices, packById, false);
  return { db, owner, today, choices, judge };
}
