"use server";
/**
 * The cibi a pasto's «+ ingrediente» offers in the Elenco, read when it opens (W-10: the pasti
 * shelf does not judge its cibi; memory read-on-open-stamp): the add's own rows, as Oggi's voce
 * box offers them (`readAddThings`, PAT-109), judged as the Elenco judges (`readJudgeRefs`,
 * Q-291 (a)). One-collection tasks 6b.
 */
import { isLine } from "@/core/things/things";
import type { LineFood } from "@/features/add/LineAdd";
import { readAddThings } from "../../../oggi/add-things";
import { readFoodsOnOpen } from "./library-read";

export async function lineFoods(): Promise<{ cibi: LineFood[]; rankAt: number }> {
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
