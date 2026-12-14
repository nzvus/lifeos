/**
 * conditional.ts step 5 with store.ts (Q-496 (a)): a server that starts knowing nothing takes
 * the kept answers from the store and asks the database one md5 each — and still answers what
 * the plain read answers, after a write by anyone and with a store that lies.
 */
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { conditionalPglite, pgliteDb } from "./client";
import type { Wire } from "./conditional";
import * as schema from "./schema";
import { pack, packedStore, unpack, type Kv } from "./store";
import { createTestDb, createTestUser, type TestDb } from "./test-db";

type Sent = { text: string; rows: number; cols: number };

describe("kept answers that outlive the server", () => {
  let first: TestDb;
  let close: () => Promise<void>;
  let woken: () => { db: TestDb; sent: Sent[] };
  const items = new Map<string, unknown>();
  const kv: Kv = {
    get: (key) => Promise.resolve(items.get(key) ?? null),
    set: (key, value) => Promise.resolve(void items.set(key, value)),
  };

  beforeAll(async () => {
    const store = packedStore(kv);
    const t = await createTestDb({ reads: { verify: true, each: true, store } });
    first = t.db;
    close = t.close;
    // A server with nothing in memory, on the same database and the same store. Its statements
    // pass through the first layer as they are (none starts with `select` but the position).
    woken = () => {
      const sent: Sent[] = [];
      const db = drizzle(t.client, { schema });
      pgliteDb(
        db,
        conditionalPglite(t.client, {
          verify: true,
          store,
          wire: (text: string, a: Wire) =>
            sent.push({
              text,
              rows: a.rows.length,
              cols: Array.isArray(a.rows[0]) ? a.rows[0].length : -1,
            }),
        }),
      );
      return { db, sent };
    };
    for (let i = 0; i < 6; i += 1) await createTestUser(first, `u${i}@example.test`);
  });
  afterAll(() => close());

  const users = (db: TestDb) =>
    db.execute(sql`select "id", "email", "name" from "user" order by "email"`);
  const plain = (db: TestDb) =>
    db.transaction((tx) =>
      tx.execute(sql`select "id", "email", "name" from "user" order by "email"`),
    );

  it("a woken server asks one md5 and brings no rows", async () => {
    const before = await users(first);
    expect(items.size).toBeGreaterThan(0);
    const { db, sent } = woken();
    const after = await users(db);
    expect(after.rows).toEqual(before.rows);
    expect(after.rows).toHaveLength(6);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ rows: 1, cols: 1 });
  });

  it("written while no server ran: the woken one answers as the database does now", async () => {
    await users(first);
    await first.transaction((tx) =>
      tx.execute(
        sql`update "user" set "name" = 'asleep' where "email" = 'u3@example.test'`,
      ),
    );
    const { db, sent } = woken();
    const after = await users(db);
    expect(after.rows).toEqual((await plain(first)).rows);
    expect(after.rows.map((r) => r.name)).toContain("asleep");
    // the md5, then only the row that changed
    expect(sent.map((s) => s.rows)).toEqual([1, 1]);
  });

  it("an item altered in the store is not used", async () => {
    await users(first);
    for (const [k, v] of items) items.set(k, (v as string).slice(0, -8) + "AAAAAAA=");
    const { db, sent } = woken();
    expect((await users(db)).rows).toEqual((await plain(first)).rows);
    expect(sent.map((s) => s.rows)).toEqual([6]);
  });

  it("another database's answer to the same statement fails this database's md5", async () => {
    await users(first);
    const sent: number[] = [];
    const t = await createTestDb({
      reads: {
        verify: true,
        store: packedStore(kv),
        wire: (_: string, a: Wire) => sent.push(a.rows.length),
      },
    });
    await createTestUser(t.db, "only@example.test");
    sent.length = 0;
    const got = await users(t.db);
    expect(got.rows.map((r) => r.email)).toEqual(["only@example.test"]);
    // the md5 differs from the stored one, so the row comes from the database
    expect(sent).toEqual([1, 1]);
    await t.close();
  });

  it("unpack refuses another statement's item, a cut one and a non-string", () => {
    const entry = { text: "select 1", params: [], stamp: "s", rows: [["1"]], fields: [] };
    const item = pack("a", entry);
    expect(unpack("a", item)).toEqual(entry);
    expect(unpack("b", item)).toBeNull();
    expect(unpack("a", item.slice(0, 20))).toBeNull();
    expect(unpack("a", { rows: [] })).toBeNull();
    expect(unpack("a", null)).toBeNull();
  });

  it("an answer larger than an item is not stored; a store that throws or hangs is absent", async () => {
    const small = new Map<string, unknown>();
    const store = packedStore(
      {
        get: () => new Promise(() => undefined),
        set: (k, v) => Promise.resolve(void small.set(k, v)),
      },
      { maxItem: 40, waitMs: 20 },
    );
    store.set("k", {
      text: "t",
      params: [],
      stamp: "s",
      rows: [["x".repeat(500)]],
      fields: [],
    });
    expect(small.size).toBe(0);
    expect(await store.get("k")).toBeNull();
    const broken = packedStore({
      get: () => Promise.reject(new Error("paused")),
      set: () => Promise.reject(new Error("paused")),
    });
    broken.set("k", { text: "t", params: [], stamp: "s", rows: [], fields: [] });
    expect(await broken.get("k")).toBeNull();
  });
});
