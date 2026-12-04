/**
 * core/catalog/uses.ts — how often a catalog thing was logged as a voce's own item (a pasto
 * salvato in a meal, a scheda in a session, a percorso in a trip): one read gives its uses from
 * a day on, as the lists count them, and its whole life — every use ever, the newest's day —
 * for MOD-20's «disusato». Owned by the owner.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { formatDate, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import type { Life } from "./disused";

export type ItemUses = {
  itemId: string | null;
  /** Its uses from `since`. */
  uses: number;
  /** Every use ever, and the newest's day. */
  all: number;
  last: string | null;
};

/** Per item, the voci of `kind` that name it; `done`: only those he did (not a previsto). */
export function readItemUses(
  db: Db,
  owner: Owner,
  kind: string,
  ids: readonly string[],
  since: IsoDate,
  done = true,
): Promise<ItemUses[]> {
  return db
    .select({
      itemId: entries.itemId,
      uses: sql<number>`(count(*) filter (where ${entries.day} >= ${since}))::int`,
      all: sql<number>`count(*)::int`,
      last: sql<string | null>`max(${entries.day})::text`,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        ...(done ? [eq(entries.status, "done")] : []),
        isNull(entries.deletedAt),
        inArray(entries.itemId, [...ids]),
      ),
    )
    .groupBy(entries.itemId);
}

/** A thing's life from its use row and the day it was made. */
export const lifeFrom = (
  u: Pick<ItemUses, "all" | "last"> | undefined,
  createdAt: Date,
): Life => ({ uses: u?.all ?? 0, last: u?.last ?? null, made: formatDate(createdAt) });
