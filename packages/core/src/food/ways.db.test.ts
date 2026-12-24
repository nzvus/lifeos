// MOD-21, OBJ-88 (W-159, Q-565 (b), Q-567 (a)): a dish with several ricette under one name.
import { afterAll, beforeAll, expect, it } from "vitest";
import { exportAll } from "../account/export";
import type { V2File } from "../account/export-file";
import { replaceFile } from "../account/load-file";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { foodTap } from "../things/log";
import { act } from "../verbs";
import { revert } from "../verbs/writer";
import { useWeight } from "./brands";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { createWay } from "./way-verbs";
import { everyWay, meanPortion, waysMean } from "./ways";

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
const id: Record<string, string> = {};

const item = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = (await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id })) as [{ id: string }];
  return (id[name] = r.id);
};
const part = (itemId: string, position: number, partItemId: string, quantity: string) =>
  db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId, position, partItemId, quantity });
const eaten = (itemId: string, day: string) =>
  db.insert(s.entries).values({
    userId: a.id,
    kind: "meal",
    day,
    status: "done",
    itemId,
    startAt: new Date(day + "T12:00:00Z"),
  });
const read = async (days?: number) =>
  readRecipeChoices(db, a, TODAY, await readFoodChoices(db, a, TODAY), days);

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "ways@example.test"));
  const milk = await item("food", "Latte");
  const pear = await item("food", "Pere");
  const nut = await item("food", "Noci");
  for (const [food, kcal] of [
    [milk, "50"],
    [pear, "40"],
    [nut, "600"],
  ] as const)
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: food, field: "kcal", num: kcal });
  const cake = await item("recipe", "Budino");
  await part(cake, 0, milk, "400");
  const pears = await item("recipe_way", "Budino di pere", cake);
  await part(pears, 0, milk, "300");
  await part(pears, 1, pear, "100");
  // a ricetta whose line is its own dish: its first way's foods (MOD-23)
  const nuts = await item("recipe_way", "Budino alle noci", cake);
  await part(nuts, 0, cake, "1");
  await part(nuts, 1, nut, "10");
  const plain = await item("recipe", "Latte e pere");
  await part(plain, 0, pear, "100");
  for (const day of ["2026-10-20", "2026-12-01", "2026-12-02"]) await eaten(pears, day);
  await eaten(cake, "2026-12-03");
});
afterAll(() => close());

it("the ricette are read under their dish, the most used first, never as pasti", async () => {
  const recipes = await read(30);
  expect(recipes.map((r) => r.name)).toEqual(["Budino", "Latte e pere"]);
  const [cake, plain] = recipes;
  expect(plain!.ways).toBeUndefined();
  expect(cake!.recipeId).toBe(id["Budino"]);
  expect(cake!.uses).toBe(3); // in 30 days, all its ways
  expect(cake!.life).toMatchObject({ uses: 4, last: "2026-12-03" });
  expect(cake!.ways!.map((w) => [w.name, w.uses, w.weigh])).toEqual([
    ["Budino di pere", 2, 3],
    ["Budino", 1, 1],
    ["Budino alle noci", 0, 0],
  ]);
  // the dish's lines are its usual way's
  expect(cake!.parts).toEqual(cake!.ways![0]!.parts);
  expect(cake!.ways![2]!.parts.map((p) => [p.key, Number(p.quantity)])).toEqual([
    [id["Latte"], 400],
    [id["Noci"], 10],
  ]);
});

it("the same order and weights whatever the window asked", async () => {
  const of = async (days?: number) =>
    (await read(days))[0]!.ways!.map((w) => [w.recipeId, w.weigh]);
  expect(await of(30)).toEqual(await of());
});

it("a tap logs the way it names", async () => {
  const foods = await readFoodChoices(db, a, TODAY);
  const recipes = await read();
  for (const w of recipes[0]!.ways!) {
    const tap = foodTap(w.recipeId, foods, recipes);
    expect(tap).toMatchObject({ of: { itemId: w.recipeId } });
    expect(typeof tap === "object" && tap?.lines.length).toBe(w.parts.length);
  }
});

