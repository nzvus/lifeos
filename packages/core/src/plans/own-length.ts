/**
 * core/plans/own-length.ts — how long a blocco of a night, a nap or a percorso lasts (MOD-36; W-283): what an
 * entry it wrote for a part of the day, with no hour, takes once it is given one.
 */
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { comesAlone, hasLength } from "./repeat-kind";

/** A blocco's length (MOD-36), written for a kind that lasts. */
export const LASTS = "durationMin";

/** The minutes; null: none of its own (a scheda's are its gym's, whatever its blocco says). */
export async function ownLength(
  db: Db,
  owner: Owner,
  blockId: string,
): Promise<number | null> {
  const [row] = await db
    .select({ num: catalogValues.num })
    .from(catalogValues)
    .where(
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.itemId, blockId),
        eq(catalogValues.field, LASTS),
        sql`not exists (select 1 from catalog_parts p join catalog_items c on c.id = p.part_item_id
          where p.item_id = ${blockId} and p.user_id = ${owner.id} and c.catalog <> 'route')`,
      ),
    );
  return row?.num ? Number(row.num) : null;
}

const registry = kindRegistry();
/** Those a percorso makes: a tragitto, or a run. */
const ALONG = ["trip", "session"];
/** An entry of a kind that lasts by itself with no end yet, and its blocco's length; null: none. */
export async function lengthToCome(
  db: Db,
  owner: Owner,
  e: { kind: string; endAt: Date | null; blockId: string | null },
) {
  if (e.endAt || !e.blockId || !registry.has(e.kind)) return null;
  const kind = registry.get(e.kind);
  if (!hasLength(kind) || !(comesAlone(kind) || ALONG.includes(e.kind))) return null;
  const minutes = await ownLength(db, owner, e.blockId);
  return minutes ? { kind, minutes } : null;
}
