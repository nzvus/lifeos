"use server";
/**
 * The cibi a pasto's «+ ingrediente» offers in the Elenco, read when it opens (W-10: the pasti
 * shelf does not judge its cibi; memory read-on-open-stamp): the add's own rows, as Oggi's voce
 * box offers them (`readAddThings`, PAT-109), judged as the Elenco judges (`readJudgeRefs`,
 * Q-291 (a)). One-collection tasks 6b.
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@/core/engines/time";
import { readFoodChoices, readPacks } from "@/core/food/catalog";
import { isLine } from "@/core/things/things";
import type { LineCibo } from "@/features/add/LineAdd";
import { readAddThings } from "../../../oggi/add-things";
import { readJudgeRefs } from "../../../oggi/elenco/library-data";

export async function lineCibi(): Promise<{ cibi: LineCibo[]; rankAt: number }> {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, weights } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const [choices, packs] = await Promise.all([
    readFoodChoices(db, owner, today),
    readPacks(db, owner, today),
  ]);
  const packById = new Map([...packs.values()].flat().map((p) => [p.id, p]));
  const judge = await readJudgeRefs(
    db,
    owner,
    today,
    clock,
    weights,
    choices,
    packById,
    false,
  );
  const { things, rankAt } = await readAddThings(db, owner, today, choices, [], judge);
  return {
    cibi: things.filter(isLine).map(({ key, id, name, type, uses, disused, entry }) => ({
      key,
      id,
      name,
      type,
      uses,
      entry,
      ...(disused ? { disused } : {}),
    })),
    rankAt,
  };
}
