// MOD-23, ADR-0065: a meal holding another meal as a line offers that meal's foods × k.
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readFoodChoices, readRecipeChoices } from "./catalog";

let db: Db;
let close: () => Promise<void>;
let a: Owner;

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "kin@example.test"));
});
afterAll(() => close());

const item = async (catalog: string, name: string) =>
  (
    (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name })
      .returning({ id: s.catalogItems.id })) as [{ id: string }]
  )[0].id;
const part = (itemId: string, position: number, partItemId: string, quantity: string) =>
  db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId, position, partItemId, quantity });

it("a parent line counts as the parent's foods × its multiplier; nothing is dropped", async () => {
  const milk = await item("food", "Latte");
  const whey = await item("food", "Whey");
  const nut = await item("food", "Nocciole");
  const gelato = await item("recipe", "Gelato");
  await part(gelato, 0, milk, "400");
  await part(gelato, 1, whey, "15");
  const double = await item("recipe", "Gelato doppio alle nocciole");
  await part(double, 0, gelato, "2");
  await part(double, 1, nut, "20");

  const foods = await readFoodChoices(db, a, "2026-11-21");
  const recipes = await readRecipeChoices(db, a, "2026-11-21", foods);
  const of = (name: string) =>
    recipes.find((r) => r.name === name)?.parts.map((p) => [p.key, Number(p.quantity)]);
  expect(of("Gelato")).toEqual([
    [milk, 400],
    [whey, 15],
  ]);
  expect(of("Gelato doppio alle nocciole")).toEqual([
    [milk, 800],
    [whey, 30],
    [nut, 20],
  ]);
});

it("kin written (MOD-23): put inside, its k typed, taken out; never a loop", async () => {
  const { addParent, setParentK } = await import("./kin");
  const egg = await item("food", "Uovo");
  const salt = await item("food", "Sale");
  const base = await item("recipe", "Frittata");
  await part(base, 0, egg, "120");
  await part(base, 1, salt, "1");
  const dish = await item("recipe", "Frittata e pane");
  await part(dish, 0, egg, "10");

  expect(await addParent(db, a, dish, base)).toBe(true);
  expect(await addParent(db, a, dish, base)).toBe(false); // already there
  expect(await addParent(db, a, base, dish)).toBe(false); // a loop
  expect(await addParent(db, a, dish, dish)).toBe(false);
  expect(await setParentK(db, a, dish, base, 1.5)).toBe(true);
  expect(await setParentK(db, a, dish, base, 0)).toBe(false);

  const foods = await readFoodChoices(db, a, "2026-11-21");
  const recipes = await readRecipeChoices(db, a, "2026-11-21", foods);
  const d = recipes.find((r) => r.recipeId === dish)!;
  expect(d.parents).toEqual([{ id: base, k: 1.5 }]);
  expect(d.parts.map((p) => [p.key, Number(p.quantity)])).toEqual([
    [egg, 190],
    [salt, 1.5],
  ]);

  // the line taken out (Q-630 (a)): its foods go with it, the pasto's own stay
  expect(await setParentK(db, a, dish, base, null)).toBe(true);
  expect(await setParentK(db, a, dish, base, null)).toBe(false); // not there any more
  const after = await readRecipeChoices(db, a, "2026-11-21", foods);
  const left = after.find((r) => r.recipeId === dish)!;
  expect(left.parents).toBeUndefined();
  expect(left.parts.map((p) => [p.key, Number(p.quantity)])).toEqual([[egg, 10]]);
});

it("a pasto's food changed in place: set, added, taken out; never a parent's food (§169)", async () => {
  const { setRecipeFood } = await import("./recipes");
  const bread = await item("food", "Pane");
  const ham = await item("food", "Prosciutto");
  const cheese = await item("food", "Formaggio");
  const toast = await item("recipe", "Toast");
  await part(toast, 0, bread, "60");
  await part(toast, 1, ham, "30");
  const big = await item("recipe", "Toast con formaggio");
  await part(big, 0, toast, "1");

  expect(await setRecipeFood(db, a, toast, ham, 40)).toBe(true);
  expect(await setRecipeFood(db, a, toast, cheese, 20)).toBe(true);
  expect(await setRecipeFood(db, a, toast, bread, null)).toBe(true);
  expect(await setRecipeFood(db, a, toast, bread, null)).toBe(false); // not there
  expect(await setRecipeFood(db, a, toast, ham, 0)).toBe(false);
  expect(await setRecipeFood(db, a, big, toast, 2)).toBe(false); // a held meal, not a food

  const foods = await readFoodChoices(db, a, "2026-11-21");
  const recipes = await readRecipeChoices(db, a, "2026-11-21", foods);
  const of = (id: string) =>
    Object.fromEntries(
      recipes
        .find((r) => r.recipeId === id)!
        .parts.map((p) => [p.key, Number(p.quantity)]),
    );
  expect(of(toast)).toEqual({ [ham]: 40, [cheese]: 20 });
  // the holder follows the held one (MOD-23)
  expect(of(big)).toEqual({ [ham]: 40, [cheese]: 20 });
});

