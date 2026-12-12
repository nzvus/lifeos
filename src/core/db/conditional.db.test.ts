/**
 * conditional.ts on a real Postgres (PGlite, the committed migrations): what it returns is what
 * the plain read returns, whatever was written in between; an unchanged read sends one row of
 * one value (W-183). Every other DB test also runs through it in `verify`.
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { conditionalReads, type Wire } from "./conditional";
import { createTestDb, createTestUser, type TestDb } from "./test-db";

type Sent = { text: string; rows: number; cols: number };

describe("conditional reads", () => {
  let db: TestDb;
  let plain: TestDb;
  let close: () => Promise<void>;
  const sent: Sent[] = [];

  beforeAll(async () => {
    const t = await createTestDb({
      reads: {
        wire: (text: string, a: Wire) =>
          sent.push({
            text,
            rows: a.rows.length,
            cols: Array.isArray(a.rows[0]) ? a.rows[0].length : -1,
          }),
      },
    });
    db = t.db;
    close = t.close;
    // The same database read with no layer: a transaction's client never passes through it.
    plain = {
      execute: (q: Parameters<TestDb["execute"]>[0]) =>
        db.transaction((tx) => tx.execute(q)),
    } as unknown as TestDb;
    await createTestUser(db, "a@example.test");
    await createTestUser(db, "b@example.test");
  });
  afterAll(() => close());

  const users = () =>
    db.execute(sql`select "id", "email", "name" from "user" order by "email"`);

  it("the first read carries the rows, the second only the md5", async () => {
    sent.length = 0;
    const first = await users();
    const second = await users();
    expect(second.rows).toEqual(first.rows);
    expect(first.rows.map((r) => r.email)).toEqual(["a@example.test", "b@example.test"]);
    expect(first.rows[0]).not.toHaveProperty("__stamp");
    expect(sent.map((s) => s.rows)).toEqual([2, 1]);
    expect(sent[1]!.cols).toBe(1);
  });

  it("a write is seen at once, by the next read", async () => {
    await users();
    await db.execute(
      sql`update "user" set "name" = 'changed' where "email" = 'a@example.test'`,
    );
    sent.length = 0;
    const after = await users();
    expect(after.rows[0]!.name).toBe("changed");
    // The md5 asked (1 row), then the rows again (2).
    expect(sent.map((s) => s.rows)).toEqual([1, 2]);
  });

  it("a caller that changes its rows does not change the next caller's", async () => {
    const one = await users();
    one.rows[0]!.name = "mine";
    expect((await users()).rows[0]!.name).toBe("changed");
  });

  it("no rows, two columns of one name, nulls, json and an order all come back as plain", async () => {
    const reads = [
      sql`select "id" from "user" where "email" = 'nobody'`,
      sql`select a."id", b."id", a."email" from "user" a join "user" b on a."id" <> b."id" order by a."email" desc`,
      sql`select null::text as n, '{"a":[1,2]}'::jsonb as j, 1.50::numeric as d, now()::date as t, array[1,2] as arr`,
      sql`select "email" from "user" order by "email" desc limit 1`,
    ];
    for (const q of reads)
      for (let i = 0; i < 2; i += 1) {
        const [a, b] = [await db.execute(q), await plain.execute(q)];
        expect(a.rows).toEqual(b.rows);
        expect(a.fields.map((f) => f.name)).toEqual(b.fields.map((f) => f.name));
      }
  });

  it("random writes between reads: always the plain answer", async () => {
    let seed = 20261213;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const reads = [
      sql`select "id", "email", "name" from "user" order by "email"`,
      sql`select count(*)::int as n from "user"`,
      sql`select "name" from "user" where "name" like 'n%' order by "name", "email"`,
    ];
    for (let step = 0; step < 120; step += 1) {
      const kind = rnd(4);
      if (kind === 0) await createTestUser(db, `r${step}@example.test`);
      if (kind === 1)
        await db.execute(
          sql`update "user" set "name" = ${"n" + rnd(5)} where "email" = (select "email" from "user" order by "email" offset ${rnd(3)} limit 1)`,
        );
      if (kind === 2)
        await db.execute(
          sql`delete from "user" where "email" = ${`r${step - rnd(9)}@example.test`}`,
        );
      const q = reads[rnd(reads.length)]!;
      expect((await db.execute(q)).rows).toEqual((await plain.execute(q)).rows);
    }
  });

  it("a statement that cannot be wrapped is sent plain, its own error thrown", async () => {
    const out = await db.execute(
      sql`select "id" from "user" order by "email" limit 1 for update`,
    );
    expect(out.rows).toHaveLength(1);
    await expect(db.execute(sql`select "nope" from "user"`)).rejects.toThrow();
  });

  it("keeps no more than its ceiling: the oldest answer leaves", async () => {
    const seen: string[] = [];
    const send = async (text: string) => {
      seen.push(
        text.startsWith("with")
          ? text.includes("row_number")
            ? "rows"
            : "md5"
          : "plain",
      );
      return {
        rows: text.includes("row_number")
          ? [["h" + text.length, "x".repeat(40)]]
          : [["h" + (text.length + 37)]],
      };
    };
    const reads = conditionalReads<undefined>(send, { maxBytes: 100 });
    await reads("select 1", [], true, undefined);
    await reads("select 22", [], true, undefined);
    await reads("select 333", [], true, undefined);
    seen.length = 0;
    await reads("select 1", [], true, undefined);
    expect(seen).toEqual(["rows"]);
  });
});
