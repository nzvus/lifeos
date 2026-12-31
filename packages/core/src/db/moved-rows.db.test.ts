/**
 * W-183 (2): a row written again comes back in another place of a read with no ORDER BY (Postgres
 * keeps its new copy elsewhere). The rows held stay held, their order said: one statement less, and
 * no row again. Made-up rows; the plain read of the same database is what is right.
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Wire } from "./conditional";
import { createTestDb, type TestDb } from "./test-db";

let db: TestDb;
let close: () => Promise<void>;
const sent: { text: string; rows: number }[] = [];
beforeAll(async () => {
  const wire = (text: string, a: Wire) => void sent.push({ text, rows: a.rows.length });
  const t = await createTestDb({ reads: { wire } });
  db = t.db;
  close = t.close;
  await db.execute(sql`create table moved (id int, name text)`);
});
afterAll(() => close());

const all = sql`select "id", "name" from moved`;
/** The database's own answer: a transaction's client never passes through the layer. */
const plain = () => db.transaction((tx) => tx.execute(all));
const write = (q: ReturnType<typeof sql>) => db.transaction((tx) => tx.execute(q));
const fill = (n: number) =>
  write(
    sql`insert into moved select i, 'name ' || i from generate_series(1, ${n}::int) i`,
  );

it("a rename costs its md5 and the one row, not the answer read whole", async () => {
  await fill(40);
  await db.execute(all);
  await write(sql`update moved set name = 'renamed' where id = 7`);
  sent.length = 0;
  expect((await db.execute(all)).rows).toEqual((await plain()).rows);
  expect(sent.map((s) => s.rows)).toEqual([1, 1]);
  // written again with nothing changed: only its place is new, no row comes
  await write(sql`update moved set name = name where id in (3, 12, 13)`);
  sent.length = 0;
  const { rows } = await db.execute(all);
  expect(rows).toEqual((await plain()).rows);
  expect(rows.slice(-3).map((r) => r["id"])).toEqual([3, 12, 13]);
  expect(sent.map((s) => s.rows)).toEqual([1, 1]);
  expect(sent[1]!.text).toContain("__mark");
});

it("random writes, rows of the same text among them: the plain answer, never read whole", async () => {
  let seed = 20261231;
  const rnd = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * n);
  };
  await write(sql`delete from moved`);
  await fill(12);
  await db.execute(all);
  sent.length = 0;
  let moved = 0;
  let was = (await plain()).rows.map((r) => r["id"]);
  for (let step = 0; step < 300; step += 1) {
    const id = 1 + rnd(12);
    const kind = rnd(5);
    if (kind === 0)
      await write(sql`insert into moved values (${id}, 'name ' || ${id}::int)`);
    else if (kind === 1 && was.length > 4)
      await write(
        sql`delete from moved where ctid = (select ctid from moved where id = ${id} limit 1)`,
      );
    else if (kind === 2) await write(sql`update moved set name = name where id = ${id}`);
    else await write(sql`update moved set name = ${"n" + rnd(4)} where id = ${id}`);
    const right = (await plain()).rows;
    expect((await db.execute(all)).rows).toEqual(right);
    const now = right.map((r) => r["id"]);
    if (now.length === was.length && now.join() !== was.join()) moved += 1;
    was = now;
  }
  expect(moved).toBeGreaterThan(50);
  expect(sent.length).toBeGreaterThan(300);
  // read whole: the statement of a first read, with every row
  expect(sent.filter((s) => /then \(select md5/.test(s.text))).toEqual([]);
});
