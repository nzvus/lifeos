// A cooked dish made an ingrediente, and weighed again (W-286 (2b), Q-693 (a); `cook.ts`).
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { act } from "../verbs";
import * as s from "../db/schema";
import { createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { ownerTables } from "../verbs/property";
import { revertSealed, sealUndo } from "../verbs/undo";
import { readFoodChoices } from "./catalog";
import { cookDish, readCooked } from "./cook";
import { addParent, setParentK } from "./kin";
import { setRecipeFood, setRecipeParts } from "./recipes";
import {
  ate,
  casesBed,
  db,
  hands,
  join,
  keepsDone,
  kcalOf,
  LABEL,
  makeDish,
  milk,
  nuts,
  o,
} from "./test-cases";
import { TODAY } from "../catalog/test-past";

casesBed();

const FULL = { ...LABEL, water: 80, protein_high: 5, nova: 1 };
let dish: string;
beforeEach(async () => {
  for (const [food, kcal] of [
    [milk, 50],
    [nuts, 600],
  ] as const)
    for (const [field, v] of Object.entries({ ...FULL, kcal }))
      await db
        .insert(s.catalogValues)
        .values({ userId: o.id, itemId: food, field, num: String(v), source: "label" })
        .onConflictDoUpdate({
          target: [s.catalogValues.itemId, s.catalogValues.field],
          set: { num: String(v) },
        });
  dish = await makeDish("Crema", [
    [milk, "400"],
    [nuts, "100"],
  ]);
});

const cook = (id: string, grams: number, more = {}) =>
  cookDish(db, o, { id, grams, again: false, today: TODAY, ...more });
const again = (id: string, grams: number) => cook(id, grams, { again: true });
const foodsNamed = (name: string) =>
  db
    .select()
    .from(s.catalogItems)
    .where(and(eq(s.catalogItems.catalog, "food"), eq(s.catalogItems.name, name)));
const made = async (name = "Crema") => (await foodsNamed(name))[0]!;
const valuesOf = async (id: string) =>
  Object.fromEntries(
    (await db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, id))).map(
      (v) => [v.field, v.num === null ? (v.text ?? v.bool) : Number(v.num)],
    ),
  );
const said = async (id: string) =>
  (await readCooked(db, o, TODAY, await readFoodChoices(db, o, TODAY))).get(id);
const type = (itemId: string, field: string, num: string) =>
  db
    .insert(s.catalogValues)
    .values({ userId: o.id, itemId, field, num })
    .onConflictDoUpdate({
      target: [s.catalogValues.itemId, s.catalogValues.field],
      set: { num, source: "typed" },
    });

