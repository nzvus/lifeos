// «È una ricetta di…» (Q-569 (a), MOD-21, W-159): a saved meal joined to a dish as one of its
// ricette, on made-up meals. What names it — its voci, the meals holding it, a blocco — reads the
// same before and after; one «Annulla» puts all back.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { exportAll } from "../account/export";
import type { V2File } from "../account/export-file";
import { replaceFile } from "../account/load-file";
import { preferredIds } from "../catalog/disused";
import { readDays } from "../day/read";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser, type TestDb } from "../db/test-db";
import type { DayClock } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setBlockWhat } from "../plans/blocks";
import { writeDayPlan } from "../plans/write-day";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { lineTotals } from "./totals";
import { createWay, joinMeal, joinMealVerb, makeWayOf, makeWayOfVerb } from "./way-verbs";
import { wayLabels } from "./ways";

const TODAY = "2026-12-20";
const CLOCK: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const DAYS = ["2026-12-01", "2026-12-02", "2026-12-03"];
let t: { db: TestDb; close: () => Promise<void> };
let db: Db;
let o: Owner;
let people = 0;
let id: Record<string, string>;

const item = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = (await db
    .insert(s.catalogItems)
    .values({ userId: o.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id })) as [{ id: string }];
  return (id[name] = r.id);
};
const parts = (itemId: string, lines: readonly (readonly [string, string])[]) =>
  db.insert(s.catalogParts).values(
    lines.map(([partItemId, quantity], position) => ({
      userId: o.id,
      itemId,
      position,
      partItemId,
      quantity,
    })),
  );
const eaten = async (itemId: string, day: string, grams: string) => {
  const [e] = await db
    .insert(s.entries)
    .values({
      userId: o.id,
      kind: "meal",
      day,
      status: "done",
      itemId,
      startAt: new Date(day + "T12:00:00Z"),
    })
    .returning({ id: s.entries.id });
  const [l] = await db
    .insert(s.entryLines)
    .values({
      userId: o.id,
      entryId: e!.id,
      position: 0,
      itemId: id["Latte"]!,
      name: "Latte",
      quantity: grams,
      unit: "g",
    })
    .returning({ id: s.entryLines.id });
  await db
    .insert(s.entryLineValues)
    .values({ userId: o.id, lineId: l!.id, field: "kcal", num: "50" });
};
const read = async () =>
  readRecipeChoices(db, o, TODAY, await readFoodChoices(db, o, TODAY));
/** The logged days as they are read: each voce's name, the ricetta it names, its totals. */
const logged = async () =>
  (await readDays(db, o, DAYS[0]!, DAYS.at(-1)!)).flatMap((d) =>
    d.entries.map((e) => ({
      of: e.itemId,
      name: d.items.find((i) => i.id === e.itemId)?.name,
      totals: lineTotals(
        d.lines
          .filter((l) => l.entryId === e.id)
          .map((l) => ({
            quantity: l.quantity,
            values: Object.fromEntries(
              d.lineValues.flatMap((v) =>
                v.lineId === l.id && v.num !== null ? [[v.field, v.num]] : [],
              ),
            ),
          })),
      ),
    })),
  );
const waysOf = async (dish: string) =>
  (await read()).find((r) => r.name === dish)?.ways?.map((w) => w.name);
const foodsOf = async (name: string) =>
  (await read())
    .find((r) => r.name === name)
    ?.parts.map((p) => [p.key, Number(p.quantity)]);

beforeAll(async () => {
  t = await createTestDb();
  db = t.db as unknown as Db;
});
afterAll(() => t.close());
beforeEach(async () => {
  o = ownerFromVerifiedSession(await createTestUser(t.db, `w${++people}@example.test`));
  id = {};
  const milk = await item("food", "Latte");
  const nut = await item("food", "Noci");
  await parts(await item("recipe", "Gelato"), [[milk, "200"]]);
  await parts(await item("recipe", "Gelato alle noci"), [
    [milk, "150"],
    [nut, "30"],
  ]);
  await eaten(id["Gelato"]!, DAYS[0]!, "200");
  await eaten(id["Gelato alle noci"]!, DAYS[1]!, "150");
  await eaten(id["Gelato alle noci"]!, DAYS[2]!, "75");
});
const join = (meal = "Gelato alle noci", dish = "Gelato") =>
  makeWayOf(db, o, id[meal]!, id[dish]!);

