/**
 * core/entries/estimate.ts — a meal «stima» typed in its box (FD-92, Q-277 (a)): its one line with
 * no food holds the label numbers per 100 of its amount.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { entryLines, entryLineValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { lockedKind } from "./write";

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
 * with no food holds it per 100 of its amount. Answers what it held (null: unknown) for
 * «Annulla»; undefined when not an estimate or out of bounds.
 */
export async function setEstimateNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number | null,
): Promise<number | null | undefined> {
  const max = ESTIMATE_MAX[field];
  if (max === undefined) return undefined;
  if (value !== null && !(Number.isFinite(value) && value >= 0 && value <= max))
    return undefined;
  return db.transaction(async (tx) => {
    if ((await lockedKind(tx, owner, id)) !== "meal") return undefined;
    const lines = await tx
      .select({ id: entryLines.id, itemId: entryLines.itemId, q: entryLines.quantity })
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), eq(entryLines.entryId, id)));
    const [l] = lines;
    if (lines.length !== 1 || !l || l.itemId !== null || !(Number(l.q) > 0))
      return undefined;
    const where = and(
      ownedBy(entryLineValues, owner),
      eq(entryLineValues.lineId, l.id),
      eq(entryLineValues.field, field),
    );
    const [was] = await tx
      .select({ num: entryLineValues.num })
      .from(entryLineValues)
      .where(where);
    await tx.delete(entryLineValues).where(where);
    if (value !== null)
      await tx.insert(entryLineValues).values({
        userId: owner.id,
        lineId: l.id,
        field,
        num: String(+((value * 100) / Number(l.q)).toFixed(2)),
      });
    return was ? +((Number(was.num) * Number(l.q)) / 100).toFixed(2) : null;
  });
}
