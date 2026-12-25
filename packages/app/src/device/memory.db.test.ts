/**
 * What the worker remembers is what its database says now (W-237 A1; floors.md 5): two databases
 * with the same writes, one remembering and one plain, compared after each; and the cases the
 * argument in `memory.ts` rests on, one each.
 */
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterEach, describe, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import { kept, keepFor } from "@lifeos/core/db/kept";
import type { Owner } from "@lifeos/core/identity/owner";
import { seeded } from "@lifeos/core/verbs/property";
import { Memory, type Packed } from "./memory";
import { migrateDevice } from "./migrate";

const closes: (() => Promise<void>)[] = [];
// after each case, not at the end: every PGlite open holds its own memory
afterEach(async () => {
  for (const c of closes.splice(0)) await c();
});

const TABLES = `
  create table folder (id int primary key, name text);
  create table sheet (id int primary key, folder_id int references folder on delete cascade, note text);
  create table mark (id int primary key, sheet_id int references sheet on delete cascade);
  create table tag (id int primary key, folder_id int references folder on delete set null);
  create table lone (id int primary key, n int)`;
const rowsOf = async (db: Db, text: string) =>
  ((await db.execute(sql.raw(text))) as unknown as { rows: Record<string, unknown>[] })
    .rows;

async function small(remember = true, more = "") {
  const client = new PGlite();
  closes.push(() => client.close());
  await client.exec(TABLES + ";" + more);
  const memory = remember ? new Memory(client) : null;
  const db = drizzle(client) as unknown as Db;
  if (memory) {
    keepFor(db, memory.tools());
    await memory.look();
  }
  return { client, memory: memory!, db };
}
const READS = ["folder", "sheet", "mark", "tag", "lone"].map(
  (t) => `select * from ${t} order by id`,
);
READS.push(
  "select f.name, count(s.id)::int as n from folder f left join sheet s on s.folder_id = f.id group by f.name order by 1",
);
const o = { id: "a" } as Owner;

describe("Memory: a select's rows", () => {
  it("are given again while no table it reads is written, by query, exec or transaction", async () => {
    const { db, memory, client } = await small();
    const read = () => rowsOf(db, READS[0]!);
    await read();
    await db.execute(sql`insert into lone values (1, 1)`);
    await read();
    expect(memory.counts).toMatchObject({ asked: 1, given: 1 });
    await db.execute(sql`insert into folder values (1, 'a')`);
    expect(await read()).toEqual([{ id: 1, name: "a" }]);
    await client.exec(`update folder set name = 'b'`);
    expect(await read()).toEqual([{ id: 1, name: "b" }]);
    await db.transaction(async (tx) => {
      await tx.execute(sql`update folder set name = 'c'`);
    });
    expect(await read()).toEqual([{ id: 1, name: "c" }]);
    await db
      .transaction(async (tx) => {
        await tx.execute(sql`update folder set name = 'never'`);
        throw new Error("undone");
      })
      .catch(() => {});
    expect(await read()).toEqual([{ id: 1, name: "c" }]);
  });

  it("asked while a transaction is open, they are the ones after it", async () => {
    const { db } = await small();
    const read = () => rowsOf(db, READS[0]!);
    await read();
    let during: Promise<unknown> | null = null;
    await db.transaction(async (tx) => {
      await tx.execute(sql`insert into folder values (1, 'a')`);
      during = read();
      await tx.execute(sql`insert into folder values (2, 'b')`);
    });
    expect(await during!).toHaveLength(2);
    expect(await read()).toHaveLength(2);
  });

  it("a delete reaches the tables under it, two keys down, emptied or cleared", async () => {
    const { db } = await small();
    for (const q of [
      "insert into folder values (1, 'a')",
      "insert into sheet values (1, 1, 'x')",
      "insert into mark values (1, 1)",
      "insert into tag values (1, 1)",
    ])
      await rowsOf(db, q);
    for (const r of READS) await rowsOf(db, r);
    await rowsOf(db, "delete from folder");
    expect(await rowsOf(db, READS[1]!)).toEqual([]);
    expect(await rowsOf(db, READS[2]!)).toEqual([]);
    expect(await rowsOf(db, READS[3]!)).toEqual([{ id: 1, folder_id: null }]);
  });

  it("a clock, a chance, an unknown function or a lock: asked every time", async () => {
    const { db, memory } = await small();
    for (const q of [
      "select *, clock_timestamp()::text as t from lone",
      "select *, current_date from lone",
      "select random() from lone",
      "select pg_backend_pid() from lone",
      "select * from lone where 'now'::date is not null",
      "select * from lone for update",
      "select 1",
    ]) {
      await rowsOf(db, q);
      await rowsOf(db, q);
    }
    expect(memory.counts).toEqual({ given: 0, asked: 0, passed: 14 });
  });

  it("a table made later, a trigger or a view: nothing is remembered", async () => {
    const { db, memory } = await small();
    await rowsOf(db, READS[4]!);
    await rowsOf(db, "create table late (id int)");
    await rowsOf(db, READS[4]!);
    expect(memory.counts.passed).toBe(1);
    await memory.look();
    await rowsOf(db, "select * from late");
    expect(memory.counts.asked).toBe(2);
    const viewed = await small(true, "create view v as select * from lone");
    await rowsOf(viewed.db, READS[4]!);
    await rowsOf(viewed.db, READS[4]!);
    expect(viewed.memory.counts).toEqual({ given: 0, asked: 0, passed: 2 });
  });

  it("a caller that changes what it was given throws, never the next answer", async () => {
    const { db } = await small();
    await rowsOf(db, "insert into lone values (1, 1)");
    const got = await rowsOf(db, READS[4]!);
    expect(() => (got[0]!.n = 2)).toThrow();
    expect(() => got.push({})).toThrow();
  });
});