it("the meal is a ricetta of the dish, its lines whole; its days read the same names and totals", async () => {
  const before = await logged();
  expect(before.map((e) => [e.name, e.totals["kcal"]])).toEqual([
    ["Gelato", "100"],
    ["Gelato alle noci", "75"],
    ["Gelato alle noci", "37.5"],
  ]);
  const lines = await foodsOf("Gelato alle noci");
  expect(await join()).toBe("ok");
  expect(await logged()).toEqual(before);
  const recipes = await read();
  expect(recipes.map((r) => r.name)).toEqual(["Gelato"]);
  const [dish] = recipes;
  expect(dish!.ways!.map((w) => [w.name, w.recipeId, w.weigh])).toEqual([
    ["Gelato alle noci", id["Gelato alle noci"], 2],
    ["Gelato", id["Gelato"], 1],
  ]);
  expect(dish!.ways![0]!.parts.map((p) => [p.key, Number(p.quantity)])).toEqual(lines);
  // its uses are the dish's now, so is its place among the preferiti (MOD-20): never stored on it
  expect(dish!.life).toMatchObject({ uses: 3, last: DAYS[2] });
  expect([
    ...preferredIds(
      recipes.map((r) => ({ id: r.recipeId, ...(r.life ? { life: r.life } : {}) })),
      TODAY,
    ),
  ]).toEqual([id["Gelato"]]);
});

it("one «Annulla» puts every table back", async () => {
  await createWay(
    db,
    o,
    id["Gelato alle noci"]!,
    "Noci e miele",
    id["Gelato alle noci"]!,
  );
  const before = await ownerTables(db, o);
  const done = await run(db, o, makeWayOfVerb, {
    mealId: id["Gelato alle noci"],
    dishId: id["Gelato"],
  });
  if (!done.ok) throw new Error(done.refused);
  expect(done.value).toBe("ok");
  expect(await ownerTables(db, o)).not.toEqual(before);
  expect(await revert(db, o, done.changes)).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(before);
});

it("a dish with ricette of its own: all go under the other, an archived one still archived, a binned one restored there", async () => {
  const nuts = id["Gelato alle noci"]!;
  const more = async (name: string) => {
    const w = await createWay(db, o, nuts, name, nuts);
    if (typeof w === "string") throw new Error(w);
    return w.id;
  };
  await more("Noci e miele");
  const old = await more("Noci e sale");
  const binned = await more("Noci e rum");
  expect((await act(db, o, "archive", "recipe_way", old, {})).ok).toBe(true);
  expect((await act(db, o, "delete", "recipe_way", binned, {})).ok).toBe(true);
  expect(await join()).toBe("ok");
  expect(await waysOf("Gelato")).toEqual(["Gelato alle noci", "Gelato", "Noci e miele"]);
  for (const w of [old, binned])
    expect((await act(db, o, "restore", "recipe_way", w, {})).ok).toBe(true);
  expect((await waysOf("Gelato"))!.length).toBe(5);
  // two levels, never three (MOD-21)
  const under = await db
    .select({ id: s.catalogItems.id })
    .from(s.catalogItems)
    .where(eq(s.catalogItems.parentId, nuts));
  expect(under).toEqual([]);
});

it("a line inside other meals: they keep their foods, one holding the dish too, and the dish may hold it (MOD-23)", async () => {
  const cup = await item("recipe", "Coppa");
  await parts(cup, [
    [id["Gelato alle noci"]!, "2"],
    [id["Noci"]!, "5"],
  ]);
  await db.insert(s.catalogParts).values([
    // the dish's own first way holds the one that joins it
    {
      userId: o.id,
      itemId: id["Gelato"]!,
      position: 1,
      partItemId: id["Gelato alle noci"]!,
      quantity: "1",
    },
  ]);
  const was = [await foodsOf("Coppa"), await foodsOf("Gelato")];
  expect(await join()).toBe("ok");
  const dish = (await read()).find((r) => r.name === "Gelato")!;
  const first = dish.ways!.find((w) => w.recipeId === id["Gelato"])!;
  expect([
    await foodsOf("Coppa"),
    first.parts.map((p) => [p.key, Number(p.quantity)]),
  ]).toEqual(was);
  // changed after, its holders still follow it
  expect((await read()).find((r) => r.name === "Coppa")!.parents).toEqual([
    { id: id["Gelato alle noci"], k: 2 },
  ]);
});

