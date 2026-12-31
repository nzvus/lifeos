// The writes that wait (W-280 (5), `writer.ts` `addLater`): one statement holds them all, and the
// verb's line when none of them names another row (else the owner's lock would be taken before that
// row's, and two commands could each wait for the other); what it leaves, answers and undoes is what the same writes sent one by one do.
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run, within } from "./door";
import { ownerTables } from "./property";
import { revert, type Writer } from "./writer";

const { catalogItems, catalogValues, changes, entries, entryValues } = schema;
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let n = 0;
const sent: string[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: (q: string) => void sent.push(q) };
  db = drizzle(t.client, { schema, logger }) as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  n += 1;
  const user = async (name: string) =>
    ownerFromVerifiedSession(
      await createTestUser(db as never, `${name}${n}@example.test`),
    );
  [a, b] = [await user("a"), await user("b")];
});

const verb = <R>(name: string, write: (w: Writer) => Promise<R>) =>
  defineVerb({ name, input: z.object({}), write });
const lines = (o: Owner) =>
  db.select().from(changes).where(eq(changes.userId, o.id)).orderBy(changes.seq);
const item = async (o: Owner, name: string, values: Record<string, string> = {}) => {
  const [x] = await db
    .insert(catalogItems)
    .values({ userId: o.id, catalog: "food", name })
    .returning();
  const own = { userId: o.id, itemId: x!.id };
  for (const [field, text] of Object.entries(values))
    await db.insert(catalogValues).values({ ...own, field, text });
  return x!.id;
};
const day = { kind: "meal", day: "2026-11-11", status: "done" } as const;

/** The same writes, waiting or sent one by one: every kind of them, a parent with its rows. */
const mixed = (later: boolean, food: string, ids: string[]) =>
  verb("mixed", async (w) => {
    const add: Writer["add"] = async (t, rows) =>
      later ? (await w.addLater(t, rows), []) : w.add(t, rows);
    const named = and(eq(catalogValues.itemId, food), eq(catalogValues.field, "unit"))!;
    if (later) await w.dropLater(catalogValues, named);
    else await w.drop(catalogValues, named);
    // the key just freed, beside another
    await add(catalogValues, [
      { itemId: food, field: "unit", text: "ml" },
      { itemId: food, field: "kcal", num: "12.5" },
    ]);
    await add(entries, [{ id: ids[0]!, ...day, startAt: new Date(1762840800123) }]);
    await add(entryValues, [{ entryId: ids[0]!, field: "servings", num: "2" }]);
    await add(entries, [{ id: ids[1]!, ...day, parentId: ids[0]! }]);
    const its = eq(catalogItems.id, food);
    if (later) await w.changeLater(catalogItems, its, { name: "Farro" });
    else await w.change(catalogItems, its, { name: "Farro" });
    // touches nothing: no change of it
    if (later)
      await w.dropLater(schema.catalogParts, eq(schema.catalogParts.itemId, food));
    else await w.drop(schema.catalogParts, eq(schema.catalogParts.itemId, food));
    if (later)
      await w.changeLater(schema.kinds, eq(schema.kinds.key, "none"), { name: "x" });
    else await w.change(schema.kinds, eq(schema.kinds.key, "none"), { name: "x" });
  });

const bare = (x: unknown) =>
  JSON.parse(
    JSON.stringify(x, (k, v) => (k === "createdAt" || k === "updatedAt" ? 0 : v)),
  );

it("one statement, the same rows, changes, line and undo as one by one", async () => {
  const id = (i: number) =>
    `00000000-0000-4000-8000-${String(n * 100 + i).padStart(12, "0")}`;
  /** The writes run and undone, by the owner's side: `later` or one by one. */
  const side = async (later: boolean) => {
    const o = later ? a : b;
    const food = await item(o, "Orzo", { unit: "g" });
    const ids = later ? [id(1), id(2)] : [id(3), id(4)];
    const was = await ownerTables(db, o);
    sent.length = 0;
    const got = await run(db, o, mixed(later, food, ids), {});
    if (!got.ok) throw new Error(got.detail);
    const count = sent.length;
    // the names of each side's own rows are the only difference
    const same = (x: unknown) =>
      JSON.parse(
        [food, ...ids, o.id].reduce(
          (s, name, i) => s.replaceAll(name, `<${i}>`),
          JSON.stringify(bare(x)),
        ),
      );
    const left = await ownerTables(db, o);
    const [line, more] = await lines(o);
    expect(more).toBeUndefined();
    expect(line!.rows).toEqual(JSON.parse(JSON.stringify(got.changes)));
    const said = {
      count,
      changes: same(got.changes),
      left: same(Object.entries(left).map(([k, v]) => [k, v.map((x) => JSON.parse(x))])),
    };
    // as `add` reads them: the undo compares a row by its JSON, dates and numbers too
    expect(got.changes.flatMap((c) => c.after).filter((x) => x["startAt"])).toEqual([
      expect.objectContaining({ startAt: new Date(1762840800123) }),
    ]);
    expect(await revert(db, o, got.changes)).toEqual({ ok: true });
    expect(bare(await ownerTables(db, o))).toEqual(bare(was));
    return said;
  };
  const [plain, waited] = [await side(false), await side(true)];
  expect([plain.count, waited.count]).toEqual([9, 2]);
  expect(waited.changes).toEqual(plain.changes);
  expect(waited.left).toEqual(plain.left);
});

