/**
 * core/plans/own-length.ts — how long a blocco of a night or a nap lasts (MOD-36; W-283): what an
 * entry it wrote for a part of the day, with no hour, takes once it is given one.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { comesAlone, lasts } from "./repeat-kind";

/** A blocco's length (MOD-36), written for a kind that lasts. */
export const LASTS = "durationMin";

/** The minutes; null: none of its own. */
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
      ),
    );
  return row?.num ? Number(row.num) : null;
}

const registry = kindRegistry();
/** An entry of a kind that lasts by itself with no end yet, and its blocco's length; null: none. */
export async function lengthToCome(
  db: Db,
  owner: Owner,
  e: { kind: string; endAt: Date | null; blockId: string | null },
) {
  if (e.endAt || !e.blockId || !registry.has(e.kind)) return null;
  const kind = registry.get(e.kind);
  if (!comesAlone(kind) || !lasts(kind)) return null;
  const minutes = await ownLength(db, owner, e.blockId);
  return minutes ? { kind, minutes } : null;
}
