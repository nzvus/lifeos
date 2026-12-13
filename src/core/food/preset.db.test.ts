import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setBlockWhat } from "../plans/blocks";
import { writeDayPlan } from "../plans/write-day";
import { logThing, type LogContext } from "../things/log";
import { act } from "../verbs";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { addParent } from "./kin";
import { setRecipeFoodPreps } from "./preset";
import { createRecipe, setRecipeFood, setRecipeFoodBrand } from "./recipes";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const today = "2026-12-02"; // a Wednesday

// Q-410 (a): a preset stato lives on the saved pasto's own riga; a pasto put on a day starts
// each riga as eaten after it (FD-96), by a tap and by the Piano alike (MOD-23: only its own line)
describe("a preset stato on a saved pasto's riga (Q-410 (a), FD-96, MOD-23)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let carrots: string;
  let potatoes: string;
  let lidl: string;
  let pure: string;

  const item = async (catalog: string, name: string, parentId?: string) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId: parentId ?? null })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  const num = (itemId: string, field: string, v: string) =>
    db.insert(s.catalogValues).values({ userId: a.id, itemId, field, num: v });
  const text = (itemId: string, field: string, v: string) =>
    db.insert(s.catalogValues).values({ userId: a.id, itemId, field, text: v });
  const defaultsOf = async (meal: string, food: string) =>
    (
      await db
        .select()
        .from(s.catalogParts)
        .where(and(eq(s.catalogParts.itemId, meal), eq(s.catalogParts.partItemId, food)))
    )[0]?.defaults;
  const ctx = async (): Promise<LogContext> => {
    const choices = await readFoodChoices(db, a, today);
    return {
      clock,
      now: new Date("2026-12-02T12:00:00Z"),
      today,
      choices,
      recipes: await readRecipeChoices(db, a, today, choices),
    };
  };
  const tapped = async (meal: string) => {
    const got = await logThing(
      db,
      a,
      { key: "item:" + meal, day: today, minute: null },
      await ctx(),
    );
    if (!got.ok) throw new Error(got.refused);
    return (await readEntry(db, a, got.id))!.lines;
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    // carote: a peel (80 % eaten), a gruppo that takes a cottura
    carrots = await item("food", "Carote");
    await num(carrots, "kcal", "40");
    await num(carrots, "edible", "80");
    await text(carrots, "group", "veg");
    lidl = await item("product", "Lidl", carrots);
    await num(lidl, "kcal", "42");
    // patate: starch, so keeping them cooked moves some of it to fibre
    potatoes = await item("food", "Patate");
    await num(potatoes, "kcal", "80");
    await num(potatoes, "carbs", "18");
    await num(potatoes, "sugars", "1");
    await num(potatoes, "fibre", "2");
    await text(potatoes, "group", "tubers");
    pure = await createRecipe(db, a, "Purè", []);
    expect(await setRecipeFood(db, a, pure, carrots, 200)).toBe(true);
    expect(await setRecipeFood(db, a, pure, potatoes, 300)).toBe(true);
  });
  afterAll(() => close());

  it("is kept on the pasto's own line, beside its marca; the reader hands it to each part", async () => {
    expect(
      await setRecipeFoodPreps(db, a, today, pure, carrots, ["parteEdibile", "lessato"]),
    ).toBe(true);
    expect(await defaultsOf(pure, carrots)).toEqual({
      stati: ["parteEdibile", "lessato"],
    });
    // its marca changed after: the preset stays on the line
    expect(await setRecipeFoodBrand(db, a, pure, carrots, lidl)).toBe(true);
    expect(await defaultsOf(pure, carrots)).toEqual({
      stati: ["parteEdibile", "lessato"],
      preferredProduct: lidl,
    });
    const choices = await readFoodChoices(db, a, today);
    const [r] = await readRecipeChoices(db, a, today, choices);
    expect(r!.parts).toEqual([
      {
        key: carrots + ":" + lidl,
        quantity: "200.00",
        stati: ["parteEdibile", "lessato"],
      },
      { key: potatoes, quantity: "300.00" },
    ]);
  });

  it("refuses what the chain refuses, a stato that is none, and another's pasto", async () => {
    const key = carrots + ":" + lidl;
    // a conservazione with nothing cooked (FD-96), an unknown key, two of one group
    expect(await setRecipeFoodPreps(db, a, today, pure, potatoes, ["inFrigo"])).toBe(
      false,
    );
    expect(await setRecipeFoodPreps(db, a, today, pure, potatoes, ["bollito"])).toBe(
      false,
    );
    expect(
      await setRecipeFoodPreps(db, a, today, pure, potatoes, ["lessato", "alForno"]),
    ).toBe(false);
    expect(await defaultsOf(pure, potatoes)).toEqual({});
    // the line as it is named: the cibo alone is no line of this pasto now
    expect(await setRecipeFoodPreps(db, a, today, pure, carrots, ["lessato"])).toBe(
      false,
    );
    // per-user isolation: b neither writes nor reads it
    expect(await setRecipeFoodPreps(db, b, today, pure, key, [])).toBe(false);
    expect(await defaultsOf(pure, carrots)).toMatchObject({
      stati: ["parteEdibile", "lessato"],
    });
    expect(
      await readRecipeChoices(db, b, today, await readFoodChoices(db, b, today)),
    ).toEqual([]);
  });

  it("a genitore's food is set in the genitore: the figlio's line of it is not its own (MOD-23)", async () => {
    const child = await createRecipe(db, a, "Purè e ragù", []);
    expect(await addParent(db, a, child, pure)).toBe(true);
    expect(await setRecipeFoodPreps(db, a, today, child, potatoes, ["lessato"])).toBe(
      false,
    );
    expect(await defaultsOf(pure, potatoes)).toEqual({});
    // the figlio reads the genitore's preset, as it reads its marca
    const choices = await readFoodChoices(db, a, today);
    const f = (await readRecipeChoices(db, a, today, choices)).find(
      (r) => r.recipeId === child,
    )!;
    expect(f.parts[0]).toMatchObject({ stati: ["parteEdibile", "lessato"] });
  });

  it("an archived genitore is let go at the first change of its riga, the foods unchanged; a refused change writes nothing (Q-447 (a), MOD-23)", async () => {
    const oats = await item("food", "Avena (Q-447)");
    await num(oats, "kcal", "370");
    await text(oats, "group", "grains_whole");
    const milk = await item("food", "Latte (Q-447)");
    const base = await createRecipe(db, a, "Porridge (Q-447)", []);
    expect(await setRecipeFood(db, a, base, oats, 50)).toBe(true);
    expect(await setRecipeFood(db, a, base, milk, 200)).toBe(true);
    const child = await createRecipe(db, a, "Porridge ai lamponi (Q-447)", []);
    expect(await addParent(db, a, child, base)).toBe(true);
    // archived before the rule (his porridge of 5 Dec): the link is still stored
    await db
      .update(s.catalogItems)
      .set({ archivedAt: new Date("2026-12-05T17:21:00Z") })
      .where(eq(s.catalogItems.id, base));
    const lines = async () =>
      (await db.select().from(s.catalogParts).where(eq(s.catalogParts.itemId, child)))
        .map((p) => [p.partItemId, Number(p.quantity)])
        .sort();
    // a change that is none (0 g): refused, the link untouched
    expect(await setRecipeFood(db, a, child, oats, 0)).toBe(false);
    expect(await lines()).toEqual([[base, 1]]);
    // his tap on a stato of the genitore's riga: saved, and the genitore's foods are its own
    expect(await setRecipeFoodPreps(db, a, today, child, oats, ["lessato"])).toBe(true);
    expect(await lines()).toEqual(
      [
        [oats, 50],
        [milk, 200],
      ].sort(),
    );
    expect(await defaultsOf(child, oats)).toEqual({ stati: ["lessato"] });
    // in the genitore's place and order: nothing moves on his screen
    expect(
      (
        await db
          .select()
          .from(s.catalogParts)
          .where(eq(s.catalogParts.itemId, child))
          .orderBy(s.catalogParts.position)
      ).map((p) => p.partItemId),
    ).toEqual([oats, milk]);
    // and the riga is taken out, as any of its own
    expect(await setRecipeFood(db, a, child, milk, null)).toBe(true);
    expect(await lines()).toEqual([[oats, 50]]);
    // the archived genitore keeps its own foods
    expect(
      (await db.select().from(s.catalogParts).where(eq(s.catalogParts.itemId, base)))
        .length,
    ).toBe(2);
  });

  it("a tap puts the pasto on the day as eaten after its stati; a riga with none is as weighed", async () => {
    expect(
      await setRecipeFoodPreps(db, a, today, pure, potatoes, ["lessato", "inFrigo"]),
    ).toBe(true);
    const [c, p] = await tapped(pure);
    // carote: each stato a number of the riga, the share it keeps said
    expect(Number(c!.values["stato.lessato"])).toBe(1);
    expect(Number(c!.values["stato.parteEdibile"])).toBe(80);
    expect(Number(c!.values["kcal"])).toBeCloseTo(42 * 0.8, 4);
    // patate, cooked then kept cold: starch to fibre, 2 kcal a gram less
    expect(Number(p!.values["stato.inFrigo"])).toBe(1);
    const moved = 18 - Number(p!.values["carbs"]);
    expect(moved).toBeGreaterThan(0);
    expect(Number(p!.values["fibre"])).toBeCloseTo(2 + moved, 3);
    expect(Number(p!.values["kcal"])).toBeCloseTo(80 - 2 * moved, 3);
    // the pick a riga has by itself is no preset: the key goes, the riga as before the stati
    expect(await setRecipeFoodPreps(db, a, today, pure, potatoes, [])).toBe(true);
    expect(await defaultsOf(pure, potatoes)).toEqual({});
    expect(
      await setRecipeFoodPreps(db, a, today, pure, carrots + ":" + lidl, [
        "parteEdibile",
      ]),
    ).toBe(true);
    expect(await defaultsOf(pure, carrots)).toEqual({ preferredProduct: lidl });
    const [c2, p2] = await tapped(pure);
    expect(
      Object.keys({ ...c2!.values, ...p2!.values }).filter((f) => f.startsWith("stato.")),
    ).toEqual([]);
    expect(Number(c2!.values["kcal"])).toBeCloseTo(42 * 0.8, 4);
    expect(Number(p2!.values["carbs"])).toBe(18);
    // the day's riga logged before is its own: the pasto changed, it did not (ADR-0007)
    expect(Number(c!.values["stato.lessato"])).toBe(1);
  });

  it("the Piano writes its previsto the same way (PL-40)", async () => {
    expect(await setRecipeFoodPreps(db, a, today, pure, potatoes, ["lessato"])).toBe(
      true,
    );
    const made = await act(db, a, "create", "block", null, {
      name: "Pranzo",
      values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "13:00" },
    });
    if (!made.ok) throw new Error(made.refused);
    await setBlockWhat(db, a, made.id, { items: [{ id: pure, quantity: 1 }] });
    const day = "2026-12-03";
    expect(await writeDayPlan(db, a, day, clock)).toBe(1);
    const [entry] = await db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.userId, a.id), eq(s.entries.blockId, made.id)));
    const lines = (await readEntry(db, a, entry!.id))!.lines;
    expect(lines.map((l) => [l.productId, l.values["stato.lessato"]])).toEqual([
      [lidl, undefined],
      [null, "1.0000"],
    ]);
  });
});
