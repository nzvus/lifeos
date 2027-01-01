// «Annulla» is one read and one write (W-286 (2)): rows that come back as one JSON value are, column by
// column, those sent a value a cell; a row dropped and written anew is one change; the way by row
// (`revert.db.test.ts` holds the two to each other on random writes) leaves the very same tables.
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import { dryRun } from "../db/dry-run";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run } from "./door";
import { ownerTables } from "./property";
import { revert, type Writer } from "./writer";

const { catalogItems, catalogParts, decisions, entries, entryLines } = schema;
const { entryLineValues, goals, kinds, settings } = schema;
let db: Db;
let close: () => Promise<void>;
let a: Owner;
const sent: string[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: (q: string) => void sent.push(q) };
  db = drizzle(t.client, { schema, logger }) as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.test"));
});
afterAll(() => close());

const DAY = "2026-12-20";
const ODD = 'à «x» "q" \\ \n\t 🍏 null';
const JSONS = { b: [1, 2.5, null, { a: "1" }], a: { "": ODD }, n: null, t: true };
const [food, pasto, entry, line, goal, kind] = Array.from({ length: 6 }, () =>
  crypto.randomUUID(),
) as [string, string, string, string, string, string];

/** A row of every kind of column a table of his holds, each with what a text may get wrong. */
async function fill() {
  const own = { userId: a.id };
  const at = new Date("2026-12-20T10:11:12.345Z");
  await db
    .insert(settings)
    .values({ ...own, heightCm: "180.5", birthYear: 1980, prefs: JSONS as never });
  await db.insert(catalogItems).values([
    { ...own, id: food, catalog: "food", name: ODD, archivedAt: at },
    { ...own, id: pasto, catalog: "recipe", name: "null" },
  ]);
  const part = { ...own, itemId: pasto, partItemId: food, position: 0 };
  await db
    .insert(catalogParts)
    .values({ ...part, quantity: "0.125", unit: "g", defaults: JSONS });
  const e = { ...own, kind: "meal", day: DAY, status: "done" as const };
  await db.insert(entries).values({ ...e, id: entry, startAt: at, note: ODD });
  const l = { ...own, entryId: entry, position: 0, name: "", quantity: "12.5" };
  await db.insert(entryLines).values({ ...l, id: line, unit: "g", itemId: food });
  const says = (field: string, num: string) => ({ ...own, lineId: line, field, num });
  await db.insert(entryLineValues).values([says("kcal", "100.1234"), says("fat", "0")]);
  const day = { kind: "day_targets" as const, day: DAY };
  await db.insert(decisions).values([
    { ...own, ...day, key: ODD, payload: JSONS },
    { ...own, ...day, key: "text", payload: "12" },
  ]);
  const to = { target: "range" as const, low: "1", high: "2.5", sinceDay: DAY };
  await db.insert(goals).values({ ...own, id: goal, metric: JSONS, ...to });
  const named = { key: "k", name: "K", domain: "food", shape: "instant" as const };
  await db.insert(kinds).values({ ...own, id: kind, ...named, definition: [JSONS] });
}

const verb = (write: (w: Writer) => Promise<unknown>) =>
  defineVerb({ name: "some", input: z.object({}), write });
const its = eq(entryLineValues.lineId, line);
const anew = async (w: Writer, values: Record<string, string>) => {
  await w.drop(entryLineValues, its);
  const rows = Object.entries(values).map(([field, num]) => ({
    ...{ lineId: line, field, num },
  }));
  await w.add(entryLineValues, rows);
};
const WRITES: Record<string, (w: Writer) => Promise<unknown>> = {
  "every row changed": async (w) => {
    await w.change(settings, sql`true`, { prefs: {}, heightCm: null, birthYear: 1990 });
    await w.change(catalogItems, sql`true`, { archivedAt: null });
    await w.change(catalogParts, sql`true`, { defaults: {}, quantity: "2" });
    await w.change(entries, sql`true`, { startAt: null, note: "", day: "2026-12-21" });
    await w.change(entryLines, sql`true`, { quantity: "1", itemId: null });
    await w.change(decisions, sql`true`, { payload: {} });
    await w.change(goals, sql`true`, { metric: 1, low: "0" });
    await w.change(kinds, sql`true`, { definition: {} });
  },
  "every row gone": async (w) => {
    for (const t of [entryLineValues, entryLines, entries, catalogParts, catalogItems])
      await w.drop(t, sql`true`);
    for (const t of [decisions, goals, kinds]) await w.drop(t, sql`true`);
  },
  "a line's values written anew, one of them as it was": (w) =>
    anew(w, { kcal: "100.1234", protein: "5" }),
  "its values gone, others written": (w) => anew(w, { carbs: "1", sugars: "0.5" }),
};

it("its rows are there", fill);
it.each(Object.entries(WRITES))(
  "%s: two statements, the same tables",
  async (_, write) => {
    const was = await ownerTables(db, a);
    const ran = await run(db, a, verb(write), {});
    if (!ran.ok) throw new Error(ran.detail);
    const left = await ownerTables(db, a);
    expect(left).not.toEqual(was);
    const byRow = await dryRun(db, async (tx) => {
      expect(await revert(tx, a, ran.changes, [], "by row")).toEqual({ ok: true });
      return ownerTables(tx, a);
    });
    sent.length = 0;
    const back: typeof ran.changes = [];
    expect(await revert(db, a, ran.changes, back)).toEqual({ ok: true });
    expect(sent).toHaveLength(2);
    const { changes: __, ...now } = await ownerTables(db, a);
    const { changes: _r, ...rows } = byRow;
    const { changes: _w, ...before } = was;
    expect(now).toEqual(rows);
    expect(now).toEqual(before);
    // and its own rows undo it: what the write left is there again
    expect(await revert(db, a, back)).toEqual({ ok: true });
    const { changes: _l, ...again } = await ownerTables(db, a);
    const { changes: _m, ...then } = left;
    expect(again).toEqual(then);
    expect(await revert(db, a, ran.changes)).toEqual({ ok: true });
  },
);
