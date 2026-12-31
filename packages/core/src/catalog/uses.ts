/**
 * core/catalog/uses.ts — how often a catalog thing was logged as an entry's own item (a meal
 * saved in a meal, a routine in a session, a route in a trip): one read gives its uses from
 * a day on, as the lists count them, and its whole life — every use ever, the newest's day —
 * for MOD-20's «disusato». Owned by the owner.
 */
import { and, eq, isNull, sql, type SQLWrapper } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { formatDate, type IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { among } from "../plans/items";
import { preferredFrom, type Life } from "./disused";

export type ItemUses = {
  itemId: string | null;
  /** Its uses from `since`. */
  uses: number;
  /** Every use ever, and the newest's day. */
  all: number;
  last: string | null;
  /** The days he logged it in the preferito's window (MOD-20), when `today` was given. */
  recent?: string[] | null;
  /** Its uses from `weigh`, when given: what weighs a ricetta in its dish. */
  weigh?: number;
};

/** The days of the preferito's window a thing was logged on, as a column of a use read. */
export const recentDays = (today: IsoDate) =>
  sql<
    string[] | null
  >`array_agg(distinct ${entries.day}::text) filter (where ${entries.day} >= ${preferredFrom(today)})`;

/** Per item, the entries of `kind` that name it; `done`: only those he did (not a planned). */
export function readItemUses(
  db: Db,
  owner: Owner,
  kind: string,
  /** Theirs, or a select of them (`together`). */
  ids: readonly string[] | SQLWrapper,
  since: IsoDate,
  /** `today`: the preferito's days are read too; `done` false: his planned count.
   *  `weigh`: the uses from that day too. */
  opts: { today?: IsoDate; done?: boolean; weigh?: IsoDate } = {},
) {
  const done = opts.done ?? true;
  const from = (day: IsoDate) =>
    sql<number>`(count(*) filter (where ${entries.day} >= ${day}))::int`;
  return db
    .select({
      itemId: entries.itemId,
      uses: from(since),
      all: sql<number>`count(*)::int`,
      last: sql<string | null>`max(${entries.day})::text`,
      ...(opts.today ? { recent: recentDays(opts.today) } : {}),
      ...(opts.weigh ? { weigh: from(opts.weigh) } : {}),
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        ...(done ? [eq(entries.status, "done")] : []),
        isNull(entries.deletedAt),
        among(entries.itemId, ids),
      ),
    )
    .groupBy(entries.itemId);
}

/** A thing's life from its use row and the day it was made. */
export const lifeFrom = (
  u: Pick<ItemUses, "all" | "last" | "recent"> | undefined,
  createdAt: Date,
): Life => ({
  uses: u?.all ?? 0,
  last: u?.last ?? null,
  made: formatDate(createdAt),
  ...(u && u.recent !== undefined ? { recent: u.recent ?? [] } : {}),
});
