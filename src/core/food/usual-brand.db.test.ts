import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addEntryLine, checkEntry, createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { logThing, type LogContext } from "../things/log";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { newLineQty, usualQty } from "./choices";
import { createRecipe, setRecipeFood } from "./recipes";
import { onUsualBrand, readPackUses, readUsualBrand } from "./usual-brand";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const today = "2026-11-30";

// Q-302 (a): a new riga and a pasto's new ingredient start on the marca · confezione he uses most
describe("a new line on his usual marca · confezione (Q-302 (a), PAT-111, MOD-51)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let oats: string;
  let lidl: string;
  let conad: string;
  let small: string;
  let big: string;
  let water: string;

  const item = async (catalog: string, name: string, parentId?: string) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId: parentId ?? null })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  const value = (itemId: string, field: string, num: string) =>
    db.insert(s.catalogValues).values({ userId: a.id, itemId, field, num });
  const meal = async (
    day: string,
    lines: { productId: string | null; formatId?: string; quantity: string }[],
  ) => {
    const m = checkEntry(
      kindRegistry().get("meal"),
      {
        day,
        status: "done",
        startMin: 8 * 60,
        endMin: null,
        values: { role: "breakfast" },
        note: "",
      },
      clock,
    );
    if (!m.ok) throw new Error("expected a valid meal");
    const id = await createEntry(db, a, m.entry);
    for (const l of lines)
      await addEntryLine(db, a, id, {
        itemId: oats,
        name: "Fiocchi d'avena",
        unit: "g",
        per100: { kcal: "370" },
        ...l,
      });
    return id;
  };
  const linesOf = (id: string) =>
    db.select().from(s.entryLines).where(eq(s.entryLines.entryId, id));
  const ctx = async (): Promise<LogContext> => {
    const choices = await readFoodChoices(db, a, today);
    return {
      clock,
      now: new Date("2026-11-30T09:00:00Z"),
      today,
      choices,
      recipes: await readRecipeChoices(db, a, today, choices),
    };
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    oats = await item("food", "Fiocchi d'avena");
    await value(oats, "kcal", "370");
    conad = await item("product", "Conad", oats);
    await value(conad, "kcal", "365");
    lidl = await item("product", "Lidl", oats);
    await value(lidl, "kcal", "372");
    small = await item("format", "500 g", lidl);
    big = await item("format", "1 kg", lidl);
    // the big pack's own label (FD-01) and its price: 2,00 € a kilo (FD-82)
    await value(big, "protein", "14");
    await db.insert(s.priceObservations).values({
      userId: a.id,
      formatId: big,
      day: "2026-11-20",
      cents: 200,
      packageQty: "1000",
      unit: "g",
      source: "manual",
    });
    water = await item("food", "Acqua del rubinetto");
    await value(water, "kcal", "0");
    // his log: Lidl three times (the kilo twice), Conad once, once with no marca
    await meal("2026-11-25", [{ productId: lidl, formatId: big, quantity: "60" }]);
    await meal("2026-11-26", [{ productId: lidl, formatId: big, quantity: "60" }]);
    await meal("2026-11-27", [{ productId: lidl, formatId: small, quantity: "60" }]);
    await meal("2026-11-28", [{ productId: conad, quantity: "40" }]);
    await meal("2026-11-20", [{ productId: null, quantity: "100" }]);
  });
  afterAll(() => close());

  it("counts each pack's lines; another's are not his", async () => {
    const used = await readPackUses(db, a, today);
    expect(used.get(big)).toEqual({ uses: 2, all: 2 });
    expect(used.get(small)).toEqual({ uses: 1, all: 1 });
    expect((await readPackUses(db, b, today)).size).toBe(0);
    expect(await readUsualBrand(db, b, today, oats)).toBeNull();
  });

  it("a cibo's «Di solito» reads all its lines, whatever their marca", async () => {
    const c = (await readFoodChoices(db, a, today)).find((x) => x.key === oats)!;
    // the last five lines: 40, 60, 60, 60, 100 → 60; its own no-marca line alone said 100
    expect(usualQty(c)?.value).toBe(60);
    // its own count stays its own: the Elenco adds the marche's to it
    expect(c.uses).toBe(1);
  });

  it("a cibo alone lands on the marca and pack he uses most, with the pack's label and price", async () => {
    const got = await logThing(
      db,
      a,
      { key: "item:" + oats, day: today, minute: null },
      await ctx(),
    );
    if (!got.ok) throw new Error(got.refused);
    const [l] = await linesOf(got.id);
    expect([l!.productId, l!.formatId, Number(l!.quantity)]).toEqual([lidl, big, 60]);
    const vals = await db
      .select()
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.lineId, l!.id));
    const num = (f: string) => Number(vals.find((v) => v.field === f)?.num);
    expect(num("kcal")).toBe(372);
    expect(num("protein")).toBe(14);
    expect(num("cents")).toBe(20);
  });

  it("a line that names its marca keeps it and takes its pack; no marca: left alone", async () => {
    const choices = await readFoodChoices(db, a, today);
    const line = (itemId: string, productId: string | null) => ({
      itemId,
      productId,
      name: "x",
      quantity: "50",
      unit: "g",
      per100: { kcal: "1" },
    });
    const [onConad, tap, estimate] = await onUsualBrand(
      db,
      a,
      today,
      [line(oats, conad), line(water, null), { ...line(oats, null), itemId: null }],
      choices,
    );
    expect([
      onConad!.productId,
      onConad!.formatId,
      Number(onConad!.per100["kcal"]),
    ]).toEqual([conad, null, 365]);
    expect(tap).toEqual(line(water, null));
    expect(estimate!.per100).toEqual({ kcal: "1" });
  });

  // W-153 (1): a cibo added to a pasto was always 100 g
  it("a pasto's new riga starts at his «Di solito», not at 100 g (MOD-51, PAT-107)", async () => {
    const foods = await readFoodChoices(db, a, today);
    expect(newLineQty(foods, oats)).toBe(60);
    // a marca with no standard of its own: its cibo's
    const none = foods.map((f) =>
      f.key === oats ? f : { ...f, recent: [], lastQty: null },
    );
    expect(newLineQty(none, oats + ":" + conad)).toBe(60);
    // a cibo no longer there: the type's default
    expect(newLineQty(foods, "gone")).toBe(100);
    const mealItem = await createRecipe(db, a, "Overnight", []);
    expect(await setRecipeFood(db, a, mealItem, oats, newLineQty(foods, oats))).toBe(
      true,
    );
    const [part] = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, mealItem));
    expect(Number(part!.quantity)).toBe(60);
  });

  it("a pasto's new ingredient starts on it; logged, its righe carry the pasto's pack", async () => {
    const mealItem = await createRecipe(db, a, "Porridge", []);
    const usual = (food: string, product?: string) =>
      readUsualBrand(db, a, today, food, product);
    expect(await setRecipeFood(db, a, mealItem, oats, 80, usual)).toBe(true);
    const [part] = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, mealItem));
    expect(part!.defaults).toEqual({ preferredProduct: lidl, preferredFormat: big });
    // he moves the ingredient to the small pack: his pick, kept when the pasto is logged
    await db
      .update(s.catalogParts)
      .set({ defaults: { preferredProduct: lidl, preferredFormat: small } })
      .where(eq(s.catalogParts.itemId, mealItem));
    const got = await logThing(
      db,
      a,
      { key: "item:" + mealItem, day: today, minute: null },
      await ctx(),
    );
    if (!got.ok) throw new Error(got.refused);
    const [l] = await linesOf(got.id);
    expect([l!.productId, l!.formatId, Number(l!.quantity)]).toEqual([lidl, small, 80]);
  });
});
