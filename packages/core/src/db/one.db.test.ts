/**
 * one.ts: `core` loaded twice, as Next loads it for its pages and for its routes, on one
 * database (W-250). The copy that did not open the database finds what the other keeps of it,
 * and a value it keeps is still computed again after a write.
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import type { Db } from "./db";
import type { TestDb } from "./test-db";

/** `core/db` as one bundle has it: its own copy of every module. */
async function bundle() {
  vi.resetModules();
  return {
    client: await import("./client"),
    kept: await import("./kept"),
    testDb: await import("./test-db"),
  };
}
type Bundle = Awaited<ReturnType<typeof bundle>>;

let route: Bundle;
let page: Bundle;
let db: TestDb;
let close: () => Promise<void>;
let a: Owner;
const wire: string[] = [];

beforeAll(async () => {
  route = await bundle();
  page = await bundle();
  // the route opens the database, before any page has
  const t = await route.testDb.createTestDb({
    reads: { wire: (text) => wire.push(text) },
  });
  db = t.db;
  close = t.close;
  a = ownerFromVerifiedSession(await route.testDb.createTestUser(db, "a@example.test"));
});
afterAll(() => close());

const base = () => db as unknown as Db;
const statements = async (fn: () => Promise<unknown>) => {
  wire.length = 0;
  await fn();
  return wire.length;
};

it("the two copies are two", () => {
  expect(page.client.requestScope).not.toBe(route.client.requestScope);
});

it("a page's request reads through what the route's copy opened: one question", async () => {
  expect(page.client.readsOf(base())).toBe(route.client.readsOf(base()));
  const load = async () => {
    const mine = page.client.requestScope(base());
    expect(mine).not.toBe(base());
    for (const n of ["a", "b", "c"])
      await mine.execute(sql`select "name" from "user" where "name" = ${n}`);
  };
  await load();
  expect(await statements(load)).toBe(1);
});

it("a value one copy keeps is the other's too, and a write computes it again in both", async () => {
  let runs = 0;
  const name = async (b: Bundle) => {
    const mine = b.client.requestScope(base());
    return b.kept.kept(mine, a, "name", {}, async () => {
      runs += 1;
      const r = await mine.execute(sql`select "name" from "user" where "id" = ${a.id}`);
      return (r as unknown as { rows: { name: string }[] }).rows[0]!.name;
    });
  };
  expect([await name(page), await name(page), await name(route)]).toEqual([
    "a",
    "a",
    "a",
  ]);
  expect(runs).toBe(1);
  await db.execute(sql`update "user" set "name" = 'new' where "id" = ${a.id}`);
  expect([await name(page), await name(route)]).toEqual(["new", "new"]);
  expect(runs).toBe(2);
});

it("a transaction inside it is seen by either copy: never kept", async () => {
  let runs = 0;
  const count = () =>
    page.kept.kept(base(), a, "tx", {}, () =>
      db.transaction(async (tx) => {
        runs += 1;
        return (await tx.execute(sql`select 1 as n`)).rows.length;
      }),
    );
  await count();
  await count();
  expect(runs).toBe(2);
});
