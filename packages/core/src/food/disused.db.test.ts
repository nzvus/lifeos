import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { disusedFood, preferredFood } from "./disused";
import { foodUsesAsked } from "./foods-asked";

/** A thing's life read with its uses (MOD-20 «disusato», Q-300 (a)): no read of its own. */
describe("a cibo's and a pasto's life rides on the read of their uses (MOD-20)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const TODAY = "2026-12-04";
  const made = new Date("2026-09-29T08:00:00Z");
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const item = async (
      catalog: string,
      name: string,
      parentId?: string,
      createdAt = made,
    ) => {
      const [r] = await db
        .insert(s.catalogItems)
        .values({
          userId: a.id,
          catalog,
          name,
          createdAt,
          ...(parentId ? { parentId } : {}),
        })
        .returning({ id: s.catalogItems.id });
      ids[name] = r!.id;
      return r!.id;
    };
    const oats = await item("food", "Avena");
    const cumino = await item("food", "Cumino");
    const tahina = await item("food", "Tahina");
    const lidl = await item("product", "Lidl", tahina);
    await item("food", "Zenzero", undefined, new Date("2026-11-20T08:00:00Z"));
    const porridge = await item("recipe", "Porridge");
    const gp = await item("recipe", "GP melone");
    await db.insert(s.catalogParts).values([
      { userId: a.id, itemId: porridge, position: 0, partItemId: oats, quantity: "50" },
      { userId: a.id, itemId: gp, position: 0, partItemId: cumino, quantity: "1" },
    ]);
    const meal = async (
      day: string,
      itemId: string | null,
      lines: [string, string?][],
    ) => {
      const [m] = await db
        .insert(s.entries)
        .values({
          userId: a.id,
          kind: "meal",
          day,
          status: "done",
          startAt: new Date(day + "T12:00:00Z"),
          ...(itemId ? { itemId } : {}),
        })
        .returning({ id: s.entries.id });
      await db.insert(s.entryLines).values(
        lines.map(([food, product], position) => ({
          userId: a.id,
          entryId: m!.id,
          position,
          itemId: food,
          ...(product ? { productId: product } : {}),
          name: "x",
          quantity: "50",
          unit: "g",
        })),
      );
    };
    // Oats: five times, the newest yesterday; Tahina: once, through its brand, 66 days ago
    for (const day of [
      "2026-10-01",
      "2026-11-01",
      "2026-11-20",
      "2026-12-01",
      "2026-12-03",
    ])
      await meal(day, porridge, [[oats]]);
    await meal("2026-09-29", null, [[tahina, lidl]]);
  });
  afterAll(() => close());

  it("the window's count is as it was; the life counts every use ever", async () => {
    const foods = await readFoodChoices(db, a, TODAY, 30);
    const of = (name: string, brand: string | null = null) =>
      foods.find((f) => f.name === name && f.brand === brand)!;
    // 30 days: 20 Nov, 1 Dec, 3 Dec
    expect(of("Avena").uses).toBe(3);
    // its days in the widest window a rule may ask (90 days, from 6 Sep), read with the same
    // rows; `preferredIds` cuts them to his number (Q-315 (a))
    const recent = ["2026-10-01", "2026-11-01", "2026-11-20", "2026-12-01", "2026-12-03"];
    expect(of("Avena").life).toEqual({
      uses: 5,
      last: "2026-12-03",
      made: "2026-09-29",
      recent,
    });
    // used only before the window: as never used there (no quantity, no recent), yet alive
    const lidl = of("Tahina", "Lidl");
    expect([lidl.uses, lidl.lastQty, lidl.recent]).toEqual([0, null, undefined]);
    expect(lidl.life).toEqual({
      uses: 1,
      last: "2026-09-29",
      made: "2026-09-29",
      // 66 days ago: inside the widest window, outside his 28
      recent: ["2026-09-29"],
    });
    expect(of("Cumino").life).toEqual({
      uses: 0,
      last: null,
      made: "2026-09-29",
      recent: [],
    });
  });

  it("disusati on 4 Dec: the rare and the never used, not the new, not a pasto's part", async () => {
    const foods = await readFoodChoices(db, a, TODAY, 30);
    const recipes = await readRecipeChoices(db, a, TODAY, foods, 30);
    const porridge = recipes.find((r) => r.name === "Porridge")!;
    expect(porridge.uses).toBe(3);
    expect(porridge.life).toEqual({
      uses: 5,
      last: "2026-12-03",
      made: "2026-09-29",
      recent: ["2026-10-01", "2026-11-01", "2026-11-20", "2026-12-01", "2026-12-03"],
    });
    // his preferiti by use (Q-313 (a)): logged on two days or more of the last 28
    expect(preferredFood(foods, recipes, TODAY)).toEqual(
      new Set([ids["Avena"], "recipe:" + ids["Porridge"]]),
    );
    // Tahina: once, 66 days ago · GP melone: never logged · Cumino: never used but GP melone's
    // part (W-65) · Zenzero: never used, made 14 days ago
    expect(disusedFood(foods, recipes, TODAY)).toEqual(
      new Set([ids["Tahina"], "recipe:" + ids["GP melone"]]),
    );
  });

  it("another user's log gives no life here (the owner's rows only)", async () => {
    expect(await readFoodChoices(db, b, TODAY)).toEqual([]);
    // b has no food, so the log is asked by itself: it holds a's lines alone
    expect(await foodUsesAsked(db, b, TODAY)).toEqual([]);
    expect(await foodUsesAsked(db, a, TODAY)).toHaveLength(2);
  });
});
