/**
 * core/food/creatine-read.ts — the creatine eaten in the window before a day
 * (dossiers/compounds.md §4): the done eaten entries' lines whose food has a
 * `creatine` compound, or whose marca has; one narrow query. By the compound, never by the name. How
 * much of it a line has is the day's one rule (`lineEstimates`): its marca's over its food's, by the
 * share eaten, what it says itself before both (`kept-line.ts`; W-286).
 * Only functions a phone remembers a read by (`packages/app/src/device/memory.ts` `STEADY`).
 */
import { and, eq, gte, inArray, isNull, lte, or, sql, type AnyColumn } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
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
import { EDIBLE_FIELD } from "./edible";
import { GRAMS_FIELD, lineEstimates } from "./kinds";
import { KEPT } from "./kept-line";
import { PREP_PREFIX } from "./states";
import {
  CREATINE_WEIGHT_DAYS,
  CREATINE_WINDOW,
  creatineOf,
  dosesByDay,
  type CreatineDoseRow,
  type CreatineState,
} from "./creatine";

/** The row a line keeps its creatine in. */
const OWN = KEPT + ".creatine";
/** And the share eaten its food is read by. */
const SHARE = KEPT + "." + EDIBLE_FIELD;

const FIELDS = ["creatine", EDIBLE_FIELD];

/** One thing's creatine and the share eaten of it, as JSON; `of` the line's column that names it. */
const said = (owner: Owner, of: AnyColumn) =>
  sql<Record<string, string> | null>`(
    select jsonb_object_agg(${catalogValues.field}, ${catalogValues.num}::text) from ${catalogValues}
    where ${ownedBy(catalogValues, owner)} and ${catalogValues.itemId} = ${of}
      and ${catalogValues.num} is not null and ${inArray(catalogValues.field, FIELDS)})`;

export async function readCreatineDoses(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<Map<IsoDate, number>> {
  const asked = { from: addDays(day, -CREATINE_WINDOW), to: day };
  const food = alias(catalogItems, "f");
  const values = sql<Record<string, string> | null>`(
    select jsonb_object_agg(${entryLineValues.field}, ${entryLineValues.num}::text)
    from ${entryLineValues}
    where ${ownedBy(entryLineValues, owner)} and ${entryLineValues.lineId} = ${entryLines.id}
      and (${entryLineValues.field} in (${KEPT}, ${OWN}, ${SHARE}, ${GRAMS_FIELD})
        or ${entryLineValues.field} like ${PREP_PREFIX + "%"}))`;
  // its live marche's mean (ADR-0068): where they differ the line has its own (`keepDrift`)
  const mean = sql<string | null>`(
    select round(avg(${catalogValues.num}), 3)::text from ${catalogValues}
    inner join ${catalogItems} on ${catalogItems.id} = ${catalogValues.itemId}
    inner join ${catalogItems} "f" on ${food.id} = ${catalogItems.parentId}
    where ${ownedBy(catalogValues, owner)} and ${ownedBy(catalogItems, owner)}
      and ${ownedBy(food, owner)} and ${catalogItems.parentId} = ${entryLines.itemId}
      and ${catalogValues.field} = 'creatine' and ${catalogItems.catalog} = 'product'
      and ${catalogItems.archivedAt} is null and ${catalogItems.deletedAt} is null
      and ${food.deletedAt} is null and (${food.archivedAt} is null or exists (
        select 1 from ${catalogParts} where ${ownedBy(catalogParts, owner)}
          and ${catalogParts.partItemId} = ${food.id})))`;
  const holds = db
    .select({ id: catalogValues.itemId })
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, owner), eq(catalogValues.field, "creatine")));
  const parents = db
    .select({ id: catalogItems.parentId })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, owner), inArray(catalogItems.id, holds)));
  const read = async (days: { from: IsoDate; to: IsoDate }) => {
    const rows = await db
      .select({
        day: entries.day,
        quantity: entryLines.quantity,
        itemId: entryLines.itemId,
        productId: entryLines.productId,
        values,
        food: said(owner, entryLines.itemId),
        mean,
        brand: said(owner, entryLines.productId),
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
      .where(
        and(
          ownedBy(entries, owner),
          inArray(entries.kind, [...EATEN_KINDS]),
          eq(entries.status, "done"),
          isNull(entries.deletedAt),
          gte(entries.day, days.from),
          lte(entries.day, days.to),
          or(
            inArray(entryLines.itemId, holds),
            inArray(entryLines.itemId, parents),
            inArray(entryLines.productId, holds),
            sql`exists (select 1 from ${entryLineValues}
              where ${ownedBy(entryLineValues, owner)}
                and ${entryLineValues.lineId} = ${entryLines.id}
                and ${entryLineValues.field} = ${OWN})`,
          ),
        ),
      );
    // as the day reads it: its marca over its food, the share eaten, what it keeps itself
    return rows.flatMap((r): CreatineDoseRow[] => {
      const of = new Map<string, Record<string, string>>();
      if (r.itemId)
        of.set(r.itemId, { ...r.food, ...(r.mean ? { creatine: r.mean } : {}) });
      if (r.productId && r.brand) of.set(r.productId, r.brand);
      const per100 = lineEstimates({ ...r, values: r.values ?? {} }, of)?.["creatine"];
      const { day, quantity, servings } = r;
      return per100 === undefined ? [] : [{ day, quantity, per100, servings }];
    });
  };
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