describe("Memory: the pieces of `kept`", () => {
  it("one is computed again after a write to what it, or a piece in it, read", async () => {
    const { db } = await small();
    const runs = { outer: 0, inner: 0 };
    const inner = () =>
      kept(db, o, "inner", {}, async () => {
        runs.inner += 1;
        return (await rowsOf(db, READS[4]!)).length;
      });
    const outer = () =>
      kept(db, o, "outer", {}, async () => {
        runs.outer += 1;
        return (await inner()) + (await rowsOf(db, READS[0]!)).length;
      });
    expect([await inner(), await outer(), await outer()]).toEqual([0, 0, 0]);
    // the inner one was given from memory to the outer: its reads count for the outer
    expect(runs).toEqual({ outer: 1, inner: 1 });
    await rowsOf(db, "insert into tag values (9, null)");
    await outer();
    expect(runs).toEqual({ outer: 1, inner: 1 });
    await rowsOf(db, "insert into lone values (1, 1)");
    expect(await outer()).toBe(1);
    expect(runs).toEqual({ outer: 2, inner: 2 });
    await rowsOf(db, "insert into folder values (1, 'a')");
    expect(await outer()).toBe(2);
    expect(runs).toEqual({ outer: 3, inner: 2 });
  });

  it("two at once: a read counts for both; one that writes is never kept", async () => {
    const { db } = await small();
    let slow = 0;
    const piece = (name: string, read: string) =>
      kept(db, o, name, {}, async () => {
        slow += 1;
        return (await rowsOf(db, read)).length;
      });
    await Promise.all([piece("a", READS[0]!), piece("b", READS[4]!)]);
    await rowsOf(db, "insert into lone values (1, 1)");
    expect(await Promise.all([piece("a", READS[0]!), piece("b", READS[4]!)])).toEqual([
      0, 1,
    ]);
    expect(slow).toBeGreaterThan(2);
    let n = 0;
    const writes = () =>
      kept(db, o, "writes", {}, async () => {
        await rowsOf(db, "update lone set n = 5");
        return (n += 1);
      });
    expect([await writes(), await writes()]).toEqual([1, 2]);
  });
});