it("a pasto's food takes another of its marche, its quantity kept; a twin line takes both (his §311, Q-51 (a))", async () => {
  const { setRecipeFoodBrand } = await import("./recipes");
  const oats = await item("food", "Avena");
  const quaker = (
    (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "product", name: "Quaker", parentId: oats })
      .returning({ id: s.catalogItems.id })) as [{ id: string }]
  )[0].id;
  const other = await item("food", "Farro");
  const porridge = await item("recipe", "Porridge di prova");
  await part(porridge, 0, oats, "50");
  const big = await item("recipe", "Porridge di prova grande");
  await part(big, 0, porridge, "1");

  expect(await setRecipeFoodBrand(db, a, porridge, oats, quaker)).toBe(true);
  expect(await setRecipeFoodBrand(db, a, porridge, oats + ":" + quaker, quaker)).toBe(
    false,
  ); // the same
  expect(await setRecipeFoodBrand(db, a, porridge, oats, quaker)).toBe(false); // no line without brand now
  expect(await setRecipeFoodBrand(db, a, porridge, oats + ":" + quaker, other)).toBe(
    false,
  ); // not its brand
  expect(await setRecipeFoodBrand(db, a, big, porridge, null)).toBe(false); // a held meal, not a food

  const of = async (id: string) => {
    const foods = await readFoodChoices(db, a, "2026-11-21");
    const recipes = await readRecipeChoices(db, a, "2026-11-21", foods);
    return Object.fromEntries(
      recipes
        .find((r) => r.recipeId === id)!
        .parts.map((p) => [p.key, Number(p.quantity)]),
    );
  };
  expect(await of(porridge)).toEqual({ [oats + ":" + quaker]: 50 });
  // a line without brand added, then moved onto Quaker: one line, both quantities
  await part(porridge, 1, oats, "30");
  expect(await of(porridge)).toEqual({ [oats + ":" + quaker]: 50, [oats]: 30 });
  expect(await setRecipeFoodBrand(db, a, porridge, oats, quaker)).toBe(true);
  expect(await of(porridge)).toEqual({ [oats + ":" + quaker]: 80 });
  // and back to «marca non indicata»
  expect(await setRecipeFoodBrand(db, a, porridge, oats + ":" + quaker, null)).toBe(true);
  expect(await of(porridge)).toEqual({ [oats]: 80 });
});

it("a pasto's line names a pack of its marca; another marca's pack never (his Q-53 (a))", async () => {
  const { setRecipeFoodBrand } = await import("./recipes");
  const child = async (catalog: string, name: string, parentId: string) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  const rice = await item("food", "Riso basmati");
  const lidl = await child("product", "Lidl", rice);
  const coop = await child("product", "Coop", rice);
  const big = await child("format", "1 kg", lidl);
  const other = await child("format", "500 g", coop);
  const bowl = await item("recipe", "Ciotola di riso");
  await part(bowl, 0, rice, "80");

  expect(await setRecipeFoodBrand(db, a, bowl, rice, lidl, other)).toBe(false); // Coop's pack
  expect(await setRecipeFoodBrand(db, a, bowl, rice, null, big)).toBe(false); // a pack needs its brand
  expect(await setRecipeFoodBrand(db, a, bowl, rice, lidl, big)).toBe(true);
  expect(await setRecipeFoodBrand(db, a, bowl, rice + ":" + lidl, lidl, big)).toBe(false); // the same
  const parts = async () => {
    const foods = await readFoodChoices(db, a, "2026-11-21");
    return (await readRecipeChoices(db, a, "2026-11-21", foods)).find(
      (r) => r.recipeId === bowl,
    )!.parts;
  };
  expect(await parts()).toEqual([
    { key: rice + ":" + lidl, quantity: "80.00", format: big },
  ]);
  // the brand alone again: the pack goes
  expect(await setRecipeFoodBrand(db, a, bowl, rice + ":" + lidl, lidl, null)).toBe(true);
  expect(await parts()).toEqual([{ key: rice + ":" + lidl, quantity: "80.00" }]);
});

it("a pasto held by another archived: its foods × k become the holder's own, the totals unchanged (W-28, Q-117 (a))", async () => {
  const { addParent, setParentK } = await import("./kin");
  const { act } = await import("../verbs");
  const oat = await item("food", "Avena (W-28)");
  const milk = await item("food", "Latte di soia");
  const berry = await item("food", "Mirtilli");
  const base = await item("recipe", "Porridge base");
  await part(base, 0, oat, "50");
  await part(base, 1, milk, "200");
  const child = await item("recipe", "Porridge ai mirtilli");
  await part(child, 0, berry, "40");
  await part(child, 1, oat, "10");
  expect(await addParent(db, a, child, base)).toBe(true);
  expect(await setParentK(db, a, child, base, 1.5)).toBe(true);

  const foods = await readFoodChoices(db, a, "2026-11-21");
  const read = async () =>
    (await readRecipeChoices(db, a, "2026-11-21", foods)).find(
      (r) => r.recipeId === child,
    )!;
  const q = (r: Awaited<ReturnType<typeof read>>) =>
    r.parts.map((p) => [p.key, Number(p.quantity)]).sort();
  const before = await read();
  expect(q(before)).toEqual(
    [
      [berry, 40],
      [oat, 85], // 10 own + 50 × 1,5
      [milk, 300],
    ].sort(),
  );

  expect((await act(db, a, "archive", "recipe", base, {})).ok).toBe(true);
  const after = await read();
  expect(q(after)).toEqual(q(before));
  // the line is gone
  const stored = await db.select().from(s.catalogParts);
  expect(stored.some((p) => p.itemId === child && p.partItemId === base)).toBe(false);
  // one line per food: the oats summed, not twice
  expect(stored.filter((p) => p.itemId === child && p.partItemId === oat)).toHaveLength(
    1,
  );
});
