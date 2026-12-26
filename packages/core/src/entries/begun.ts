/**
 * core/entries/begun.ts — a session begun (PL-44, MOD-15): its status is planned until it is
 * finished, so what takes planned entries out of a day asks this first and leaves it with its sets.
 */
import { and, eq, sql } from "drizzle-orm";
import { entries, entryValues, trainingSets } from "../db/schema";
import { ownedBy } from "../identity/owner";
import type { Writer } from "../verbs/writer";
import { PLANNED_START } from "./status";

/**
 * A set was ever saved in it, or it holds what only the gym writes (how ready one feels, the hour
 * it was planned for, the end it had before «Riprendi»). The outer row is named by hand (a column
 * in a subquery prints unqualified).
 */
export const begun = sql`("entries"."kind" = 'session' and (
  exists (select 1 from ${trainingSets} s join ${entries} x on x.id = s.entry_id
    where x.parent_id = "entries"."id")
  or exists (select 1 from ${entryValues} v where v.entry_id = "entries"."id"
    and v.field in ('readiness', ${PLANNED_START}, 'finishedAt'))))`;

/** Whether this entry is one. */
export async function hasBegun(w: Writer, id: string): Promise<boolean> {
  const [row] = await w.db
    .select({ id: entries.id })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id), begun));
  return !!row;
}
