import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import {
  addEntryLine,
  checkEntry,
  createEntry,
  readEntry,
  setEntryLineBrand,
} from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { lineOnBrand } from "./catalog";

// Q-238 (a): a timeline line on another marca and pack of its cibo, that voce only (ADR-0007)
describe("a logged line moved to a marca and a pack (Q-238 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let oats: string;
  let lidl: string;
  let pack: string;

  const item = async (catalog: string, name: string, parentId?: string) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId: parentId ?? null })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  const value = (itemId: string, field: string, num: string) =>
    db.insert(s.catalogValues).values({ userId: a.id, itemId, field, num });

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    oats = await item("food", "Fiocchi d'avena");
    await value(oats, "kcal", "370");
    await value(oats, "protein", "13");
    lidl = await item("product", "Lidl", oats);
    await value(lidl, "kcal", "372");
    pack = await item("format", "500 g", lidl);
    // the pack's own label differs on protein (FD-01); bought at 1,10 € for 500 g (FD-82)
    await value(pack, "protein", "14");
    await db.insert(s.priceObservations).values({
      userId: a.id,
      formatId: pack,
      day: "2026-11-20",
      cents: 110,
      packageQty: "500",
      unit: "g",
      source: "manual",
    });
  });
  afterAll(() => close());

  it("takes the marca's values, the pack's own label and the pack's price", async () => {
    const to = await lineOnBrand(db, a, "2026-11-30", oats + ":" + lidl, pack);
    expect(to).toMatchObject({ itemId: oats, productId: lidl, formatId: pack });
    expect(Number(to?.per100["kcal"])).toBe(372);
    expect(Number(to?.per100["protein"])).toBe(14);
    expect(Number(to?.per100["cents"])).toBe(22);
    // a pack named without its marca, or one of another marca, is refused
    expect(await lineOnBrand(db, a, "2026-11-30", oats, pack)).toBeNull();
    expect(await lineOnBrand(db, b, "2026-11-30", oats + ":" + lidl, pack)).toBeNull();
  });

  it("changes that line only; «Annulla» puts back what it was; not another's", async () => {
    const meal = checkEntry(
      kindRegistry().get("meal"),
      {
        day: "2026-11-30",
        status: "done",
        startMin: 8 * 60,
        endMin: null,
        values: { role: "breakfast" },
        note: "",
      },
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!meal.ok) throw new Error("expected a valid meal");
    const id = await createEntry(db, a, meal.entry);
    const lineId = (await addEntryLine(db, a, id, {
      itemId: oats,
      productId: null,
      name: "Fiocchi d'avena",
      quantity: "60",
      unit: "g",
      per100: { kcal: "370", protein: "13" },
    }))!;
    const to = (await lineOnBrand(db, a, "2026-11-30", oats + ":" + lidl, pack))!;
    expect(await setEntryLineBrand(db, b, id, lineId, to)).toBeUndefined();
    const was = await setEntryLineBrand(db, a, id, lineId, to);
    expect(was).toMatchObject({ productId: null, formatId: null });
    expect(was?.per100).toEqual({ kcal: "370", protein: "13" });
    const line = async () => (await readEntry(db, a, id))!.lines[0]!;
    expect(await line()).toMatchObject({ productId: lidl, formatId: pack });
    expect(Number((await line()).quantity)).toBe(60);
    expect(Number((await line()).values["protein"])).toBe(14);
    expect(await setEntryLineBrand(db, a, id, lineId, was!)).toBeTruthy();
    expect(await line()).toMatchObject({ productId: null, formatId: null });
    expect(Number((await line()).values["protein"])).toBe(13);
    // another cibo is not a marca of this line
    expect(
      await setEntryLineBrand(db, a, id, lineId, { ...to, itemId: lidl }),
    ).toBeUndefined();
  });

  // FD-95, Q-297 (a): cooked is the cibo's state, read from its «cooked.*» values
  it("eaten cooked: the cibo's cooked values, the price over the weight, «cooked» = 1", async () => {
    const key = oats + ":" + lidl;
    // no cooked values: no cooked choice
    expect(await lineOnBrand(db, a, "2026-11-30", key, pack, true)).toBeNull();
    await value(oats, "cooked.kcal", "150");
    await value(oats, "cooked.protein", "5");
    // no ratio: the price stays missing, never the raw one (PRD-22)
    const noRatio = (await lineOnBrand(db, a, "2026-11-30", key, pack, true))!;
    expect(
      Object.fromEntries(Object.entries(noRatio.per100).map(([f, v]) => [f, Number(v)])),
    ).toEqual({ kcal: 150, protein: 5, cooked: 1 });
    await value(oats, "cookedRatio", "2.5");
    const to = (await lineOnBrand(db, a, "2026-11-30", key, pack, true))!;
    expect(to).toMatchObject({ itemId: oats, productId: lidl, formatId: pack });
    // the pack's raw label (14 g) does not apply cooked; 22 cents a 100 g raw → 8,8 cooked
    expect(Number(to.per100["protein"])).toBe(5);
    expect(Number(to.per100["cents"])).toBe(8.8);
    expect(to.per100["cooked"]).toBe("1");
    // the raw choice is as it was
    const raw = (await lineOnBrand(db, a, "2026-11-30", key, pack))!;
    expect(raw.per100["cooked"]).toBeUndefined();
    expect(Number(raw.per100["kcal"])).toBe(372);
  });
});
