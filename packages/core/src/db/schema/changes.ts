/**
 * core/db/schema/changes.ts — the list of changes (DT-66, ADR-0070 amended 18 Dec, Q-586 (a)):
 * one row a write, holding the rows that write changed, before and after, as the door recorded
 * them (`verbs/writer.ts` `Change`). The same table on both sides:
 *   - on the server, the list a device reads «what changed since my mark» from (`seq`);
 *   - on a device, its outbox: a row is there until the server says it is stored, then deleted,
 *     so no «sent» column is needed (slice 7).
 * Holds nothing of his that is not in his tables: not in his export (`OWNED_TABLES`), not loaded
 * by the export loader; dropping the table loses no data of his.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import type { Change } from "../../verbs/writer";
import { ownerColumn, tstz } from "./columns";

export const changes = pgTable(
  "changes",
  {
    userId: ownerColumn(),
    /** The device that made the write (its own id), or the server for a write made there. */
    device: text("device").notNull(),
    /** Made by the device with the write: with `device`, a repeat of the same send is known. */
    changeId: uuid("change_id").notNull(),
    /** The server's order (on a device, the outbox's order): a number, never a time — two writes
     * can share a time. A device's mark is the last `seq` it has seen. */
    seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity().notNull(),
    /** The rows the write changed: `[{ table, before, after }]`, at least one. */
    rows: jsonb("rows").$type<Change[]>().notNull(),
    /** When it was stored here: on a device the write, on the server its arrival (ADR-0070's
     * tripwire: a write not on the server a day later). */
    createdAt: tstz("created_at").defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.device, t.changeId] }),
    check("changes_device_ck", sql`length(${t.device}) between 1 and 64`),
    check(
      "changes_rows_ck",
      sql`case when jsonb_typeof(${t.rows}) = 'array' then jsonb_array_length(${t.rows}) > 0 else false end`,
    ),
    // «what changed since my mark, for this owner»: where user_id = … and seq > mark order by seq
    index("changes_user_seq_ix").on(t.userId, t.seq),
  ],
);