it("the dish's numbers are its ways' mean by use, one never used counting once", async () => {
  const foods = await readFoodChoices(db, a, TODAY);
  const by = new Map(foods.map((f) => [f.key, f]));
  const ways = (await read())[0]!.ways!;
  const kcal = (parts: readonly { key: string; quantity: string }[], of = by) =>
    parts.reduce(
      (n, p) => n + (Number(p.quantity) * Number(of.get(p.key)!.per100["kcal"])) / 100,
      0,
    );
  const each = ways.map((w) => kcal(w.parts));
  expect(each).toEqual([190, 200, 260]);
  expect(ways.map((w) => useWeight(w.weigh))).toEqual([3, 1, 1]);
  const mean = (190 * 3 + 200 + 260) / 5;
  expect(
    waysMean(ways.map((w, i) => ({ weigh: w.weigh, values: { kcal: each[i]! } }))),
  ).toEqual({ kcal: mean });
  const whole = meanPortion(ways, (l) => by.get(l.key));
  expect(
    whole.parts.reduce(
      (n, p) =>
        n + (Number(p.quantity) * Number(whole.by.get(p.key)!.per100["kcal"])) / 100,
      0,
    ),
  ).toBeCloseTo(mean, 3);
});

it("«+» copies a ricetta's lines under a new name; «Annulla» takes it back; a name once", async () => {
  const before = await read();
  const cake = id["Budino"]!;
  expect(await createWay(db, a, cake, "budino", cake)).toBe("taken"); // its first way's
  expect(await createWay(db, a, cake, "BUDINO DI PERE", cake)).toBe("taken");
  expect(await createWay(db, a, cake, "Altro", id["Latte e pere"]!)).toBe("gone");
  const made = await createWay(db, a, cake, "Budino leggero", id["Budino di pere"]!);
  if (typeof made === "string") throw new Error(made);
  const ways = (await read())[0]!.ways!;
  const of = (name: string) => ways.find((w) => w.name === name)!;
  expect(of("Budino leggero").recipeId).toBe(made.id);
  expect(of("Budino leggero").parts).toEqual(of("Budino di pere").parts);
  // held: its name, and the first way's, kept on the dish
  await act(db, a, "edit", "recipe_way", made.id, { name: "Budino magro" });
  await act(db, a, "edit", "recipe", cake, { values: { way: "classico" } });
  expect((await read())[0]!.name).toBe("Budino");
  expect((await read())[0]!.ways!.map((w) => w.name)).toEqual([
    "Budino di pere",
    "classico",
    "Budino alle noci",
    "Budino magro",
  ]);
  await act(db, a, "edit", "recipe", cake, { values: { way: null } });
  // never used: its bin deletes it, and gives it back
  const gone = await act(db, a, "delete", "recipe_way", made.id, {});
  expect(await read()).toEqual(before);
  if (!gone.ok) throw new Error(gone.refused);
  expect(await revert(db, a, gone.undo!)).toMatchObject({ ok: true });
  expect((await read())[0]!.ways!.length).toBe(4);
  await act(db, a, "delete", "recipe_way", made.id, {});
});

it("an export and its restore keep every ricetta under its dish", async () => {
  const before = await read();
  const file = JSON.parse(JSON.stringify(await exportAll(db, a, new Date()))) as V2File;
  const row = (r: { catalog: string; name: string; parentId: string | null }) =>
    [r.catalog, r.name, r.parentId] as const;
  await replaceFile(db as never, file, a.id);
  const rows = (await db.select().from(s.catalogItems)).map(row);
  expect(rows).toContainEqual(["recipe_way", "Budino di pere", id["Budino"]]);
  expect(await read()).toEqual(before);
});

it("an archived ricetta is offered no more; an archived dish takes its own out of the lists", async () => {
  expect(
    (await act(db, a, "archive", "recipe_way", id["Budino alle noci"]!, {})).ok,
  ).toBe(true);
  expect((await read())[0]!.ways!.map((w) => w.name)).toEqual([
    "Budino di pere",
    "Budino",
  ]);
  // used: deleting it is refused, archiving offered (MOD-20)
  expect(
    await act(db, a, "delete", "recipe_way", id["Budino di pere"]!, {}),
  ).toMatchObject({ ok: false, refused: "in_use", offer: "archive" });
  expect((await act(db, a, "archive", "recipe", id["Budino"]!, {})).ok).toBe(true);
  expect(everyWay(await read()).map((r) => r.name)).toEqual(["Latte e pere"]);
});

it("a dish binned from the archive: a pasto holding one of its ricette keeps the foods", async () => {
  const menu = await item("recipe", "Menù");
  await part(menu, 0, id["Budino di pere"]!, "1");
  await db.delete(s.entries);
  const foods = async () =>
    (await read())
      .find((r) => r.name === "Menù")!
      .parts.map((p) => [p.key, Number(p.quantity)]);
  const was = await foods();
  expect((await act(db, a, "delete", "recipe", id["Budino"]!, {})).ok).toBe(true);
  expect(await foods()).toEqual(was);
});
