/**
 * core/food/moment-read.ts — how many times he ate each saved meal in the moment «prima di una
 * sessione» (FD-51, Q-181 (a)): the Library names a moment only for a thing used in it. One
 * grouped query, a row per meal used so (Neon bills the bytes).
 *
 * One pass over his meals and sessions, each meal looking at the sessions of its day that start
 * within its next minutes (a window), not a join of the two: with no statistics on the table the
 * planner took one row for all of them and read every session again for each meal (PAT-114).
 */
import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { PRE_SESSION_MIN } from "./moment";

export async function readPreSessionUses(
  db: Db,
  owner: Owner,
): Promise<Map<string, number>> {
  const near = db
    .select({
      kind: entries.kind,
      itemId: entries.itemId,
      before: sql<boolean>`bool_or(${entries.kind} = 'session') over (
        partition by ${entries.day} order by ${entries.startAt}
        range between current row
          and make_interval(mins => ${PRE_SESSION_MIN}) following)`.as("before"),
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, ["meal", "session"]),
        isNull(entries.deletedAt),
        isNotNull(entries.startAt),
        or(
          and(
            eq(entries.kind, "meal"),
            eq(entries.status, "done"),
            isNotNull(entries.itemId),
          ),
          and(eq(entries.kind, "session"), inArray(entries.status, ["done", "planned"])),
        ),
      ),
    )
    .as("near");
  const rows = await db
    .select({ itemId: near.itemId, n: sql<string>`count(*)` })
    .from(near)
    .where(and(eq(near.kind, "meal"), near.before))
    .groupBy(near.itemId)
    .orderBy(near.itemId);
  return new Map(rows.map((r) => [r.itemId!, Number(r.n)]));
}