describe("Memory: answers that outlive the worker", () => {
  const keysOf = async (memory: Memory, db: Db, reads: string[]) => {
    const keys = new Set<string>();
    await memory.usedBy(keys, async () => {
      for (const q of reads) await rowsOf(db, q);
    });
    return keys;
  };
  /** A worker started on what was packed, its database never to be asked. */
  const next = (packed: Packed | null) => {
    const never = () => Promise.reject(new Error("asked the database"));
    const client = { query: never, exec: never, transaction: never };
    const memory = new Memory(client);
    memory.unpack(JSON.parse(JSON.stringify(packed)) as Packed);
    class Client {}
    return { db: drizzle(Object.assign(new Client(), client) as never) as unknown as Db };
  };

  it("are given with no database; one JSON would change is left to it", async () => {
    const { db, memory } = await small();
    await rowsOf(db, "insert into lone values (1, 5)");
    const dated = "select id, make_date(2026, 1, 2) as d from lone";
    const keys = await keysOf(memory, db, [READS[4]!, READS[0]!, dated]);
    const packed = memory.pack(keys)!;
    const later = next(packed);
    expect(await rowsOf(later.db, READS[4]!)).toEqual([{ id: 1, n: 5 }]);
    expect(await rowsOf(later.db, READS[0]!)).toEqual([]);
    await expect(rowsOf(later.db, READS[1]!)).rejects.toThrow();
    await expect(rowsOf(later.db, dated)).rejects.toThrow();
  });

  it("before a write that may change one is sent, `before` is told; for another table, not", async () => {
    const { db, memory, client } = await small();
    const said: string[] = [];
    memory.before = () => void said.push("before");
    memory.pack(await keysOf(memory, db, [READS[1]!]));
    await rowsOf(db, "insert into lone values (1, 1)");
    await rowsOf(db, "select * from lone");
    expect(said).toEqual([]);
    await rowsOf(db, "insert into folder values (1, 'a')");
    expect(said).toEqual([]);
    // a sheet goes with its folder
    await rowsOf(db, "delete from folder");
    expect(said).toHaveLength(1);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select * from sheet`);
      expect(said).toHaveLength(1);
      await tx.execute(sql`insert into sheet values (1, null, 'x')`);
      expect(said).toHaveLength(2);
    });
    await client.exec("create table more (id int)");
    expect(said).toHaveLength(3);
  });

  it("a write since, or under way: nothing to pack", async () => {
    const { db, memory } = await small();
    const keys = await keysOf(memory, db, [READS[4]!]);
    expect(memory.pack(keys)).not.toBeNull();
    await db.transaction(async (tx) => {
      expect(memory.pack(keys)).toBeNull();
      await tx.execute(sql`insert into lone values (1, 1)`);
      expect(memory.pack(keys)).toBeNull();
    });
    expect(memory.pack(keys)).toBeNull();
    await rowsOf(db, READS[4]!);
    expect(memory.pack(keys)).not.toBeNull();
  });

  it("doubted, each is asked again; a write of nobody here is found", async () => {
    const { db, memory, client } = await small();
    await rowsOf(db, READS[4]!);
    memory.doubt();
    await rowsOf(db, READS[4]!);
    expect([memory.counts.asked, memory.wasWrong()]).toEqual([2, false]);
    // as an older build's worker: past the memory
    await PGlite.prototype.query.call(client, "insert into lone values (1, 1)");
    memory.doubt();
    expect(await rowsOf(db, READS[4]!)).toHaveLength(1);
    expect(memory.wasWrong()).toBe(true);
  });
});

describe("Memory against a plain database", () => {
  it("the same answers after each of 200 random writes, some at once with the reads", async () => {
    const a = await small();
    const b = await small(false);
    const r = seeded(237);
    const id = () => r.int(1, 12);
    const write = () =>
      r.pick([
        () =>
          `insert into folder values (${id()}, 'f${id()}') on conflict (id) do update set name = excluded.name`,
        () =>
          `insert into sheet select ${id()}, id, 'n' from folder order by id limit 1 on conflict do nothing`,
        () =>
          `insert into mark select ${id()}, id from sheet order by id limit 1 on conflict do nothing`,
        () =>
          `insert into tag select ${id()}, id from folder order by id desc limit 1 on conflict do nothing`,
        () =>
          `with w as (delete from folder where id = ${id()} returning id) select id from w`,
        () => `delete from sheet where id = ${id()}`,
        () => `update lone set n = n + 1`,
        () => `insert into lone values (${id()}, 0) on conflict do nothing`,
        () => `insert into folder values (${id()}, 'x'), (null, 'refused')`,
      ])();
    const pieces = (db: Db, k: number) =>
      kept(db, o, "both", { k }, async () => [
        await rowsOf(db, READS[k]!),
        await rowsOf(db, READS[(k + 1) % READS.length]!),
      ]);
    for (let i = 0; i < 200; i += 1) {
      const list = Array.from({ length: r.int(1, 3) }, write);
      const [undone, inTx] = [r.next() < 0.3, r.next() < 0.5];
      const k = r.int(0, READS.length - 1);
      const run = async (db: Db, reads: boolean) => {
        const at = reads ? [rowsOf(db, READS[k]!), pieces(db, k)] : [];
        const writes = inTx
          ? db
              .transaction(async (tx) => {
                for (const q of list) await tx.execute(sql.raw(q));
                if (undone) throw new Error("undone");
              })
              .catch(() => {})
          : Promise.all(list.map((q) => db.execute(sql.raw(q)).catch(() => {})));
        await Promise.all([...at, writes]);
      };
      await run(a.db, true);
      await run(b.db, false);
      for (const [j, q] of READS.entries()) {
        expect(await rowsOf(a.db, q), `${i}: ${list.join("; ")}`).toEqual(
          await rowsOf(b.db, q),
        );
        expect(await pieces(a.db, j)).toEqual(await pieces(b.db, j));
      }
    }
    expect(a.memory.counts.given).toBeGreaterThan(200);
    expect(a.memory.counts.asked).toBeGreaterThan(200);
  }, 60_000);

  it("the repo's own tables have no trigger or view that would end the remembering", async () => {
    const client = new PGlite();
    closes.push(() => client.close());
    const memory = new Memory(client);
    const db = drizzle(client) as unknown as Db;
    await migrateDevice(db);
    await memory.look();
    await rowsOf(db, `select "id" from "entries"`);
    await rowsOf(db, `select "id" from "entries"`);
    expect(memory.counts).toMatchObject({ given: 1, asked: 1 });
  });
});
