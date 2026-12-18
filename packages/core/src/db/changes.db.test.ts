/**
 * The list of changes on a real Postgres with the committed migrations (DT-66, Q-586 (a); DT-30).
 * No code writes it yet (slice 5): the test writes it directly, as `schema.test.ts` does.
 */
import { and, asc, gt, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import * as s from "./schema";
import { createTestDb, createTestUser, type TestDb } from "./test-db";

let db: TestDb;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  a = ownerFromVerifiedSession(await createTestUser(db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(db, "b@example.test"));
});
afterAll(() => close());

const rows = [{ table: "entries", before: [], after: [{ id: "x", ml: "250" }] }];
const change = (o: Owner, changeId: string, device = "phone-1") => ({
  userId: o.id,
  device,
  changeId,
  rows,
});
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("the list of changes (DT-66)", () => {
  it("is there after the real migrations, empty", async () => {
    expect(await db.select().from(s.changes)).toEqual([]);
  });

  it("a second person's changes are not read through the owner (DT-30)", async () => {
    await db.insert(s.changes).values([change(a, id(1)), change(b, id(2))]);
    const ofA = await db.select().from(s.changes).where(ownedBy(s.changes, a));
    expect(ofA.map((r) => r.changeId)).toEqual([id(1)]);
    expect(ofA[0]!.rows).toEqual(rows);
  });

  it("a repeated device + change id is refused, or skipped with on conflict do nothing", async () => {
    await expect(db.insert(s.changes).values(change(a, id(1)))).rejects.toThrow();
    const again = await db
      .insert(s.changes)
      .values(change(a, id(1)))
      .onConflictDoNothing()
      .returning();
    expect(again).toEqual([]);
    // the same change id from another device, or another person, is another change
    await db.insert(s.changes).values([change(a, id(1), "phone-2"), change(b, id(1))]);
    const n = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from changes`,
    );
    expect(n.rows[0]!.n).toBe(4);
  });

  it("the server's order: since a mark, for this owner, in the order stored", async () => {
    const all = await db
      .select({ seq: s.changes.seq, changeId: s.changes.changeId })
      .from(s.changes)
      .where(ownedBy(s.changes, a))
      .orderBy(asc(s.changes.seq));
    const mark = all[0]!.seq;
    await db.insert(s.changes).values(change(a, id(3)));
    const since = await db
      .select({ seq: s.changes.seq, changeId: s.changes.changeId })
      .from(s.changes)
      .where(and(ownedBy(s.changes, a), gt(s.changes.seq, mark)))
      .orderBy(asc(s.changes.seq));
    expect(since.map((r) => r.changeId)).toEqual([id(1), id(3)]);
    expect(since[0]!.seq).toBeLessThan(since[1]!.seq);
  });

  it("refuses a change with no rows, or rows that are not a list", async () => {
    await expect(
      db.insert(s.changes).values({ ...change(a, id(4)), rows: [] }),
    ).rejects.toThrow();
    await expect(
      db.insert(s.changes).values({ ...change(a, id(5)), rows: {} as never }),
    ).rejects.toThrow();
    await expect(db.insert(s.changes).values(change(a, id(6), ""))).rejects.toThrow();
  });

  it("goes with its owner", async () => {
    await db.execute(sql`delete from "user" where id = ${b.id}`);
    const left = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from changes where user_id = ${b.id}`,
    );
    expect(left.rows[0]!.n).toBe(0);
  });
});