describe("cookDish: a ricetta and its cooked weight make an ingrediente (Q-693 (a))", () => {
  it("its numbers × its weight are the pasto's; it says its ricetta and its weight", async () => {
    expect(await cook(dish, 400)).toEqual({ ok: true, before: [] });
    const food = await made();
    expect(food.basedOnId).toBe(dish);
    const v = await valuesOf(food.id);
    expect((v["kcal"] as number) * 4).toBeCloseTo(await kcalOf(dish), 3);
    expect(v).toMatchObject({ kcal: 200, cents: 50, vitC: 51.25, water: 75 });
    expect(v).toMatchObject({ unit: "g", start: "giàCotto", cookedGrams: 400, nova: 1 });
    expect(v["group"]).toBe("nuts");
    expect(await said(food.id)).toEqual({
      ...{ recipeId: dish, name: "Crema", live: true, grams: 400, changed: false },
    });
  });

  it("the days, the pasto and its ricette stay as they are; «Annulla» leaves every table equal", async () => {
    await ate(dish);
    await keepsDone(
      () => cook(dish, 400),
      async () => expect(await foodsNamed("Crema")).toHaveLength(1),
    );
  });

  it("a food with no values: its numbers stay unsaid, never 0, and it can be made", async () => {
    const water = await hands.item("food", "Brodo");
    const soup = await makeDish("Zuppa", [
      [milk, "300"],
      [water, "200"],
    ]);
    expect(await cook(soup, 450)).toMatchObject({ ok: true });
    const v = await valuesOf((await made("Zuppa")).id);
    for (const f of ["kcal", "protein", "fat", "salt", "cents", "vitC", "water", "nova"])
      expect(v).not.toHaveProperty(f);
  });

  it("refused: no foods, a rough one, an impossible weight, a taken name, another's, one gone", async () => {
    const before = await ownerTables(db, o);
    const refused = async (id: string, grams: number, why: string) =>
      expect(await cook(id, grams)).toMatchObject({ ok: false, refused: why });
    for (const grams of [0, -3, 20, 90_000]) await refused(dish, grams, "weight");
    await refused(crypto.randomUUID(), 400, "gone");
    await refused(milk, 400, "gone");
    expect(await ownerTables(db, o)).toEqual(before);
    await refused(await makeDish("Vuoto", []), 400, "empty");
    const rough = await hands.item("recipe", "Pizza", { kcal: 900 });
    await db
      .insert(s.catalogValues)
      .values({ userId: o.id, itemId: rough, field: "estimate", bool: true });
    await refused(rough, 400, "empty");
    await hands.item("food", "crema");
    expect(await cook(dish, 400)).toEqual({ ok: false, refused: "taken", name: "Crema" });
    const other = ownerFromVerifiedSession(
      await createTestUser(db as never, "b@example.test"),
    );
    expect(
      await cookDish(db, other, { id: dish, grams: 400, again: false, today: TODAY }),
    ).toMatchObject({ refused: "gone" });
  });

  it("asked twice, written once; what the lost answer wrote goes with its «Annulla»", async () => {
    const asked = { id: crypto.randomUUID(), lost: [] };
    await cook(dish, 400, { asked });
    const twice = await cook(dish, 400, { asked });
    expect(await foodsNamed("Crema")).toHaveLength(1);
    if (!twice.ok) throw new Error(twice.refused);
    const token = sealUndo(o, twice.before, "key");
    expect(await revertSealed(db, o, token, "key")).toEqual({ ok: true });
    expect(await foodsNamed("Crema")).toHaveLength(0);
  });

  it("a held pasto's foods count × k; one further ricetta is made by its own name", async () => {
    const cake = await makeDish("Torta", [[nuts, "100"]]);
    await addParent(db, o, cake, dish);
    await setParentK(db, o, cake, dish, 0.5);
    await cook(cake, 250);
    expect((await valuesOf((await made("Torta")).id))["kcal"]).toBe(400);
    await makeDish("Magra", [[milk, "500"]], dish);
    const ways = await db
      .select()
      .from(s.catalogItems)
      .where(eq(s.catalogItems.name, "Magra"));
    await cook(ways[0]!.id, 500);
    expect((await valuesOf((await made("Crema · Magra")).id))["kcal"]).toBe(50);
  });

  it("a dish of a fish is no thing taken by doses: nothing says it is none (FD-65)", async () => {
    await type(milk, "epa_dha", "900");
    await cook(dish, 400);
    const v = await valuesOf((await made()).id);
    expect(v["epa_dha"]).toBeCloseTo(900, 3);
    expect(v).not.toHaveProperty("intake");
  });

  it("caffeine of one food makes no assunzione of the dish (FOOD-44)", async () => {
    await type(milk, "caffeine", "40");
    await cook(dish, 400);
    const { id } = await made();
    expect(await valuesOf(id)).toMatchObject({ caffeine: 40, intake: false });
    const c = (await readFoodChoices(db, o, TODAY)).find((x) => x.foodId === id)!;
    expect(c.intake).toBeUndefined();
  });
});

