// The owner's lock in the read it guards (`Writer.underLock`, W-286 (2)): a verb whose read may be older
// than its lock runs again, the lock first. Two connections, every pair: `scripts/race/pairs.ts --bed food`.
import { eq, sql } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run } from "./door";
import type { Writer } from "./writer";

let db: Db;
let a: Owner;
let b: Owner;
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  return () => t.close();
});

const nameOf = (w: Writer) =>
  w.db.select({ name: s.catalogItems.name }).from(s.catalogItems);
/** Reads, then `meets`, then writes what it read and one; how often it ran. */
function verb(meets: (w: Writer, tries: number) => Promise<unknown>) {
  let tries = 0;
  const it = defineVerb({
    name: "counted",
    input: z.object({}),
    write: async (w) => {
      tries += 1;
      const { had } = await w.underLock({ had: nameOf(w) });
      await meets(w, tries);
      await w.addLater(s.catalogItems, [{ catalog: "food", name: `F${had.length}` }]);
      return tries;
    },
  });
  return it;
}
/** Another command's line, as the verb's next statement finds it once it has the lock. */
const line = (w: Writer, of: Owner) =>
  w.db.insert(s.changes).values({
    ...{
      userId: of.id,
      device: "other",
      changeId: crypto.randomUUID(),
      rows: [{ table: "kinds", before: [], after: [] }],
    },
  });

it("nothing came between: it runs once", async () => {
  const r = await run(
    db,
    a,
    verb(async () => {}),
    {},
  );
  expect(r).toMatchObject({ ok: true, value: 1 });
});

it("a line of the owner's came between: nothing of the first try stays, the second is whole", async () => {
  const r = await run(
    db,
    a,
    verb((w) => line(w, a)),
    {},
  );
  expect(r).toMatchObject({ ok: true, value: 2 });
  const items = await db.select({ name: s.catalogItems.name }).from(s.catalogItems);
  expect(items).toEqual([{ name: "F0" }]);
});

it("another owner's line is no matter", async () => {
  const r = await run(
    db,
    a,
    verb((w) => line(w, b)),
    {},
  );
  expect(r).toMatchObject({ ok: true, value: 1 });
});

it("a key taken on an old read is read again; one still taken is thrown", async () => {
  const clash = (w: Writer) =>
    w.db.insert(s.changes).values({ userId: sql`null`, device: "x" } as never);
  const once = verb(async (w, tries) => (tries === 1 ? clash(w) : undefined));
  expect(await run(db, a, once, {})).toMatchObject({ ok: true, value: 2 });
  await expect(run(db, a, verb(clash), {})).rejects.toThrow();
});

it("inside a transaction that cannot run again the lock comes first", async () => {
  const r = await db.transaction((t) =>
    run(
      t as unknown as Db,
      a,
      verb((w) => line(w, a)),
      {},
    ),
  );
  expect(r).toMatchObject({ ok: true, value: 1 });
  const mine = await db.select().from(s.changes).where(eq(s.changes.userId, a.id));
  expect(mine).toHaveLength(2);
});
