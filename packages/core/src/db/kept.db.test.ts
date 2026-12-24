/**
 * kept.ts on a real Postgres (PGlite, the committed migrations): a kept value is the one its
 * computation gives now, whatever was written in between, and it is not computed again when
 * nothing it read was written (DT-63). Every other DB test that passes through `kept` also
 * computes again at each kept value and compares (`verify`).
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import type { Db } from "./db";
import { kept, keyOf } from "./kept";
import { createTestDb, createTestUser, type TestDb } from "./test-db";

describe("keyOf", () => {
  it("is equal only for equal values", () => {
    const same = [
      [
        { a: 1, b: [new Date(5), new Map([["k", 1]])] },
        { a: 1, b: [new Date(5), new Map([["k", 1]])] },
      ],
      [new Set([1, 2]), new Set([1, 2])],
    ];
    for (const [a, b] of same) expect(keyOf(a)).toBe(keyOf(b));
    const apart: unknown[] = [
      { a: 1 },
      { a: "1" },
      { a: undefined },
      {},
      new Map([["a", 1]]),
      new Set(["a", 1]),
      [["a", 1]],
      new Date(1),
      1,
      "1",
      null,
      [1, [2]],
      [[1], 2],
      ["a,b"],
      ["a", "b"],
    ];
    expect(new Set(apart.map(keyOf)).size).toBe(apart.length);
  });

  it("writes a text that looks like another value's as itself", () => {
    const apart: unknown[] = [
      ["a", "b"],
      ['a"1:b'],
      ["#1,"],
      { "a:1": "b" },
      { a: "1:b" },
      { a: 'x"1:b"1:c' },
      { a: "x", b: "c" },
    ];
    expect(new Set(apart.map(keyOf)).size).toBe(apart.length);
  });

  it("tells two values apart by what is inside, keyed before or not", () => {
    const foods = (kcal: string) => new Map([["f", { kcal }]]);
    const [one, two] = [foods("1"), foods("2")];
    // each an input itself first: inside another it then stands as its key
    expect(keyOf({ foods: one })).not.toBe(keyOf({ foods: two }));
    const judge = (of: unknown) => ({ judge: { at: 1, foods: of } });
    expect(keyOf(judge(one))).toBe(keyOf(judge(one)));
    expect(keyOf(judge(one))).not.toBe(keyOf(judge(two)));
    expect(keyOf(judge(one))).not.toBe(keyOf({ judge: { at: 2, foods: one } }));
  });

  it("has no key for a function: what it does is not in its text", () => {
    expect(keyOf({ f: () => 1 })).toBeNull();
  });
});

describe("kept", () => {
  let db: TestDb;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let runs = 0;

  // no `verify` here: a kept value must not run its computation, and the runs are counted
  beforeAll(async () => {
    const t = await createTestDb({ reads: { each: true } });
    db = t.db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(db, "b@example.test"));
  });
  afterAll(() => close());

  const names = (prefix: string) => async () => {
    runs += 1;
    const r = await db.execute(
      sql`select "name" from "user" where "email" like ${prefix + "%"} order by "email"`,
    );
    return r.rows.map((x) => x.name as string);
  };
  const ask = (o: Owner, prefix: string) =>
    kept(db as unknown as Db, o, "names", { prefix }, names(prefix));
  const rename = (email: string, name: string) =>
    db.execute(sql`update "user" set "name" = ${name} where "email" = ${email}`);

  it("computes once, then gives the kept value while nothing it read was written", async () => {
    runs = 0;
    expect(await ask(a, "a@")).toEqual(["a"]);
    expect(await ask(a, "a@")).toEqual(["a"]);
    expect(await ask(a, "a@")).toEqual(["a"]);
    expect(runs).toBe(1);
  });

  it("a write that changes no answer it read keeps it; one that does computes again", async () => {
    runs = 0;
    await ask(a, "a@");
    await rename("b@example.test", "other");
    expect(await ask(a, "a@")).toEqual(["a"]);
    expect(runs).toBe(0);
    await rename("a@example.test", "anna");
    expect(await ask(a, "a@")).toEqual(["anna"]);
    expect(await ask(a, "a@")).toEqual(["anna"]);
    expect(runs).toBe(1);
  });

  it("keeps each owner's and each argument's value apart (per-user isolation)", async () => {
    runs = 0;
    expect(await ask(b, "b@")).toEqual(["other"]);
    expect(await ask(a, "b@")).toEqual(["other"]);
    expect(await ask(b, "a@")).toEqual(["anna"]);
    expect(runs).toBe(3);
  });

  it("never keeps a computation that writes or opens a transaction", async () => {
    let n = 0;
    const bump = () =>
      kept(db as unknown as Db, a, "bump", {}, async () => {
        n += 1;
        await rename("b@example.test", `n${n}`);
        return n;
      });
    expect([await bump(), await bump()]).toEqual([1, 2]);
    const inTx = () =>
      kept(db as unknown as Db, a, "tx", {}, async () => {
        n += 1;
        return db.transaction(
          async (tx) => (await tx.execute(sql`select 1 as "x"`)).rows.length + n,
        );
      });
    expect([await inTx(), await inTx()]).toEqual([4, 5]);
  });

  it("an outer value falls with what an inner one read", async () => {
    let outerRuns = 0;
    const outer = () =>
      kept(db as unknown as Db, a, "outer", {}, async () => {
        outerRuns += 1;
        return (await ask(a, "a@")).join("+") + "!";
      });
    expect(await outer()).toBe("anna!");
    expect(await outer()).toBe("anna!");
    expect(outerRuns).toBe(1);
    await rename("a@example.test", "a");
    expect(await outer()).toBe("a!");
    expect(outerRuns).toBe(2);
  });

  it("is the plain computation after 150 random writes", async () => {
    const emails = ["a@example.test", "b@example.test"];
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    runs = 0;
    let asked = 0;
    for (let i = 0; i < 150; i++) {
      if (rnd(3) > 0) await rename(emails[rnd(2)]!, `v${rnd(4)}`);
      const prefix = ["a@", "b@", ""][rnd(3)]!;
      const got = await ask(rnd(2) ? a : b, prefix);
      asked += 1;
      expect(got).toEqual(await names(prefix)());
      runs -= 1;
    }
    // some were kept: the test would prove nothing if every one was computed
    expect(runs).toBeLessThan(asked);
    expect(runs).toBeGreaterThan(0);
  });
});

describe("kept, under `verify` (every other test database)", () => {
  it("a kept value is frozen: a caller that changes it throws", async () => {
    const t = await createTestDb();
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const list = () =>
      kept(t.db as unknown as Db, o, "list", {}, async () => {
        const r = await t.db.execute(sql`select "email" from "user"`);
        return { rows: r.rows.map((x) => x.email as string) };
      });
    const first = await list();
    expect(() => first.rows.push("x")).toThrow();
    expect((await list()).rows).toEqual(["a@example.test"]);
    await t.close();
  });

  it("throws when a computation has an input that is not an argument or a read", async () => {
    const t = await createTestDb();
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    let hidden = 0;
    const bad = () =>
      kept(t.db as unknown as Db, o, "bad", {}, async () => {
        await t.db.execute(sql`select "email" from "user"`);
        return (hidden += 1);
      });
    await bad();
    await expect(bad()).rejects.toThrow("kept value differs");
    await t.close();
  });

  it("throws when an input is changed after a piece took it (P3: keyed once per object)", async () => {
    const t = await createTestDb();
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const list = ["a"];
    const size = () =>
      kept(t.db as unknown as Db, o, "size", { list }, async () => list.length);
    expect(await size()).toBe(1);
    expect(await size()).toBe(1);
    list.push("b");
    await expect(size()).rejects.toThrow("input changed after it was keyed: list");
    await t.close();
  });
});

describe("kept, an input keyed once per object (DT-63)", () => {
  it("two objects of equal value have one key, a changed copy another", async () => {
    const t = await createTestDb({ reads: { each: true } });
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    let runs = 0;
    const size = (list: readonly string[]) =>
      kept(t.db as unknown as Db, o, "size", { list }, async () => {
        runs += 1;
        return list.length;
      });
    const one = ["a", "b"];
    expect(await size(one)).toBe(2);
    expect(await size(one)).toBe(2);
    expect(await size(["a", "b"])).toBe(2);
    expect(runs).toBe(1);
    expect(await size([...one, "c"])).toBe(3);
    expect(runs).toBe(2);
    await t.close();
  });
});

describe("kept, a room per name (DT-63, task 5c)", () => {
  it("rows kept one by one never push another name's piece out", async () => {
    const t = await createTestDb({ reads: { each: true } });
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const db = t.db as unknown as Db;
    const runs = new Map<string, number>();
    const piece = (name: string, n: number, size?: number) =>
      kept(
        db,
        o,
        name,
        { n },
        async () => {
          runs.set(name + n, (runs.get(name + n) ?? 0) + 1);
          return n;
        },
        size,
      );
    await piece("page", 0);
    // 100 rows, more than the default room of 32, each in its own name's room
    for (let n = 0; n < 100; n++) await piece("row", n, 100);
    for (let n = 0; n < 100; n++) expect(await piece("row", n, 100)).toBe(n);
    expect(await piece("page", 0)).toBe(0);
    expect(runs.get("page0")).toBe(1);
    expect([...runs].filter(([k, v]) => k.startsWith("row") && v !== 1)).toEqual([]);
    // the default room still lets the oldest go: 40 under a name of 32
    for (let n = 0; n < 40; n++) await piece("small", n);
    await piece("small", 0);
    expect(runs.get("small0")).toBe(2);
    await t.close();
  });
});
