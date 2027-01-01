// The verb's line in the list with writes that name other rows (W-280 (5), `Writer.holds`): only when
// every row they name is one the verb said it holds, or one it adds; else a statement after them.
// Two connections, every pair: `scripts/race/pairs.ts`.
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { defineVerb, run } from "./door";
import type { Writer } from "./writer";

it("one statement when all it names is held, two when one thing is not", async () => {
  const t = await createTestDb({ reads: "plain" });
  let sent = 0;
  const logger = { logQuery: () => void (sent += 1) };
  const db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  const userId = await createTestUser(db as never, "a@example.test");
  const a = ownerFromVerifiedSession(userId);
  const item = async (name: string) => {
    const row = { userId, catalog: "food", name };
    return (await db.insert(s.catalogItems).values(row).returning())[0]!.id;
  };
  const [oats, rye] = [await item("Oats"), await item("Rye")];
  const meal = { kind: "meal", day: "2026-11-11", status: "done" } as const;
  const [e] = await db
    .insert(s.entries)
    .values({ userId, ...meal })
    .returning();
  const line = { name: "x", quantity: "1", unit: "g" };
  const count = async (write: (w: Writer) => Promise<unknown>) => {
    sent = 0;
    const r = await run(
      db,
      a,
      defineVerb({ name: "some", input: z.object({}), write }),
      {},
    );
    const n = sent;
    const [last] = (
      await db.select().from(s.changes).where(eq(s.changes.userId, userId))
    ).slice(-1);
    // whichever way it went, the line says what was written
    expect(r.ok && JSON.parse(JSON.stringify(r.changes))).toEqual(last!.rows);
    return n;
  };
  /** A pasto with a line on each of these. */
  const put = async (w: Writer, itemIds: string[]) => {
    const id = crypto.randomUUID();
    await w.addLater(s.entries, [{ id, ...meal }]);
    await w.addLater(
      s.entryLines,
      itemIds.map((itemId, position) => ({ entryId: id, itemId, position, ...line })),
    );
  };
  const names = (w: Writer, itemId: string | null) =>
    w.changeLater(s.entries, eq(s.entries.id, e!.id), { itemId });
  const on = { entryId: e!.id, itemId: oats, ...line };
  expect([
    await count((w) => put(w, [oats])),
    await count((w) => (w.holds([oats]), put(w, [oats]))),
    await count((w) => (w.holds([oats]), put(w, [oats, rye]))),
    await count((w) => (w.holds([oats]), w.holds([rye]), put(w, [oats, rye]))),
    await count((w) => (w.holds([oats]), names(w, oats))),
    await count((w) => (w.holds([oats]), names(w, rye))),
    await count((w) => (w.holds([oats]), names(w, null))),
    // its marca or its entry is named too
    await count(
      (w) => (w.holds([oats]), w.addLater(s.entryLines, [{ ...on, position: 0 }])),
    ),
  ]).toEqual([2, 1, 2, 1, 1, 2, 1, 2]);
  await t.close();
});