it("joined (recipe-rough, R1): other foods stay two ricette; the same foods and amounts become one, «Annulla» puts all back", async () => {
  await parts(await item("recipe", "Gelato 2"), [[id["Latte"]!, "200"]]);
  await eaten(id["Gelato 2"]!, DAYS[2]!, "10");
  const before = await ownerTables(db, o);
  const done = await run(db, o, joinMealVerb, {
    mealId: id["Gelato 2"],
    dishId: id["Gelato"],
    at: new Date(),
  });
  if (!done.ok) throw new Error(done.refused);
  expect(done.value).toBe("same");
  expect((await read()).map((r) => r.name).sort()).toEqual([
    "Gelato",
    "Gelato alle noci",
  ]);
  // no voce lost: the one that stays has them all
  expect((await read()).find((r) => r.name === "Gelato")!.life!.uses).toBe(2);
  expect(await revert(db, o, done.changes)).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(before);
  expect(await joinMeal(db, o, id["Gelato alle noci"]!, id["Gelato"]!)).toBe("way");
  expect((await waysOf("Gelato"))!.length).toBe(2);
});

it("a chip is named by the food the others have not, never by a number (W-159)", () => {
  const f = (n: string, quantity: number) => ({ id: n, name: n, quantity, unit: "g" });
  const names = (...w: [string, ReturnType<typeof f>[]][]) => [
    ...wayLabels(
      "Gelato",
      w.map(([name, foods]) => ({ id: name, name, foods })),
    ).values(),
  ];
  expect(
    names(
      ["Gelato", [f("Latte", 200), f("Miele", 5)]],
      ["Gelato 2", [f("Latte", 200), f("Noci", 30)]],
    ),
  ).toEqual(["Miele", "Noci"]);
  expect(names(["Gelato", [f("Latte", 200)]], ["Gelato 2", [f("Latte", 150)]])).toEqual([
    "Latte 200 g",
    "Latte 150 g",
  ]);
  expect(
    names(
      ["Gelato", [f("Latte", 200)]],
      ["Gelato, Noci", [f("Latte", 200), f("Noci", 30)]],
    )[1],
  ).toBe("Noci");
  expect(names(["Gelato", [f("Latte", 200)]])).toEqual(["Gelato"]);
});

it("one name twice under the dish is refused, nothing written", async () => {
  const [dish, nuts] = [id["Gelato"]!, id["Gelato alle noci"]!];
  // the dish has a ricetta of the meal's name
  const twin = await createWay(db, o, dish, "gelato ALLE noci", dish);
  let before = await ownerTables(db, o);
  expect(await join()).toBe("taken");
  expect(await ownerTables(db, o)).toEqual(before);
  await act(db, o, "delete", "recipe_way", (twin as { id: string }).id, {});
  // its first way was given that name
  await act(db, o, "edit", "recipe", dish, { values: { way: "Gelato alle noci" } });
  expect(await join()).toBe("taken");
  await act(db, o, "edit", "recipe", dish, { values: { way: null } });
  // one of the meal's own ricette has the dish's name
  const own = await createWay(db, o, nuts, "Gelato", nuts);
  before = await ownerTables(db, o);
  expect(await join()).toBe("taken");
  expect(await ownerTables(db, o)).toEqual(before);
  await act(db, o, "delete", "recipe_way", (own as { id: string }).id, {});
  expect(await join()).toBe("ok");
});

it("itself, an archived one, a ricetta, another person's: gone, nothing written", async () => {
  const mine = { ...id };
  const me = o;
  const way = await createWay(db, o, id["Gelato"]!, "Al miele", id["Gelato"]!);
  const wayId = (way as { id: string }).id;
  o = ownerFromVerifiedSession(await createTestUser(t.db, `x${people}@example.test`));
  const theirs = await item("recipe", "Gelato di altri");
  o = me;
  await act(db, o, "archive", "recipe", await item("recipe", "Vecchio"), {});
  const before = await ownerTables(db, o);
  for (const [meal, dish] of [
    [mine["Gelato"], mine["Gelato"]],
    [id["Vecchio"], mine["Gelato"]],
    [mine["Gelato"], id["Vecchio"]],
    [mine["Gelato alle noci"], wayId],
    [wayId, mine["Gelato alle noci"]],
    [theirs, mine["Gelato"]],
    [mine["Gelato"], theirs],
  ] as const)
    expect(await makeWayOf(db, o, meal!, dish!)).toBe("gone");
  expect(await ownerTables(db, o)).toEqual(before);
});

