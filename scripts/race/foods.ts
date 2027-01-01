/** scripts/race/foods.ts — what two commands on a food left (`pairs.ts`), to hold against the two orders. */
import { eq } from "drizzle-orm";
import type { Db } from "../../packages/core/src/db/db";

/** The foods with what they say, and what each line of them says itself; by name: an id is new. */
export async function standsFood(
  db: Db,
  c: typeof import("../../packages/core/src/db/schema"),
  b: { userId: string; thing: string; other: string },
) {
  const items = await db
    .select()
    .from(c.catalogItems)
    .where(eq(c.catalogItems.userId, b.userId));
  const nameOf = (id: string | null) => items.find((i) => i.id === id)?.name ?? null;
  const values = await db
    .select()
    .from(c.catalogValues)
    .where(eq(c.catalogValues.userId, b.userId));
  const lines = await db
    .select({ l: c.entryLines, e: c.entries })
    .from(c.entryLines)
    .innerJoin(c.entries, eq(c.entries.id, c.entryLines.entryId))
    .where(eq(c.entryLines.userId, b.userId));
  const kept = await db
    .select()
    .from(c.entryLineValues)
    .where(eq(c.entryLineValues.userId, b.userId));
  return JSON.stringify([
    items
      .filter((i) => i.catalog !== "block")
      .map((i) => [i.name, nameOf(i.parentId), !!i.archivedAt, !!i.deletedAt].join())
      .sort(),
    values
      .filter((v) => [b.thing, b.other].includes(v.itemId) || nameOf(v.itemId) === "Coop")
      .map((v) => [nameOf(v.itemId), v.field, v.num, v.text, nameOf(v.refItemId)].join())
      .sort(),
    lines
      .map(({ l, e }) =>
        [
          ...[e.day, e.status, nameOf(l.itemId)],
          ...kept
            .filter((v) => v.lineId === l.id)
            .map((v) => `${v.field}=${v.num}`)
            .sort(),
        ].join(),
      )
      .sort(),
  ]);
}
