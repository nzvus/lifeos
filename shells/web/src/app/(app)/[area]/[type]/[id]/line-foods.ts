"use server";
/**
 * The foods a meal's «+ ingrediente» offers in the Library, read when it opens (W-10: the meals
 * shelf does not judge its foods; memory read-on-open-stamp): the add's own rows, as Today's entry
 * box offers them (`readAddThings`, PAT-109), judged as the Library judges (`readJudgeRefs`,
 * Q-291 (a)). One-collection tasks 6b. `meals`: in a saved meal's own box the saved meals too —
 * a pasto put inside a pasto is one of its lines (MOD-23, Q-630 (a)).
 */
import { canBeHeld, isLine, type Thing } from "@lifeos/core/things/things";
import type { LineFood } from "@/features/add/LineAdd";
import { readAddThings } from "../../../oggi/add-things";
import { readFoodsOnOpen } from "./library-read";

export async function lineFoods(
  meals = false,
): Promise<{ cibi: LineFood[]; rankAt: number }> {
  const offered = (t: Thing) => isLine(t) || (meals && canBeHeld(t));
  const { db, owner, today, choices, judge } = await readFoodsOnOpen();
  const { things, rankAt } = await readAddThings(
    db,
    owner,
    today,
    choices,
    [],
    await judge(),
  );
  return {
    cibi: things.filter(offered).map(({ key, id, name, type, uses, disused, entry }) => ({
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