it("a blocco of the meal still writes its previsto, and is saved again with it (PL-01, PL-40)", async () => {
  const made = await act(db, o, "create", "block", null, {
    name: "Merenda",
    values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "17:00" },
  });
  if (!made.ok) throw new Error(made.refused);
  const items = { items: [{ id: id["Gelato alle noci"]!, quantity: 1 }] };
  expect(await setBlockWhat(db, o, made.id, items)).toBe("ok");
  expect(await join()).toBe("ok");
  expect(await setBlockWhat(db, o, made.id, items)).toBe("ok");
  expect(await writeDayPlan(db, o, TODAY, CLOCK)).toBe(1);
  const [e] = await db
    .select({ id: s.entries.id, kind: s.entries.kind, itemId: s.entries.itemId })
    .from(s.entries)
    .where(and(eq(s.entries.userId, o.id), eq(s.entries.day, TODAY)));
  expect(e).toMatchObject({ kind: "meal", itemId: id["Gelato alle noci"] });
  const lines = await db
    .select({ name: s.entryLines.name })
    .from(s.entryLines)
    .where(eq(s.entryLines.entryId, e!.id));
  expect(lines.map((l) => l.name).sort()).toEqual(["Latte", "Noci"]);
});

it("an export and its restore keep it a ricetta, and the days as they were", async () => {
  expect(await join()).toBe("ok");
  const before = [await read(), await logged()];
  const file = JSON.parse(JSON.stringify(await exportAll(db, o, new Date()))) as V2File;
  await replaceFile(db as never, file, o.id);
  expect([await read(), await logged()]).toEqual(before);
});

// PA-09, PA-10 (W-286): «Unisci» on a pasto's own page is the Elenco's join, by the same verb.
const unite = async (gone: string, keep: string) => {
  const r = await act(db, o, "merge", "recipe", id[gone]!, { into: id[keep]! });
  if (!r.ok || !r.undo) throw new Error(JSON.stringify(r));
  return r.undo;
};

it("PA-09: «Unisci» into a pasto that holds it: its foods stay, «Annulla» puts all back", async () => {
  await parts(await item("recipe", "Coppa"), [
    [id["Gelato"]!, "1"],
    [id["Noci"]!, "10"],
  ]);
  const [before, days, foods] = [
    await ownerTables(db, o),
    await logged(),
    await foodsOf("Coppa"),
  ];
  expect(foods).toEqual([
    [id["Latte"], 200],
    [id["Noci"], 10],
  ]);
  const undone = await unite("Gelato", "Coppa");
  const ways = (await read()).find((r) => r.name === "Coppa")!.ways!;
  const linesOf = (name: string) =>
    ways.find((w) => w.name === name)!.parts.map((p) => [p.key, Number(p.quantity)]);
  expect(linesOf("Coppa")).toEqual(foods);
  expect(linesOf("Gelato")).toEqual([[id["Latte"], 200]]);
  expect(await logged()).toEqual(days);
  expect(await revert(db, o, undone)).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(before);
});

it("PA-10: «Unisci» of a pasto with ricette: each is still there, its first too", async () => {
  const nuts = id["Gelato alle noci"]!;
  await createWay(db, o, nuts, "Noci e miele", nuts);
  const before = await ownerTables(db, o);
  const undone = await unite("Gelato alle noci", "Gelato");
  expect((await waysOf("Gelato"))!.sort()).toEqual([
    "Gelato",
    "Gelato alle noci",
    "Noci e miele",
  ]);
  expect(await revert(db, o, undone)).toEqual({ ok: true });
  expect(await ownerTables(db, o)).toEqual(before);
});

it("PA-02: the same foods on another marca, confezione or stato are two ricette, as the box says", async () => {
  const marca = await item("product", "Lidl", id["Latte"]!);
  const pack = await item("format", "1 kg", marca);
  const line = async (name: string, defaults: Record<string, unknown>) =>
    db.insert(s.catalogParts).values({
      ...{ userId: o.id, itemId: await item("recipe", name), position: 0, defaults },
      ...{ partItemId: id["Latte"]!, quantity: "200" },
    });
  await line("Con la marca", { preferredProduct: marca });
  await line("Con la confezione", { preferredProduct: marca, preferredFormat: pack });
  await line("Bollito", { stati: ["lessato"] });
  for (const other of ["Con la marca", "Con la confezione", "Bollito"])
    expect(await joinMeal(db, o, id[other]!, id["Gelato"]!), other).toBe("way");
  // alike in all three, one
  await line("Di nuovo", { preferredFormat: pack, preferredProduct: marca });
  expect(await joinMeal(db, o, id["Di nuovo"]!, id["Gelato"]!)).toBe("same");
});
