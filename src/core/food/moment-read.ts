/**
 * core/food/moment-read.ts — how many times he ate each saved pasto in the moment «prima di una
 * sessione» (FD-51, Q-181 (a)): the Elenco names a moment only for a thing used in it. One
 * grouped query, a row per pasto used so (Neon bills the bytes).
 */
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { PRE_SESSION_MIN } from "./moment";

export async function readPreSessionUses(
  db: Db,
  owner: Owner,
): Promise<Map<string, number>> {
  const session = alias(entries, "session_e");
  const rows = await db
    .select({ itemId: entries.itemId, n: sql<string>`count(distinct ${entries.id})` })
    .from(entries)
    .innerJoin(
      session,
      and(
        eq(session.userId, entries.userId),
        eq(session.day, entries.day),
        eq(session.kind, "session"),
        inArray(session.status, ["done", "planned"]),
        isNull(session.deletedAt),
        sql`${session.startAt} >= ${entries.startAt}`,
        sql`${session.startAt} <= ${entries.startAt} + make_interval(mins => ${PRE_SESSION_MIN})`,
      ),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "meal"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(entries.itemId),
        isNotNull(entries.startAt),
      ),
    )
    .groupBy(entries.itemId);
  return new Map(rows.map((r) => [r.itemId!, Number(r.n)]));
}
