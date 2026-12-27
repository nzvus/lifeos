// Several selects in one statement (together.ts): each part answers as it does alone, types, order
// and an empty part included; a part may read a named table; each reads only its own rows.
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "./db";
import * as s from "./schema";
import { createTestDb, createTestUser } from "./test-db";
import { together } from "./together";

let db: Db;
let close: () => Promise<void>;
let userId: string;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  userId = await createTestUser(t.db, "a@example.test");
  const rows = await db
    .insert(s.catalogItems)
    .values(["Riso", "Avena", "Pane"].map((name) => ({ userId, catalog: "food", name })))
    .returning({ id: s.catalogItems.id });
  await db.insert(s.catalogParts).values({
    userId,
    itemId: rows[0]!.id,
    position: 0,
    partItemId: rows[1]!.id,
    quantity: "1.50",
    unit: "g",
    defaults: { a: [1, "due"], b: null },
  });
  await db.insert(s.entries).values({
    userId,
    kind: "meal",
    day: "2026-11-11",
    status: "done",
    startAt: new Date("2026-11-11T07:15:00.123Z"),
    itemId: rows[0]!.id,
  });
});
afterAll(() => close());

const parts = () => ({
  names: db
    .select({ name: s.catalogItems.name, at: s.catalogItems.createdAt })
    .from(s.catalogItems)
    .where(eq(s.catalogItems.userId, userId))
    .orderBy(desc(s.catalogItems.name)),
  // two columns of one name, an exact number, an object
  holds: db
    .select({
      id: s.catalogItems.id,
      part: s.catalogParts.partItemId,
      quantity: s.catalogParts.quantity,
      position: s.catalogParts.position,
      defaults: s.catalogParts.defaults,
      deletedAt: s.catalogItems.deletedAt,
    })
    .from(s.catalogParts)
    .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogParts.itemId)),
  none: db
    .select({ id: s.entries.id })
    .from(s.entries)
    .where(and(eq(s.entries.userId, userId), eq(s.entries.kind, "session"))),
  entries: db
    .select({ day: s.entries.day, startAt: s.entries.startAt, endAt: s.entries.endAt })
    .from(s.entries),
});

it("each part is what it answers alone", async () => {
  const p = parts();
  const alone = {
    names: await p.names,
    holds: await p.holds,
    none: await p.none,
    entries: await p.entries,
  };
  expect(await together(db, parts())).toEqual(alone);
  expect(alone.names.map((r) => r.name)).toEqual(["Riso", "Pane", "Avena"]);
  expect(alone.holds[0]).toMatchObject({ defaults: { a: [1, "due"], b: null } });
  expect(alone.entries[0]!.startAt).toBeInstanceOf(Date);
});

it("a part reads a named table", async () => {
  const got = await together(
    db,
    {
      its: db
        .select({ name: s.catalogItems.name })
        .from(s.catalogItems)
        .where(sql`${s.catalogItems.id} in (select id from few)`)
        .orderBy(asc(s.catalogItems.name)),
    },
    [sql`few(id) as (select id from ${s.catalogItems} where name < 'Q')`],
  );
  expect(got.its).toEqual([{ name: "Avena" }, { name: "Pane" }]);
});
