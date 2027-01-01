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
 * person's id: refused, their thing is not read. `named`: of an add that is its name alone, renamed
 * or archived since it is no more the one asked for, and the name is judged as any new one's.
 */
export async function thingOnce<T>(
  db: Db,
  owner: Owner,
  id: string | undefined,
  write: (id?: string) => Promise<T>,
  there: (id: string) => T | Promise<T>,
  /** Whether an answer is a refusal; one in words is. */
  no: (answer: T) => boolean = (answer) => typeof answer === "string",
  named?: string,
): Promise<T> {
  if (!id || !UUID.test(id)) return write();
  const first = await write(id).then(
    (answer) => ({ answer }),
    (lost: unknown) => ({ lost }),
  );
  if ("answer" in first && !no(first.answer)) return first.answer;
  const [row] = await db
    .select({
      name: catalogItems.name,
      archivedAt: catalogItems.archivedAt,
      deletedAt: catalogItems.deletedAt,
    })
    .from(catalogItems)
    .where(and(ownedBy(catalogItems, owner), eq(catalogItems.id, id)));
  const other = named !== undefined && (row?.archivedAt || row?.name !== named);
  if (row) return row.deletedAt || other ? write() : there(id);
  if ("answer" in first) return first.answer;
  throw first.lost;
}
