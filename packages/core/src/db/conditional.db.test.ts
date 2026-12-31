/**
 * conditional.ts on a real Postgres (PGlite, the committed migrations): what it returns is what
 * the plain read returns, whatever was written in between; an unchanged read sends one row of
 * one value (W-183). Every other DB test also runs through it in `verify`.
 */
import { inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requestScope } from "./client";
import { conditionalReads, POSITION, type Wire } from "./conditional";
import type { Db } from "./db";
import * as schema from "./schema";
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
    // The md5 asked (1 row), then only the row that changed (1 of the 2).
    expect(sent.map((s) => s.rows)).toEqual([1, 1]);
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

  it("a changed answer sends only the rows the server lacks, whatever their text", async () => {
    const odd = [
      'he said "hi", (ok)',
      "back\\slash",
      "",
      "two\nlines\tand a tab",
      "è ñ \u00a0 \u0085 🙂",
      "plain",
      " lead and trail ",
      "{a,b}",
    ];
    for (const [i, name] of odd.entries())
      await db.execute(
        sql`insert into "user" ("name", "email") values (${name}, ${`odd${i}@example.test`})`,
      );
    const q = sql`select "email", "name", "created_at", null::int as n from "user" where "email" like 'odd%' order by "email"`;
    await db.execute(q);
    await db.execute(
      sql`update "user" set "name" = 'new' where "email" = 'odd5@example.test'`,
    );
    sent.length = 0;
    const after = await db.execute(q);
    expect(after.rows).toEqual((await plain.execute(q)).rows);
    // the md5 (1 row), then the one row that changed out of the eight
    expect(sent.map((s) => s.rows)).toEqual([1, 1]);

    await db.execute(
      sql`delete from "user" where "email" in ('odd0@example.test', 'odd7@example.test')`,
    );
    sent.length = 0;
    expect((await db.execute(q)).rows).toEqual((await plain.execute(q)).rows);
    // rows that left bring no row back: the head alone says which
    expect(sent.map((s) => s.rows)).toEqual([1, 1]);
    expect(sent[1]!.text).toContain("__mark");
  });

  it("the same statement with other values gets only the rows not held", async () => {
    const q = (emails: string[]) =>
      db
        .select({ email: schema.user.email, name: schema.user.name })
        .from(schema.user)
        .where(inArray(schema.user.email, emails));
    const all = ["odd1@example.test", "odd2@example.test", "odd3@example.test"];
    await q(all);
    sent.length = 0;
    const turned = await q([all[2]!, all[0]!, all[1]!]);
    expect(turned.map((r) => r.email).sort()).toEqual([...all].sort());
    // one row on the wire: the head, no user again
    expect(sent.map((s) => s.rows)).toEqual([1]);
    sent.length = 0;
    const wider = await q([all[2]!, all[0]!, "odd4@example.test"]);
    expect(wider).toHaveLength(3);
    expect(sent.map((s) => s.rows)).toEqual([1]);
  });

  describe("one request (a scope)", () => {
    const users = (d: TestDb) =>
      d.execute(sql`select "id", "email", "name" from "user" order by "email"`);
    const reads = (d: TestDb) => [
      users(d),
      d.execute(sql`select count(*)::int as n from "user"`),
      d.execute(sql`select "email" from "user" where "name" = 'new'`),
      d.execute(sql`select "name" from "user" order by "name" limit 3`),
      d.execute(sql`select "email" from "user" order by "email" desc limit 2`),
    ];
    const scoped = () => requestScope(db as unknown as Db) as unknown as TestDb;

    it("nothing written since the last one: the position alone, no read at all", async () => {
      await Promise.all(reads(scoped()));
      const first = await Promise.all(reads(scoped()));
      sent.length = 0;
      const again = await Promise.all(reads(scoped()));
      expect(again.map((r) => r.rows)).toEqual(first.map((r) => r.rows));
      expect(sent.map((s) => s.text)).toEqual([POSITION]);
    });

    it("a write by anyone: one statement says which answers changed, and only their rows come", async () => {
      await Promise.all(reads(scoped()));
      // by another client: the layer does not see it go
      await db.transaction((tx) =>
        tx.execute(
          sql`update "user" set "name" = 'moved' where "email" = 'odd3@example.test'`,
        ),
      );
      sent.length = 0;
      const mine = scoped();
      const after = await Promise.all(reads(mine));
      const direct = await Promise.all(reads(plain));
      expect(after.map((r) => r.rows)).toEqual(direct.map((r) => r.rows));
      expect(sent[0]!.text).toBe(POSITION);
      expect(sent[1]!.text).toContain("union all");
      // the position, the sweep, then a delta for each answer the write changed: one row each
      expect(sent.slice(2).every((s) => s.text.includes("__mark"))).toBe(true);
      expect(sent.every((s) => s.rows === 1)).toBe(true);
      expect(sent.length).toBeLessThan(2 + reads(plain).length);
    });

    it("a pattern's «$» inside a text keeps the answer in the one check", async () => {
      const ended = (d: TestDb) =>
        d.execute(
          sql`select "email" from "user" where "email" ~ '^odd[0-9]@example.test$' and "email" <> ${"$1"} order by "email"`,
        );
      const all = (d: TestDb) => [...reads(d), ended(d)];
      await Promise.all(all(scoped()));
      // a write no answer reads
      await db.transaction((tx) =>
        tx.execute(
          sql`update "user" set "updated_at" = now() where "email" = 'odd1@example.test'`,
        ),
      );
      sent.length = 0;
      const after = await Promise.all(all(scoped()));
      expect(after.at(-1)!.rows).toEqual((await ended(plain)).rows);
      expect(sent.map((s) => s.text.includes("union all"))).toEqual([false, true]);
    });

    it("a dollar-quoted text, a quote inside it, is still asked alone", async () => {
      const quoted = (d: TestDb) =>
        d.execute(
          sql`select "email" from "user" where "name" <> $$it's $1$$ and "name" <> 'x' order by "email"`,
        );
      const all = (d: TestDb) => [...reads(d), quoted(d)];
      await Promise.all(all(scoped()));
      await db.transaction((tx) =>
        tx.execute(
          sql`update "user" set "updated_at" = now() where "email" = 'odd1@example.test'`,
        ),
      );
      sent.length = 0;
      const after = await Promise.all(all(scoped()));
      expect(after.at(-1)!.rows).toEqual((await quoted(plain)).rows);
      expect(sent[1]!.text).not.toContain("$$");
      expect(sent).toHaveLength(3);
    });

    it("its own write and its own transaction are seen by its next read", async () => {
      const mine = scoped();
      await users(mine);
      await mine.execute(
        sql`update "user" set "name" = 'own' where "email" = 'odd1@example.test'`,
      );
      expect((await users(mine)).rows).toEqual((await users(plain)).rows);
      await mine.transaction((tx) =>
        tx.execute(
          sql`update "user" set "name" = 'in tx' where "email" = 'odd2@example.test'`,
        ),
      );
      const after = await users(mine);
      expect(after.rows).toEqual((await users(plain)).rows);
      expect(after.rows.map((r) => r.name)).toContain("in tx");
    });

    it("an answer that moves with the clock is asked every time", async () => {
      const q = sql`select now()::text as t, "email" from "user" order by "email" limit 1`;
      await scoped().execute(q);
      sent.length = 0;
      await scoped().execute(q);
      expect(sent.some((s) => s.text.includes("now()"))).toBe(true);
    });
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