describe("weighed again: the numbers of today's ricetta, for the days to come (Q-691 (a))", () => {
  it("changed when its ricetta does; its weight typed again brings the new numbers", async () => {
    await cook(dish, 400);
    const { id } = await made();
    await setRecipeFood(db, o, dish, nuts, 50, undefined, true);
    expect((await said(id))!.changed).toBe(true);
    expect((await valuesOf(id))["kcal"]).toBe(200);
    expect(await again(id, 400)).toMatchObject({ ok: true });
    expect((await valuesOf(id))["kcal"]).toBe(125);
    expect((await said(id))!.changed).toBe(false);
  });

  it("changed by a vitamin alone; a number typed on it since is the person's: kept, not compared", async () => {
    await cook(dish, 400);
    const { id } = await made();
    await type(milk, "vitC", "70");
    expect((await said(id))!.changed).toBe(true);
    await type(id, "vitC", "9");
    expect((await said(id))!.changed).toBe(false);
    await again(id, 500);
    expect(await valuesOf(id)).toMatchObject({ vitC: 9, kcal: 160, cookedGrams: 500 });
  });

  it("every day eaten reads the same: vitamins, kinds, water and value too; «Annulla» too", async () => {
    await cook(dish, 400);
    const { id } = await made();
    await ate(null, id, 200);
    await ate(null, id, 90);
    await type(nuts, "vitC", "40");
    await type(nuts, "protein_high", "1");
    await type(nuts, "protein_low", "4");
    await type(milk, "water", "88");
    await keepsDone(
      () => again(id, 480),
      async () => expect((await valuesOf(id))["cookedGrams"]).toBe(480),
    );
  });

  it("refused: an impossible weight, a food that is no cooked one, another's", async () => {
    await cook(dish, 400);
    const { id } = await made();
    expect(await again(id, 30)).toMatchObject({ refused: "weight" });
    expect(await again(milk, 400)).toMatchObject({ refused: "gone" });
    const other = ownerFromVerifiedSession(
      await createTestUser(db as never, "c@example.test"),
    );
    expect(
      await cookDish(db, other, { id, grams: 300, again: true, today: TODAY }),
    ).toMatchObject({ refused: "gone" });
  });
});

describe("its ricetta archived, binned, joined", () => {
  it("archived or binned: it says its name and its weight, opens nothing, is not weighed again", async () => {
    for (const verb of ["archive", "delete"] as const) {
      const name = "Budino " + verb;
      const it = await makeDish(name, [[milk, "500"]]);
      await cook(it, 400);
      const { id } = await made(name);
      expect(await act(db, o, verb, "recipe", it, {})).toMatchObject({ ok: true });
      expect(await said(id)).toEqual({
        ...{ recipeId: it, name, live: false, grams: 400, changed: false },
      });
      expect(await again(id, 420)).toMatchObject({ refused: "gone" });
    }
  });

  it("joined to another dish: it follows its ricetta, as a further one or the one it was folded in", async () => {
    await cook(dish, 400);
    const { id } = await made();
    const base = await makeDish("Base", [[milk, "500"]]);
    expect(await join(dish, base)).toMatchObject({ ok: true });
    expect(await said(id)).toMatchObject({ live: true, name: "Base · Crema" });

    const twin = await makeDish("Doppia", [[milk, "300"]]);
    await cook(twin, 290);
    const same = await makeDish("Semplice", [[milk, "300"]]);
    expect(await join(twin, same)).toMatchObject({ ok: true });
    expect(await said((await made("Doppia")).id)).toMatchObject({
      ...{ recipeId: same, live: true, changed: false },
    });
  });
});

describe("no circle: a cooked dish never goes in its own ricetta (MOD-23)", () => {
  it("refused in its ricetta and in a pasto that one holds, by a food, its lines or a pasto", async () => {
    const inner = await makeDish("Base", [[milk, "100"]]);
    await addParent(db, o, dish, inner);
    await cook(dish, 500);
    const { id } = await made();
    const before = await ownerTables(db, o);
    expect(await setRecipeFood(db, o, dish, id, 50)).toBe(false);
    expect(await setRecipeFood(db, o, inner, id, 50)).toBe(false);
    const line = { partItemId: id, quantity: "50", unit: null, defaults: {} };
    expect(await setRecipeParts(db, o, dish, [line])).toBe(false);
    expect(await ownerTables(db, o)).toEqual(before);
    // in any other pasto it goes; that one then goes not in its ricetta
    const plate = await makeDish("Piatto", [[nuts, "10"]]);
    expect(await setRecipeFood(db, o, plate, id, 50)).toBe(true);
    expect(await addParent(db, o, inner, plate)).toBe(false);
    expect(await addParent(db, o, plate, inner)).toBe(true);
  });
});
