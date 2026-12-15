import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readFoodChoices, readFoodFormats, readPacks } from "./catalog";
import { recorded } from "../verbs/undo";
import { revert } from "../verbs/writer";
import { keptNames, removeBrand, removePack } from "./remove";

// Q-463 (M1), PAT-13; MOD-20: one brand, one confezione — deleted when nothing names it, else archived.
describe("the bin on a marca and on a confezione (PAT-13, MOD-20)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let food: string;
  const TODAY = "2026-12-11";
  const item = async (catalog: string, name: string, parentId: string | null) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  const row = async (id: string) =>
    (await db.select().from(s.catalogItems).where(eq(s.catalogItems.id, id)))[0]!;
  const brands = async () =>
    (await readFoodChoices(db, a, TODAY)).flatMap((c) => (c.brand ? [c.brand] : []));
  const packs = async () =>
    [...(await readPacks(db, a)).values()].flat().map((p) => p.id);

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    food = await item("food", "Carote", null);
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: food, field: "kcal", num: "34" });
  });
  afterAll(() => close());

  it("a marca no riga and no price names is deleted with its confezioni, and comes back", async () => {
    const wrong = await item("product", "Ferrero", food);
    const jar = await item("format", "400 g", wrong);
    expect(await brands()).toContain("Ferrero");
    // another owner's bin finds nothing and changes nothing (per-user isolation)
    expect(await removeBrand(db, b, wrong)).toBe("gone");
    expect((await row(wrong)).deletedAt).toBeNull();

    // «Annulla» reverts what the door wrote (Q-544 (a)): `putBack` is gone
    const { value: r, changes } = await recorded(() => removeBrand(db, a, wrong));
    expect(r).toEqual({ how: "deleted", ids: [wrong, jar] });
    expect(await brands()).not.toContain("Ferrero");
    expect(await packs()).not.toContain(jar);
    expect(await removeBrand(db, a, wrong)).toBe("gone");

    if (r === "gone") throw new Error("gone");
    expect((await revert(db, b, changes)).ok).toBe(false);
    expect((await row(wrong)).deletedAt).not.toBeNull();
    expect((await revert(db, a, changes)).ok).toBe(true);
    expect(await brands()).toContain("Ferrero");
    expect(await packs()).toContain(jar);
  });

  it("a marca a logged riga names is archived: out of every choice, its row and name kept", async () => {
    const lidl = await item("product", "Lidl", food);
    const bag = await item("format", "800 g", lidl);
    const [{ id: meal }] = (await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: "2026-12-01", status: "done" })
      .returning({ id: s.entries.id })) as [{ id: string }];
    await db.insert(s.entryLines).values({
      userId: a.id,
      entryId: meal,
      position: 0,
      itemId: food,
      productId: lidl,
      formatId: bag,
      name: "Carote",
      quantity: "91",
      unit: "g",
    });
    const { value: r, changes } = await recorded(() => removeBrand(db, a, lidl));
    expect(r).toEqual({ how: "archived", ids: [lidl, bag] });
    expect(await brands()).not.toContain("Lidl");
    expect(await packs()).not.toContain(bag);
    expect(
      (await readFoodFormats(db, a, food, TODAY)).map((f) => f.productId),
    ).not.toContain(lidl);
    const kept = await row(lidl);
    expect([kept.name, kept.deletedAt]).toEqual(["Lidl", null]);
    // the line still names it
    const [line] = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, meal));
    expect([line!.productId, line!.formatId]).toEqual([lidl, bag]);
    if (r === "gone") throw new Error("gone");
    expect((await revert(db, a, changes)).ok).toBe(true);
    expect(await brands()).toContain("Lidl");
  });

  it("a confezione with a price is archived, one with nothing is deleted", async () => {
    const brand = await item("product", "Barilla", food);
    const priced = await item("format", "1.250 g", brand);
    const bare = await item("format", "500 g", brand);
    await db.insert(s.priceObservations).values({
      userId: a.id,
      formatId: priced,
      day: "2026-12-01",
      cents: 119,
      packageQty: "1250",
      unit: "g",
      source: "manual",
    });
    expect(await removePack(db, b, bare)).toBe("gone");
    expect(await removePack(db, a, priced)).toEqual({ how: "archived", ids: [priced] });
    expect(await removePack(db, a, bare)).toEqual({ how: "deleted", ids: [bare] });
    expect(await packs()).not.toEqual(expect.arrayContaining([priced, bare]));
    // the brand itself stays
    expect(await brands()).toContain("Barilla");
    expect((await row(priced)).archivedAt).not.toBeNull();
    expect((await row(bare)).deletedAt).not.toBeNull();
    // a day's line still reads their names (MOD-20 «the days keep it»); never another owner's
    expect(await keptNames(db, a, [priced, bare, food])).toEqual(
      new Map([
        [priced, "1.250 g"],
        [bare, "500 g"],
      ]),
    );
    expect((await keptNames(db, b, [priced, bare])).size).toBe(0);
  });
});
