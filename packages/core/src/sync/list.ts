/**
 * core/sync/list.ts — the list of changes (DT-66; ADR-0070 «Amended», Q-570 (a), Q-586 (a)):
 * one row a write in `changes`, holding the rows the door recorded, before and after.
 *   - `addChange`: a write's rows into the list, in the write's own transaction — on the server
 *     the door's and «Annulla»'s (`verbs/door.ts`, `verbs/writer.ts` `revert`), and a device's sent
 *     change (`sync/batch.ts`); on a device the same call fills its outbox (slice 7).
 * What a device reads back from it, and how a device takes it: `sync/batch.ts`.
 * Node-free: a device runs it (`verbs/door-graph.test.ts`).
 */
import { sql } from "drizzle-orm";
import type { Db } from "../db/db";
import { changes } from "../db/schema/changes";
import type { Owner } from "../identity/owner";
import type { Change } from "../verbs/writer";

/** The server's name in the list: a write made there. */
export const SERVER = "server";

/** Each database's own name in the list; a database not named here is the server. */
const sides = new WeakMap<object, string>();

/** A device names its database once, at its start (slice 7): its writes go to its outbox so. */
export function recordAs(db: Db, device: string) {
  sides.set(db, device);
}

/** The name this database writes its changes under. */
export const sideOf = (db: Db): string => sides.get(db) ?? SERVER;

/**
 * One write's rows into the owner's list, in the caller's transaction (one statement); false
 * when this device's change id is there already — a repeat, which changes nothing (DT-66).
 * The owner's lock comes first in the same statement and holds to the commit, so his changes are
 * numbered in the order they commit: a device that has read up to a mark has seen every change
 * before it, none still to commit under it.
 */
export async function addChange(
  db: Db,
  owner: Owner,
  rows: Change[],
  at: { device: string; changeId?: string },
): Promise<boolean> {
  if (!rows.length) return false;
  const changeId = at.changeId ?? crypto.randomUUID();
  const res = await db.execute(
    sql`insert into ${changes} (user_id, device, change_id, rows)
      select ${owner.id}::uuid, ${at.device}::text, ${changeId}::uuid, ${JSON.stringify(rows)}::jsonb
      from (select pg_advisory_xact_lock(hashtextextended(${owner.id}::text, 0))) as owner_lock
      on conflict (user_id, device, change_id) do nothing
      returning seq`,
  );
  const got = Array.isArray(res) ? res : ((res as { rows?: unknown[] }).rows ?? []);
  return got.length > 0;
}
