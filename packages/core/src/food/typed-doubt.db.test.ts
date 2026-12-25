// FD-08 (W-56): a typed pasto's and a rough food's kinds over their macro, read after a save — of its
// owner alone, of the numbers its box shows, never of a food whose kinds come from a source.
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createEstimateRecipe } from "./recipes";
import { entryKindDoubts, mealKindDoubts } from "./typed-doubt";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
});
afterAll(() => close());

const OVER = { fibre: "6", fibre_pectin: "9", protein: "20" };
const doubt = (total: number, grams: number) => [
  { why: "kinds", fields: ["fibre", "fibre_pectin"], macro: "fibre", total, grams },
];

it("a typed pasto: the doubt of the field typed, its kind's or its macro's", async () => {
  const id = await createEstimateRecipe(db, a, "Panino", OVER);
  expect(await mealKindDoubts(db, a, id, "fibre_pectin")).toEqual(doubt(9, 6));
  expect(await mealKindDoubts(db, a, id, "fibre")).toEqual(doubt(9, 6));
  expect(await mealKindDoubts(db, a, id, "protein")).toEqual([]);
  expect(await mealKindDoubts(db, a, id, "kcal")).toEqual([]);
  expect(await mealKindDoubts(db, b, id, "fibre")).toEqual([]);
  const right = await createEstimateRecipe(db, a, "Toast", { ...OVER, fibre: "9" });
  expect(await mealKindDoubts(db, a, right, "fibre")).toEqual([]);
  // an ingrediente's box marks itself
  const [f] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "food", name: "Mele" })
    .returning();
  await db.insert(s.catalogValues).values(
    Object.entries(OVER).map(([field, num]) => ({
      userId: a.id,
      itemId: f!.id,
      field,
      num,
    })),
  );
  expect(await mealKindDoubts(db, a, f!.id, "fibre")).toEqual([]);
});

it("a rough food: the totals its box shows, for all its porzioni", async () => {
  const [e] = await db
    .insert(s.entries)
    .values({ userId: a.id, kind: "meal", day: "2026-12-20", status: "done" })
    .returning();
  const at = { userId: a.id, entryId: e!.id };
  await db.insert(s.entryValues).values({ ...at, field: "servings", num: "2" });
  const [l] = await db
    .insert(s.entryLines)
    .values({ ...at, position: 0, name: "Zuppa", quantity: "100", unit: "g" })
    .returning();
  await db.insert(s.entryLineValues).values(
    Object.entries(OVER).map(([field, num]) => ({
      userId: a.id,
      lineId: l!.id,
      field,
      num,
    })),
  );
  expect(await entryKindDoubts(db, a, e!.id, "fibre_pectin")).toEqual(doubt(18, 12));
  expect(await entryKindDoubts(db, a, e!.id, "protein")).toEqual([]);
  expect(await entryKindDoubts(db, b, e!.id, "fibre_pectin")).toEqual([]);
});
