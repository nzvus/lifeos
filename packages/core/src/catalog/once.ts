/**
 * core/catalog/once.ts — a thing of the catalog its screen made the id of is stored once (ADR-0070):
 * its name must be new, so asked again after an answer that never came it would be refused for its
 * own. `entries/once.ts` is the same for what is logged.
 */
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogItems } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { UUID } from "../shapes";

/**
 * `write` with the id; refused, or the id taken, `there` answers for the one it stored the first
 * time. Read only then. That one deleted since: a new thing, with no id of the screen's. Another
 * person's id: refused, their thing is not read.
 */
export async function thingOnce<T>(
  db: Db,
  owner: Owner,
  id: string | undefined,
  write: (id?: string) => Promise<T>,
  there: (id: string) => T | Promise<T>,
  /** Whether an answer is a refusal; one in words is. */
  no: (answer: T) => boolean = (answer) => typeof answer === "string",
): Promise<T> {
  if (!id || !UUID.test(id)) return write();
  const first = await write(id).then(
    (answer) => ({ answer }),
    (lost: unknown) => ({ lost }),
  );
  if ("answer" in first && !no(first.answer)) return first.answer;
  const [row] = await db
    .select({ deletedAt: catalogItems.deletedAt })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, id)));
  if (row) return row.deletedAt ? write() : there(id);
  if ("answer" in first) return first.answer;
  throw first.lost;
}
