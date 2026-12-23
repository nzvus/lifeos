import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { revert } from "../verbs/writer";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { setRecipeFoodPreps } from "./preset";
import { setRecipeFood, setRecipeFoodBrand } from "./recipes";

const today = "2026-12-02";
const at = new Date("2026-12-01T09:00:00Z");

// W-252: a line whose stored marca is no longer offered is shown as its plain food (choices.ts
// `recipeChoices`): every writer finds it by that key, and «Annulla» puts the rows back exactly.
describe.each([
  ["deleted", { deletedAt: at }],
  ["archived", { archivedAt: at }],
] as const)("a pasto's riga on a marca %s (W-252)", (_how, life) => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let rice: string;
  let gone: string;
  let gonePack: string;
  let live: string;
  let livePack: string;
  let meal: string;

  const item = async (catalog: string, name: string, parentId?: string, more = {}) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId: parentId ?? null, ...more })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  /** The meal's lines as stored: quantity and defaults, in order. */
  const stored = async () =>
    (
      await db
        .select()
        .from(s.catalogParts)
        .where(eq(s.catalogParts.itemId, meal))
        .orderBy(s.catalogParts.position)
    ).map((p) => [Number(p.quantity), p.defaults]);
  const lines = async (...defaults: Record<string, unknown>[]) => {
    await db.delete(s.catalogParts).where(eq(s.catalogParts.itemId, meal));
    await db.insert(s.catalogParts).values(
      defaults.map((d, position) => ({
        userId: a.id,
        itemId: meal,
        position,
        partItemId: rice,
        quantity: String(10 * (position + 1)),
        defaults: d,
      })),
    );
  };
  const shown = async () => {
    const foods = await readFoodChoices(db, a, today);
    const all = await readRecipeChoices(db, a, today, foods);
    return all.find((r) => r.recipeId === meal)!.parts.map((p) => p.key);
  };
  /** Runs a change that must be saved; what it stored; then its «Annulla», the tables as before. */
  const saved = async (change: () => Promise<boolean>) => {
    const before = await ownerTables(db, a);
    const { value, changes } = await recorded(change);
    expect(value).toBe(true);
    const after = await stored();
    expect(await revert(db, a, changes)).toEqual({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
    return after;
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    rice = await item("food", "Riso di prova");
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: rice, field: "kcal", num: "350" },
      { userId: a.id, itemId: rice, field: "group", text: "grains_whole" },
    ]);
    gone = await item("product", "Marca tolta", rice, life);
    gonePack = await item("format", "1 kg", gone, life);
    live = await item("product", "Marca viva", rice);
    livePack = await item("format", "500 g", live);
    meal = await item("recipe", "Ciotola di prova");
  });
  afterAll(() => close());

  describe("the only riga of its food", () => {
    const was = () => ({ preferredProduct: gone, preferredFormat: gonePack });
    beforeEach(() => lines(was()));

    it("is shown as the plain food, and takes a marca and its confezione", async () => {
      expect(await shown()).toEqual([rice]);
      expect(
        await saved(() => setRecipeFoodBrand(db, a, meal, rice, live, livePack)),
      ).toEqual([[10, { preferredProduct: live, preferredFormat: livePack }]]);
    });

    it("takes its stati, what it stores kept; taken off again, as it was", async () => {
      expect(
        await saved(() => setRecipeFoodPreps(db, a, today, meal, rice, ["lessato"])),
      ).toEqual([[10, { ...was(), stati: ["lessato"] }]]);
      expect(await setRecipeFoodPreps(db, a, today, meal, rice, ["lessato"])).toBe(true);
      expect(await setRecipeFoodPreps(db, a, today, meal, rice, [])).toBe(true);
      expect(await stored()).toEqual([[10, was()]]);
    });

    it("takes a quantity, and goes out", async () => {
      expect(await saved(() => setRecipeFood(db, a, meal, rice, 25))).toEqual([
        [25, was()],
      ]);
      expect(await saved(() => setRecipeFood(db, a, meal, rice, null))).toEqual([]);
    });
  });

  it("beside a riga with no marca: that one is changed, wherever it stands; once it has a marca, the other", async () => {
    const g = () => ({ preferredProduct: gone });
    for (const goneFirst of [true, false]) {
      const two = goneFirst ? [g(), {}] : [{}, g()];
      const plain = goneFirst ? 1 : 0;
      await lines(...two);
      expect(await shown()).toEqual([rice, rice]);
      const q = (i: number) => 10 * (i + 1);
      const but = (row: unknown) => two.map((d, i) => (i === plain ? row : [q(i), d]));
      expect(
        await saved(() => setRecipeFoodPreps(db, a, today, meal, rice, ["lessato"])),
      ).toEqual(but([q(plain), { stati: ["lessato"] }]));
      expect(await saved(() => setRecipeFood(db, a, meal, rice, 99))).toEqual(
        but([99, {}]),
      );
      expect(await saved(() => setRecipeFood(db, a, meal, rice, null))).toEqual([
        [q(1 - plain), g()],
      ]);
      expect(await saved(() => setRecipeFoodBrand(db, a, meal, rice, live))).toEqual(
        but([q(plain), { preferredProduct: live }]),
      );
      expect(await setRecipeFoodBrand(db, a, meal, rice, live)).toBe(true);
      // now the plain food names the gone one alone: on the same marca, one riga with both
      expect(await saved(() => setRecipeFoodBrand(db, a, meal, rice, live))).toEqual([
        [30, { preferredProduct: live }],
      ]);
    }
  });

  it("beside a riga on a live marca: each key its own riga; that marca taken off, one plain riga", async () => {
    await lines({ preferredProduct: live }, { preferredProduct: gone });
    expect(await shown()).toEqual([rice + ":" + live, rice]);
    expect(await saved(() => setRecipeFood(db, a, meal, rice, 99))).toEqual([
      [10, { preferredProduct: live }],
      [99, { preferredProduct: gone }],
    ]);
    expect(
      await saved(() => setRecipeFoodBrand(db, a, meal, rice + ":" + live, null)),
    ).toEqual([[30, { preferredProduct: gone }]]);
  });

  it("a live marca keeps its riga: the plain food names none of it; its amount typed on the food still sets it", async () => {
    await lines({ preferredProduct: live });
    expect(await setRecipeFoodBrand(db, a, meal, rice, null)).toBe(false);
    expect(await setRecipeFoodPreps(db, a, today, meal, rice, ["lessato"])).toBe(false);
    expect(await saved(() => setRecipeFood(db, a, meal, rice, 40))).toEqual([
      [40, { preferredProduct: live }],
    ]);
  });
});
