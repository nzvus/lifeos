/**
 * core/entries/estimate.ts — a meal «stima» typed in its box (FD-92, Q-277 (a)): its one line with
 * no food holds the label numbers per 100 of its amount. A verb through the door (PAT-24).
 */
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entryLines, entryLineValues, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";
import { lockedKind } from "./values";

/** The label numbers an estimate's one line takes, typed in its box (FD-92), with their bounds. */
const ESTIMATE_MAX: Record<string, number> = {
  kcal: 10000,
  protein: 1000,
  carbs: 1000,
  sugars: 1000,
  fat: 1000,
  saturatedFat: 1000,
  fibre: 500,
  salt: 100,
};

/**
 * One label number of a meal «stima» typed in its box (FD-92, Q-277 (a)): the entry's one line
 * with no food holds it per 100 of its amount. `value` is the meal's total, as its box shows it:
 * the line holds one serving, so it is divided by the porzioni here (estimates-3). Answers the
 * total it had (null: unknown); undefined when not an estimate or one serving is out of bounds.
 */
export const setEstimateNumVerb = defineVerb({
  name: "setEstimateNum",
  input: z.object({ id: z.string(), field: z.string(), value: z.number().nullable() }),
  write: async (w, { id, field, value }) => {
    const max = ESTIMATE_MAX[field];
    if (max === undefined) return undefined;
    if ((await lockedKind(w.db, w.owner, id)) !== "meal") return undefined;
    const [s] = await w.db
      .select({ num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, w.owner),
          eq(entryValues.entryId, id),
          eq(entryValues.field, "servings"),
        ),
      );
    // none stored is one (FOOD-38)
    const servings = Number(s?.num) || 1;
    if (value !== null && !(value >= 0 && value / servings <= max)) return undefined;
    const lines = await w.db
      .select({ id: entryLines.id, itemId: entryLines.itemId, q: entryLines.quantity })
      .from(entryLines)
      .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)));
    const [l] = lines;
    if (lines.length !== 1 || !l || l.itemId !== null || !(Number(l.q) > 0))
      return undefined;
    // what a number per 100 is multiplied by to be the total shown
    const times = (Number(l.q) / 100) * servings;
    const where = and(
      eq(entryLineValues.lineId, l.id),
      eq(entryLineValues.field, field),
    )!;
    const [was] = await w.db
      .select({ num: entryLineValues.num })
      .from(entryLineValues)
      .where(and(ownedBy(entryLineValues, w.owner), where));
    await w.drop(entryLineValues, where);
    if (value !== null)
      await w.add(entryLineValues, [
        {
          lineId: l.id,
          field,
          // the column's 4 decimals: a third of a total comes back as the total typed
          num: String(+(value / times).toFixed(4)),
        },
      ]);
    return was ? +(Number(was.num) * times).toFixed(2) : null;
  },
});

export async function setEstimateNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number | null,
): Promise<number | null | undefined> {
  // not a number (NaN, ∞): nothing changes, as before the door (the verb refuses it)
  if (value !== null && !Number.isFinite(value)) return undefined;
  return call(db, owner, setEstimateNumVerb, { id, field, value });
}
