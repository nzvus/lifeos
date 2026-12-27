/**
 * The order of one phone's writes on a set (ADR-0070, TR-07): a request still on its way when its
 * tab closed can land after a newer one. Each write says its place in the phone's own order; it is
 * the start of the write's id in the list of changes, whose last digit says which numbers it wrote.
 * So the server knows what the same phone wrote after it. Two phones are never compared: between
 * them the last to arrive wins.
 */
import { and, eq, gte, lte, or, sql } from "drizzle-orm";
import { changes } from "../db/schema/changes";
import { ownedBy } from "../identity/owner";
import { SERVER } from "../sync/list";
import type { Writer } from "../verbs/writer";
import type { CheckedSet } from "./set-input";

/** The phone's own 24 characters, then 11 digits that only grow: a uuid but for its last digit. */
export const ORDER =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{11}$/;

/** What a write says, a bit each; a count is of both sides, a set taken off is all of it. */
export const SAID = { left: 1, right: 2, count: 3, load: 4, rir: 8, all: 15 };
export const saidBy = (c: Partial<CheckedSet>) =>
  (c.reps === undefined && c.durationS === undefined ? 0 : SAID.count) |
  (c.loadKg === undefined ? 0 : SAID.load) |
  (c.rir === undefined ? 0 : SAID.rir);

/** The id of its line in the list of changes. */
export const lineId = (order: string | undefined, said: number) =>
  order && order + said.toString(16);

/** A line of the list that found this set stored. */
export const foundSet = (id: string) => {
  const row = JSON.stringify([{ table: "training_sets", before: [{ id }] }]);
  return sql`${changes.rows} @> ${row}::jsonb`;
};

/** What each write of the same phone since said of these rows, its own repeat too: `SAID`'s bits, 0
 * for a set put back. Asked with the rows held (`hasTwin`), so of two that land together the second
 * sees the first. */
export async function linesSince(
  w: Writer,
  order: string | undefined,
  rows: readonly string[],
): Promise<number[]> {
  if (!order || rows.length === 0) return [];
  const lines = await w.db
    .select({ id: changes.changeId })
    .from(changes)
    .where(
      and(
        ownedBy(changes, w.owner),
        eq(changes.device, SERVER),
        gte(changes.changeId, order + "0"),
        lte(changes.changeId, order.slice(0, 24) + "f".repeat(12)),
        or(...rows.map(foundSet)),
      ),
    );
  return lines.map((l) => parseInt(l.id.slice(-1), 16));
}

/** The numbers said since, all together. */
export const saidSince = async (...a: Parameters<typeof linesSince>) =>
  (await linesSince(...a)).reduce((all, said) => all | said, 0);
