/**
 * W-238 (change 2026-12-19-read-door; PAT-114, DT-30; floors.md 5): `readIntakeDays` takes the
 * door's rows (`read/rows.ts` `entryRows`) and counts them itself. Its old body, whose count was
 * Postgres' own, is pasted whole below as it was before; on random voci of two people, 60 random
 * days since give equal answers. The old SQL had no `ORDER BY`, so the two are compared sorted by
 * their JSON text; the order of the new one is asserted on its own (day by day), and no caller
 * reads an order (`dock-data.ts`, `usualADay`, `readIntakeUses` add up by thing). This copy lives
 * for this step only (the change's step 5).
 */
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { catalogItems, entries, entryLines } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { LINE_ENTRY, readIntakeDays } from "../food/catalog";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries } from "./seed";

// ── the old body, whole, as before W-238 ────────────────────────────────────────────────────
async function oldReadIntakeDays(
  db: Db,
  owner: Owner,
  since: IsoDate,
): Promise<{ itemId: string; day: IsoDate; n: number }[]> {
  const times = sql<number>`count(*)::int`;
  const rows = await db
    .select({ itemId: entryLines.itemId, day: entries.day, n: times })
    .from(entryLines)
    .innerJoin(entries, LINE_ENTRY)
    .where(
      and(
        ownedBy(entryLines, owner),
        eq(entries.kind, "intake"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, since),
      ),
    )
    .groupBy(entryLines.itemId, entries.day);
  return rows.flatMap((r) =>
    r.itemId ? [{ itemId: r.itemId, day: r.day, n: r.n }] : [],
  );
}

const sorted = <T>(xs: readonly T[]) =>
  [...xs].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

describe("W-238: readIntakeDays through the door answers as before (PAT-114, DT-30)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let statements = 0;
  const people: Owner[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n] of [
      ["a@example.invalid", 41],
      ["b@example.invalid", 5],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const r = seeded(n);
      await seedEntries(db, owner, r, 220);
      // his own few «assunzioni», several on a day: random voci alone seldom repeat one
      const foods = await db
        .insert(catalogItems)
        .values(
          ["x", "y", "z"].map((name) => ({ userId: owner.id, catalog: "food", name })),
        )
        .returning({ id: catalogItems.id });
      for (let i = 0; i < 120; i++) {
        const [e] = await db
          .insert(entries)
          .values({
            userId: owner.id,
            kind: "intake",
            day: addDays(FIRST, r.int(0, SPAN)),
            status: r.pick(["done", "done", "done", "planned"] as const),
            ...(r.next() < 0.1 ? { deletedAt: new Date(0) } : {}),
          })
          .returning({ id: entries.id });
        await db.insert(entryLines).values(
          Array.from({ length: r.int(1, 3) }, (_, position) => ({
            userId: owner.id,
            entryId: e!.id,
            position,
            itemId: r.next() < 0.15 ? null : r.pick(foods).id,
            name: "x",
            quantity: "1",
            unit: "g",
          })),
        );
      }
      people.push(owner);
    }
  }, 180_000);
  afterAll(() => close());

  it("60 days since × two people: equal, one statement, the days in order", async () => {
    const r = seeded(11);
    let answered = 0;
    let repeated = 0;
    for (let i = 0; i < 60; i++) {
      const since = addDays(FIRST, r.int(-5, SPAN + 2));
      for (const owner of people) {
        statements = 0;
        const now = await readIntakeDays(db, owner, since);
        expect(statements).toBe(1);
        expect(sorted(now)).toEqual(sorted(await oldReadIntakeDays(db, owner, since)));
        const days = now.map((d) => d.day);
        expect(days).toEqual([...days].sort());
        if (now.length > 0) answered += 1;
        if (now.some((d) => d.n > 1)) repeated += 1;
      }
    }
    // an empty answer, or one of single times only, proves little
    expect(answered).toBeGreaterThan(90);
    expect(repeated).toBeGreaterThan(60);
  });
});
