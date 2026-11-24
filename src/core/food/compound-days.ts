/**
 * core/food/compound-days.ts — on which of the last days each compound was taken (his Q-35 (a),
 * 24 Nov: an assunzione is followed in time, not judged; ATT-14 «presa · non presa», FD-65). By
 * the compound, never by the name: a day counts when a done eaten voce had a food carrying it.
 */
import { and, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues, entries, entryLines, entryValues } from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { EATEN_KINDS } from "../kinds";
import { COMPOUND_FIELDS, type Compound } from "./compounds";

/** How many days the andamento tile shows, today included. */
export const TREND_DAYS = 14;

export type CompoundDays = ReadonlyMap<Compound, ReadonlySet<IsoDate>>;

/**
 * The done eaten lines, from `from` to `to`, whose food carries one of `fields`: its day, which
 * compound, its amount per 100, the line's quantity and the voce's servings. One narrow query,
 * shared by the creatine stores (`creatine-read.ts`) and the days taken.
 */
export async function readCompoundLines(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  fields: readonly Compound[] = COMPOUND_FIELDS,
) {
  return db
    .select({
      day: entries.day,
      field: catalogValues.field,
      quantity: entryLines.quantity,
      per100: catalogValues.num,
      servings: sql<string | null>`(
        select ${entryValues.num}::text from ${entryValues}
        where ${entryValues.entryId} = ${entries.id} and ${entryValues.field} = 'servings'
      )`,
    })
    .from(entryLines)
    .innerJoin(
      entries,
      and(eq(entries.id, entryLines.entryId), eq(entries.userId, entryLines.userId)),
    )
    .innerJoin(
      catalogValues,
      and(
        eq(catalogValues.itemId, entryLines.itemId),
        eq(catalogValues.userId, entryLines.userId),
        inArray(catalogValues.field, [...fields]),
      ),
    )
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, [...EATEN_KINDS]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    );
}

export async function readCompoundDays(
  db: Db,
  owner: Owner,
  day: IsoDate,
  n = TREND_DAYS,
): Promise<CompoundDays> {
  const rows = await readCompoundLines(db, owner, addDays(day, -(n - 1)), day);
  const out = new Map<Compound, Set<IsoDate>>();
  for (const r of rows) {
    const k = r.field as Compound;
    out.set(k, (out.get(k) ?? new Set()).add(r.day as IsoDate));
  }
  return out;
}

/** The last `n` days up to `day`, oldest first: taken, or not. Pure. */
export function takenCells(
  days: ReadonlySet<IsoDate> | undefined,
  day: IsoDate,
  n = TREND_DAYS,
): ("done" | "missed")[] {
  return Array.from({ length: n }, (_, i) =>
    days?.has(addDays(day, i - (n - 1))) ? "done" : "missed",
  );
}
