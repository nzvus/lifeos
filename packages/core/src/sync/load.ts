/**
 * core/sync/load.ts — a device's first load (DT-66, DT-60; ADR-0070, Q-586 (a): «all your data,
 * loaded once»): every row of his in the export's tables (`V2_TABLES`: `timings` left out, the
 * phone draws none, Q-592 (a); the list of changes in no export) and the mark — the last `seq`
 * of his list — read in **one snapshot**, so no change falls between the rows and the mark: the
 * device's next «what changed since» starts exactly where its rows end.
 * The device takes it with `account/load-file.ts` `replaceTables` (his rows and its outbox
 * replaced: a `reset` after a restore drops what was not sent, Q-590 (a)).
 * Node-free: a device reads the answer's schema.
 */
import { eq, sql } from "drizzle-orm";
import * as z from "zod";
import { V2_TABLES, type V2TableKey, type V2Tables } from "../account/export-file";
import type { Db } from "../db/db";
import { user } from "../db/schema/auth";
import { changes } from "../db/schema/changes";
import { ownedBy, type Owner } from "../identity/owner";

/** What the first load answers: whose rows, the mark they are as of, the rows by table. */
export const loadAnswer = z.object({
  owner: z.object({ id: z.uuid(), name: z.string(), email: z.string() }),
  mark: z.number().int().min(0),
  tables: z.object(
    Object.fromEntries(
      Object.keys(V2_TABLES).map((k) => [k, z.array(z.record(z.string(), z.unknown()))]),
    ) as Record<V2TableKey, z.ZodArray<z.ZodRecord<z.ZodString, z.ZodUnknown>>>,
  ),
});
export type Load = {
  owner: { id: string; name: string; email: string };
  mark: number;
  tables: V2Tables;
};

/**
 * Every row of the owner and his list's last `seq`, in one read-only transaction at «repeatable
 * read»: one snapshot. His changes commit in `seq` order (the owner's lock, `sync/list.ts`), so a
 * snapshot that holds `seq` n holds every change before it, and none after it. Rows travel as the
 * export's file does: without `userId` (the loader sets the owner), dates as their JSON.
 */
export async function readLoad(db: Db, owner: Owner): Promise<Load> {
  return db.transaction(
    async (tx) => {
      const t = tx as unknown as Db;
      const [who] = await t
        .select({ id: user.id, name: user.name, email: user.email })
        .from(user)
        .where(eq(user.id, owner.id));
      if (!who) throw new Error("readLoad: no such owner");
      const [last] = await t
        .select({ seq: sql<number | null>`max(${changes.seq})`.mapWith(Number) })
        .from(changes)
        .where(ownedBy(changes, owner));
      return { owner: who, mark: last?.seq ?? 0, tables: await ownerRows(t, owner) };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}

/**
 * Every row of the owner in the export's tables, without `userId`: what a first load sends and
 * what a device holds (`outbox.ts` `readHeld`, the phone's tables against the server's, change
 * `2026-12-19-read-door` slice 0). Run it inside a transaction for one snapshot.
 */
export async function ownerRows(db: Db, owner: Owner): Promise<V2Tables> {
  const tables = {} as Record<string, unknown[]>;
  for (const [name, table] of Object.entries(V2_TABLES)) {
    const rows = (await db.select().from(table).where(ownedBy(table, owner))) as Record<
      string,
      unknown
    >[];
    tables[name] = rows.map(({ userId: _owner, ...r }) => r);
  }
  return tables as unknown as V2Tables;
}
