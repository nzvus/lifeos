/**
 * core/entries/once.ts — an entry its screen made the id of is stored once (ADR-0070): asked again
 * after an answer that never came, its insert writes nothing and what is there is the answer.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

/**
 * `write` with the id; the id taken, `there` answers instead (given the entry's kind). Read only
 * when the write failed. The first one deleted since: a new entry, with no id of the screen's.
 */
export async function onceById<T>(
  db: Db,
  owner: Owner,
  id: string | undefined,
  write: (id?: string) => Promise<T>,
  there: (id: string, kind: string) => T | Promise<T>,
): Promise<T> {
  if (!id) return write();
  try {
    return await write(id);
  } catch (lost) {
    const [row] = await db
      .select({ kind: entries.kind, deletedAt: entries.deletedAt })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.id, id)));
    if (!row) throw lost;
    return row.deletedAt ? write() : there(id, row.kind);
  }
}
