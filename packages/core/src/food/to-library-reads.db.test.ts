// PRD-31, W-185: «Nell'Elenco» reads the family of pasti once before its write and once after it,
// whether its dish is made one way or more; made one way, nothing more is read for its name.
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { createEntry } from "../entries/write";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createFood } from "./edit";
import { toLibrary } from "./to-library";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
const sent: string[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: (text: string) => void sent.push(text) };
  db = drizzle(t.client, { schema, logger }) as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());

const T = new Date("2026-12-15T11:00:00Z");
const NOW = new Date("2026-12-15T18:00:00Z");
const families = () =>
  sent.filter(
    (q) => q.includes('left join "catalog_values"') && q.includes('"parent_id"'),
  ).length;

it("the family is read once before the write and once after it, one ricetta or two", async () => {
  const food = async (name: string) =>
    ((await createFood(db, a, name, "g", { kcal: "100" })) as { id: string }).id;
  const [rice, egg, oil] = [await food("Riso"), await food("Uova"), await food("Olio")];
  const line = (itemId: string, name: string) => ({
    ...{ itemId, name, productId: null, quantity: "80", unit: "g" },
    per100: { kcal: "100" },
  });
  const save = async (lines: ReturnType<typeof line>[], itemId?: string) => {
    const meal = { kind: "meal", day: "2026-12-15", status: "done" as const };
    const rest = { startAt: T, endAt: null, note: "", values: [], lines };
    const id = await createEntry(
      db,
      a,
      { ...meal, ...rest, ...(itemId ? { itemId } : {}) },
      NOW,
    );
    sent.length = 0;
    const done = await toLibrary(db, a, id, undefined, "auto");
    return { done, families: families(), statements: sent.length };
  };
  const one = await save([line(rice, "Riso"), line(egg, "Uova")]);
  expect(one.done).toMatchObject({ ok: true, did: "made" });
  expect(one.families).toBe(2);
  // the last read before the list of changes is the family's: its lines, nothing for a name
  const list = sent.findIndex((q) => q.startsWith('insert into "changes"'));
  expect(sent[list - 1]).toContain('from "catalog_parts"');

  const dish = (one.done as { itemId: string }).itemId;
  const two = await save([line(rice, "Riso"), line(oil, "Olio")], dish);
  expect(two.done).toMatchObject({ ok: true, dish: expect.any(String) });
  expect((two.done as { way?: string }).way).toBeTruthy();
  expect(two.families).toBe(2);
});
