/**
 * core/entries/line-values.ts — the numbers of some fields of some lines (per 100 g, as the
 * line's snapshot holds them), owned by the owner. One query for every reader of a meal's
 * nutrients by line (the CSV export, the day's energy). An empty list asks nothing.
 */
import { and, inArray } from "drizzle-orm";
import type { Db } from "../db/db";
import { entryLineValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

export async function lineValues(
  db: Db,
  owner: Owner,
  lineIds: readonly string[],
  fields: readonly string[],
): Promise<{ lineId: string; field: string; num: string | null }[]> {
  if (lineIds.length === 0 || fields.length === 0) return [];
  return db
    .select({
      lineId: entryLineValues.lineId,
      field: entryLineValues.field,
      num: entryLineValues.num,
    })
    .from(entryLineValues)
    .where(
      and(
        ownedBy(entryLineValues, owner),
        inArray(entryLineValues.lineId, [...lineIds]),
        inArray(entryLineValues.field, [...fields]),
      ),
    );
}
