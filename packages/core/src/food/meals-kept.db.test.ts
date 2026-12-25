// MOD-23, FOOD-42: a saved meal keeps its lines whatever is changed beside them (the faults door-4,
// door-5, door-8, devices-5, devices-6 of `docs/spec/audit-2026-12/data-loss-2026-12-24.md`).
import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { mergeItems } from "../catalog/merge";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import {
  createEstimateRecipe,
  createRecipe,
  ESTIMATE_MARK,
  replaceRecipe,
  setRecipeFood,
  setRecipeParts,
} from "./recipes";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let foods: Record<"oats" | "milk" | "bread" | "brandA" | "brandB" | "pack", string>;
let n = 0;

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  const add = async (catalog: string, name: string, parentId: string | null = null) =>
    (
      await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const oats = await add("food", "Avena");
  const milk = await add("food", "Latte");
  const bread = await add("food", "Pane");
  const brandA = await add("product", "Marca A", oats);
  const brandB = await add("product", "Marca B", oats);
  const pack = await add("format", "500 g", brandA);
  foods = { oats, milk, bread, brandA, brandB, pack };
});
afterAll(() => close());

const part = (partItemId: string, quantity: string, defaults = {}) => ({
  partItemId,
  quantity,
  unit: "g",
  defaults,
});
const meal = async (...parts: ReturnType<typeof part>[]) => {
  const id = await createRecipe(db, a, `Pasto ${++n}`, []);
  await setRecipeParts(db, a, id, parts);
  return id;
};
const lines = async (id: string) =>
  (
    await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, id))
      .orderBy(asc(s.catalogParts.position))
  ).map((p) => [p.partItemId, Number(p.quantity), p.defaults]);

it("«Unisci» of a meal into one that holds it leaves its foods there (door-4)", async () => {
  const { oats, milk, bread } = foods;
  const held = await meal(part(oats, "50"), part(milk, "200"));
  const between = await meal(part(held, "2"));
  const kept = await meal(part(held, "1"), part(between, "1"), part(bread, "30"));
  expect(await mergeItems(db, a, kept, held)).not.toBeNull();
  expect(await lines(kept)).toEqual([
    [oats, 50, {}],
    [milk, 200, {}],
    [between, 1, {}],
    [bread, 30, {}],
  ]);
  // the one between gives its foods too: moved, its line would hold the kept meal in a loop
  expect(await lines(between)).toEqual([
    [oats, 100, {}],
    [milk, 400, {}],
  ]);
  // one that held it from outside follows the kept meal, as before
  const gone = await meal(part(oats, "10"));
  const outside = await meal(part(gone, "3"));
  const other = await meal(part(milk, "10"));
  await mergeItems(db, a, other, gone);
  expect(await lines(outside)).toEqual([[other, 3, {}]]);
});

it("«Unisci» of an estimate into a meal of foods leaves it a meal of foods (door-8)", async () => {
  const kept = await meal(part(foods.oats, "50"));
  const estimate = await createEstimateRecipe(db, a, "Stima", { kcal: "800" });
  await mergeItems(db, a, kept, estimate);
  const marks = await db
    .select()
    .from(s.catalogValues)
    .where(
      and(eq(s.catalogValues.itemId, kept), eq(s.catalogValues.field, ESTIMATE_MARK)),
    );
  expect(marks).toEqual([]);
});

it("the composer keeps a line's pack and preps, and the meals held (door-5)", async () => {
  const { oats, milk, bread, brandA, pack } = foods;
  const held = await meal(part(milk, "200"));
  const own = { preferredProduct: brandA, preferredFormat: pack, preps: ["boiled"] };
  const id = await meal(part(oats, "50", own), part(held, "1"));
  const typed = (itemId: string, quantity: string, productId: string | null = null) => ({
    itemId,
    productId,
    name: "x",
    quantity,
    unit: "g",
    per100: {},
  });
  const write = (name: string, ...l: ReturnType<typeof typed>[]) =>
    replaceRecipe(db, a, id, name, { lines: l, estimate: false });
  // its name alone
  await write("Nome nuovo", typed(oats, "50", brandA), typed(milk, "200"));
  expect(await lines(id)).toEqual([
    [oats, 50, own],
    [held, 1, {}],
  ]);
  // another amount, a food more: the pack and the preps stay on their line
  await write(
    "Nome nuovo",
    typed(oats, "60", brandA),
    typed(milk, "200"),
    typed(bread, "30"),
  );
  expect(await lines(id)).toEqual([
    [oats, 60, own],
    [milk, 200, {}],
    [bread, 30, {}],
  ]);
});

it("an amount typed for a line on another brand since adds no second one (devices-5)", async () => {
  const { oats, brandA, brandB } = foods;
  const id = await meal(part(oats, "100", { preferredProduct: brandB }));
  const typed = (key: string) =>
    setRecipeFood(db, a, id, key, 120, async () => null, true);
  expect(await typed(oats + ":" + brandA)).toBe(false);
  expect(await lines(id)).toEqual([[oats, 100, { preferredProduct: brandB }]]);
  expect(await typed(oats + ":" + brandB)).toBe(true);
  expect(await lines(id)).toEqual([[oats, 120, { preferredProduct: brandB }]]);
  // taken out altogether, its amount typed brings it back
  await setRecipeParts(db, a, id, []);
  expect(await typed(oats)).toBe(true);
  expect(await lines(id)).toEqual([[oats, 120, {}]]);
});

it("a food picked again after its answer was lost is one line, answered the same (W-56)", async () => {
  const { oats, milk, brandA, brandB } = foods;
  for (const [key, usual] of [
    [milk, null],
    // its usual marca put on the line, another one usual by the second ask
    [oats, [brandA, brandB]],
    // a marca named: its usual is itself (`usualBrand`)
    [oats + ":" + brandA, [brandA, brandA]],
  ] as const) {
    const id = await meal();
    const pick = (nth: 0 | 1) =>
      setRecipeFood(db, a, id, key, 80, async () =>
        usual ? { product: usual[nth], format: null } : null,
      );
    expect(await pick(0)).toBe(true);
    const once = await lines(id);
    expect(once).toHaveLength(1);
    expect(await pick(1)).toBe(true);
    expect(await lines(id)).toEqual(once);
    // both at once: the second waits, then finds the first's line
    const at = await meal();
    const both = [0, 1].map(() => setRecipeFood(db, a, at, key, 80));
    expect(await Promise.all(both)).toEqual([true, true]);
    expect(await lines(at)).toHaveLength(1);
  }
});

it("two changes at the same moment are both kept (devices-6)", async () => {
  const { oats, milk, bread } = foods;
  const id = await meal(part(oats, "50"));
  let first = true;
  // the second change lands while the first is being judged
  await setRecipeFood(db, a, id, bread, 30, async () => {
    if (first) await setRecipeFood(db, a, id, milk, 200);
    first = false;
    return null;
  });
  expect((await lines(id)).map(([food, q]) => [food, q])).toEqual([
    [oats, 50],
    [milk, 200],
    [bread, 30],
  ]);
});
