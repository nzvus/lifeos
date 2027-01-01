// PRD-31, W-185: «Nell'Elenco» reads the voce and the family of pasti in one statement, whether its
// dish is made one way or more; then its writes are one, and its line in the list one.
// A pasto put inside another reads who holds whom once, for both ways a loop could close.
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { createEntry } from "../entries/write";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createFood } from "./edit";
import { addParent } from "./kin";
import { createRecipe } from "./recipes";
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
const families = () => sent.filter((q) => q.includes('from "catalog_parts"')).length;

it("the family is read once, with the voce, one ricetta or two", async () => {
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
  expect(one).toMatchObject({ families: 1, statements: 3 });

  const dish = (one.done as { itemId: string }).itemId;
  const two = await save([line(rice, "Riso"), line(oil, "Olio")], dish);
  expect(two.done).toMatchObject({ ok: true, dish: expect.any(String) });
  expect((two.done as { way?: string }).way).toBeTruthy();
  expect(two).toMatchObject({ families: 1, statements: 3 });
  // the same lines again: nothing to write
  const same = await save(
    [line(rice, "Riso"), line(oil, "Olio")],
    (two.done as { itemId: string }).itemId,
  );
  expect(same).toMatchObject({ done: { did: "same" }, families: 1, statements: 1 });
});

it("a pasto put inside another: who holds whom is read once", async () => {
  const [inner, outer] = [
    await createRecipe(db, a, "Sugo", []),
    await createRecipe(db, a, "Pasta al sugo", []),
  ];
  sent.length = 0;
  expect(await addParent(db, a, outer, inner)).toBe(true);
  const holds = sent.filter((q) =>
    q.startsWith('select "item_id", "part_item_id" from "catalog_parts"'),
  );
  expect(holds).toHaveLength(1);
});
