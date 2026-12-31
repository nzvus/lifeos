/**
 * core/food/creatine-read.ts — the creatine eaten in the window before a day
 * (dossiers/compounds.md §4): the done eaten entries' lines whose food has a
 * `creatine` compound, one narrow query. By the compound, never by the name. A line a join has
 * moved to another food says its own (`kept-line.ts`).
 */
import { and, eq, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import {
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { EATEN_KINDS } from "../kinds";
import { daysByWeek } from "../read/weeks";
import { readNumbers } from "../goals/read";
import { KEPT } from "./kept-line";
import {
  CREATINE_WEIGHT_DAYS,
  CREATINE_WINDOW,
  creatineOf,
  dosesByDay,
  type CreatineState,
} from "./creatine";

/** A line's row of this field, on its own alias. */
const lineValue = (
  t: ReturnType<typeof alias<typeof entryLineValues, string>>,
  f: string,
) => and(eq(t.lineId, entryLines.id), eq(t.userId, entryLines.userId), eq(t.field, f));

export async function readCreatineDoses(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<Map<IsoDate, number>> {
  const asked = { from: addDays(day, -CREATINE_WINDOW), to: day };
  const kept = alias(entryLineValues, "kept_v");
  const own = alias(entryLineValues, "own_v");
  const per100 = sql<string>`case when ${kept.num} is null then ${catalogValues.num} else ${own.num} end`;
  const read = (days: { from: IsoDate; to: IsoDate }) =>
    db
      .select({
        day: entries.day,
        quantity: entryLines.quantity,
        per100,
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
      .leftJoin(
        catalogValues,
        and(
          eq(catalogValues.itemId, entryLines.itemId),
          eq(catalogValues.userId, entryLines.userId),
          eq(catalogValues.field, "creatine"),
        ),
      )
      .leftJoin(kept, lineValue(kept, KEPT))
      .leftJoin(own, lineValue(own, KEPT + ".creatine"))
      .where(
        and(
          ownedBy(entries, owner),
          inArray(entries.kind, [...EATEN_KINDS]),
          eq(entries.status, "done"),
          isNull(entries.deletedAt),
          gte(entries.day, days.from),
          lte(entries.day, days.to),
          isNotNull(per100),
        ),
      );
  const rows = await daysByWeek(db, owner, "creatineDoses", asked, read, "blocks");
  return dosesByDay(rows);
}

/** The stores on `day` (a session): its two reads, then `creatineOf`; Today reads the weigh-ins
 * once for its own needs and calls `readCreatineDoses` and `creatineOf` itself (read-door 5b). */
export async function readCreatine(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<CreatineState | null> {
  const [doses, weights] = await Promise.all([
    readCreatineDoses(db, owner, day),
    readNumbers(
      db,
      owner,
      "weigh_in",
      "weightKg",
      addDays(day, -CREATINE_WEIGHT_DAYS),
      day,
    ),
  ]);
  return creatineOf(doses, weights, day);
}