it("a row twice, a write sent now, a read: what waits goes first, in its order", async () => {
  const food = await item(a, "Orzo");
  const its = eq(catalogItems.id, food);
  sent.length = 0;
  const got = await run(
    db,
    a,
    verb("twice", async (w) => {
      await w.changeLater(catalogItems, its, { name: "Uno" });
      expect(() => w.db).toThrow("send it first");
      await w.changeLater(catalogItems, its, { name: "Due" });
      const [now] = await w.change(catalogItems, its, { name: "Tre" });
      await w.changeLater(catalogItems, its, { name: "Quattro" });
      return now!.name;
    }),
    {},
  );
  expect(got).toMatchObject({ value: "Tre" });
  expect(sent).toHaveLength(4);
  const [line] = await lines(a);
  expect(line!.rows.map((c) => [c.before[0]!["name"], c.after[0]!["name"]])).toEqual([
    ["Orzo", "Uno"],
    ["Uno", "Due"],
    ["Due", "Tre"],
    ["Tre", "Quattro"],
  ]);
});

it("the line goes with writes that name no other row, a statement after those that do", async () => {
  const [food, more] = [await item(a, "Orzo", { unit: "g" }), await item(a, "Avena")];
  const its = eq(catalogItems.id, food);
  const count = async (write: (w: Writer) => Promise<void>) => {
    sent.length = 0;
    const got = await run(db, a, verb("some", write), {});
    expect(got).toMatchObject({ ok: true, changes: [{}] });
    return sent.length;
  };
  expect([
    await count((w) => w.changeLater(catalogItems, its, { name: "Farro" })),
    await count((w) => w.dropLater(catalogValues, eq(catalogValues.itemId, food))),
    await count((w) => w.changeLater(catalogItems, its, { basedOnId: more })),
    await count((w) => w.addLater(catalogItems, [{ catalog: "food", name: "Miglio" }])),
    await count((w) => w.dropLater(catalogItems, its)),
  ]).toEqual([1, 1, 2, 2, 2]);
  expect(await lines(a)).toHaveLength(5);
});

it("a sub-verb's writes are there once it answers", async () => {
  const sub = verb("sub", async (w) => {
    await w.addLater(catalogItems, [{ catalog: "food", name: "Miglio" }]);
  });
  const got = await run(
    db,
    a,
    verb("outer", async (w) => {
      await within(w, sub, {});
      const mine = eq(catalogItems.userId, w.owner.id);
      return (await w.db.select().from(catalogItems).where(mine)).length;
    }),
    {},
  );
  expect(got).toMatchObject({ value: 1 });
});

it("another's rows are not touched; nothing written, no line; a failure leaves nothing", async () => {
  const food = await item(b, "Orzo", { unit: "g" });
  const before = await ownerTables(db, b);
  const none = await run(
    db,
    a,
    verb("theirs", async (w) => {
      await w.changeLater(catalogItems, eq(catalogItems.id, food), { name: "Mio" });
      await w.dropLater(catalogValues, eq(catalogValues.itemId, food));
    }),
    {},
  );
  expect(none).toMatchObject({ ok: true, changes: [] });
  expect(await lines(a)).toEqual([]);
  const error = await run(
    db,
    a,
    verb("fails", async (w) => {
      await w.addLater(catalogItems, [{ catalog: "food", name: "Miglio" }]);
      // a row under another's: the composite key refuses it
      await w.addLater(catalogValues, [{ itemId: food, field: "kcal", num: "1" }]);
    }),
    {},
  ).catch((e: unknown) => e);
  expect(pgError(error)?.code).toBe("23503");
  expect(await lines(a)).toEqual([]);
  expect((await ownerTables(db, a))["catalog_items"]).toEqual([]);
  expect(await ownerTables(db, b)).toEqual(before);
});

it("a verb that writes once has no write to wait for", async () => {
  const once = defineVerb({
    name: "onceLater",
    input: z.object({}),
    once: true,
    write: (w) => w.addLater(catalogItems, [{ catalog: "food", name: "Miglio" }]),
  });
  await expect(run(db, a, once, {})).rejects.toThrow("writes once");
});
