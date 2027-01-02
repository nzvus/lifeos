import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readFoodChoices, readFoodFormats, readPacks } from "./catalog";
import {
  createFormat,
  createProduct,
  joinPack,
  packMade,
  readFoodByBarcode,
  setPackPrice,
  setPackSize,
  setPackSizeVerb,
} from "./edit";
import { act } from "../verbs";
import { run } from "../verbs/door";
import { revert } from "../verbs/writer";

// objects.md §8 test 4: his Gnocchi Grandma Mia, two formats, two prices per kg.
describe("a food's formats and their price per kg (ADR-0055, ADR-0060)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let food: string;
  const item = async (catalog: string, name: string, parentId: string | null) =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    food = await item("food", "Gnocchi di patate", null);
    const brand = await item("product", "Nonna Mia", food);
    const big = await item("format", "gnocchi", brand);
    const small = await item("format", "gnocchetti", brand);
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: food, field: "kcal", num: "150" },
      { userId: a.id, itemId: big, field: "size", num: "1000" },
      { userId: a.id, itemId: small, field: "size", num: "500" },
    ]);
    await db.insert(s.priceObservations).values([
      {
        userId: a.id,
        formatId: big,
        day: "2026-10-20",
        cents: 100,
        packageQty: "1000",
        unit: "g",
        source: "manual",
      },
      {
        userId: a.id,
        formatId: small,
        day: "2026-10-20",
        cents: 80,
        packageQty: "500",
        unit: "g",
        source: "manual",
      },
    ]);
  });
  afterAll(() => close());

  it("each format at its own €/kg, the brand at their median, the food at its brand", async () => {
    const formats = await readFoodFormats(db, a, food, "2026-11-03");
    expect(
      formats.map((f) => [f.name, Number(f.size), Number(f.centsPer100) / 10]),
    ).toEqual(
      expect.arrayContaining([
        ["gnocchi", 1000, 1],
        ["gnocchetti", 500, 1.6],
      ]),
    );
    const choices = await readFoodChoices(db, a, "2026-11-03");
    const brand = choices.find((c) => c.brand === "Nonna Mia")!;
    expect(Number(brand.per100["cents"]) / 10).toBe(1.3);
    const generic = choices.find((c) => c.key === food)!;
    expect(Number(generic.per100["cents"]) / 10).toBe(1.3);
    expect(generic.per100["kcal"]).toBe("150.0000");
  });

  it("every marca's packs in one read, by its product (his §217)", async () => {
    const formats = await readFoodFormats(db, a, food, "2026-11-03");
    const packs = await readPacks(db, a);
    expect(packs.get(formats[0]!.productId)?.map((p) => [p.name, p.size])).toEqual(
      expect.arrayContaining([
        ["gnocchi", 1000],
        ["gnocchetti", 500],
      ]),
    );
    // another owner's packs are never read
    expect([
      ...(
        await readPacks(db, { id: "00000000-0000-0000-0000-000000000000" } as never)
      ).keys(),
    ]).toEqual([]);
  });

  it("a marca's price comes from its packs' purchases; typed on it, it counts only with none (his Q-52 (a), was §221)", async () => {
    const before = (await readFoodChoices(db, a, "2026-11-03")).find(
      (c) => c.brand === "Nonna Mia",
    )!;
    await db.insert(s.catalogValues).values({
      userId: a.id,
      itemId: before.productId!,
      field: "cents",
      num: "25",
    });
    const after = (await readFoodChoices(db, a, "2026-11-03")).find(
      (c) => c.brand === "Nonna Mia",
    )!;
    // its packs have purchases: they win over the typed 25
    expect(after.per100["cents"]).toBe(before.per100["cents"]);
    expect(after.ownPrice).toBe(true);
    await db.delete(s.catalogValues).where(eq(s.catalogValues.field, "cents"));
  });

  it("a pack's price typed in place is a purchase today; again the same day replaces it (his Q-52 (a))", async () => {
    const [packs] = [...(await readPacks(db, a, "2026-11-26")).values()];
    const pack = packs!.find((p) => p.size)!;
    expect(await setPackPrice(db, a, pack.id, 300, "2026-11-26")).toEqual({
      before: null,
    });
    expect(await setPackPrice(db, a, pack.id, 350, "2026-11-26")).toEqual({
      before: 300,
    });
    const now = [...(await readPacks(db, a, "2026-11-26")).values()]
      .flat()
      .find((p) => p.id === pack.id)!;
    expect(now.cents).toBe(350);
    const other = { id: "00000000-0000-0000-0000-000000000000" } as never;
    expect(await setPackPrice(db, other, pack.id, 1, "2026-11-26")).toBe("gone");
    // 0 takes the typed one out
    expect(await setPackPrice(db, a, pack.id, 0, "2026-11-26")).toEqual({ before: 350 });
  });

  it("a pack's size changed in place renames it (his §221); another owner's never", async () => {
    const [first] = (await readPacks(db, a)).values().next().value!;
    expect(await setPackSize(db, a, first!.id, "750", "750 g")).toBe(true);
    const again = [...(await readPacks(db, a)).values()]
      .flat()
      .find((p) => p.id === first!.id)!;
    expect([again.name, again.size]).toEqual(["750 g", 750]);
    const other = { id: "00000000-0000-0000-0000-000000000000" } as never;
    expect(await setPackSize(db, other, first!.id, "1", "1 g")).toBe(false);
    await setPackSize(db, a, first!.id, String(first!.size), first!.name);
  });

  it("a new pack's name is a weight, never a word (W-201)", async () => {
    const brand = await item("product", "Finta", food);
    const pack = { unit: "g" as const, size: "500", barcode: null };
    for (const name of ["confezione", "gnocchi", "500 g grosso", "500", "0 g"])
      expect(await createFormat(db, a, brand, { ...pack, name })).toBe("name");
    expect((await readPacks(db, a)).get(brand)).toBeUndefined();
    const made = await createFormat(db, a, brand, { ...pack, name: "500\u00a0g" });
    expect(packMade(made)).toBe(true);
    expect(await setPackSize(db, a, made!, "750", "grosso")).toBe("name");
    expect((await readPacks(db, a)).get(brand)).toMatchObject([
      { name: "500\u00a0g", size: 500 },
    ]);
  });

  it("the one door for any type refuses a word too (W-201)", async () => {
    const brand = await item("product", "Finta ancora", food);
    const make = (name: string) =>
      act(db, a, "create", "format", null, { name, parentId: brand, values: {} });
    expect(await make("confezione")).toMatchObject({ ok: false });
    expect(await make("400 g")).toMatchObject({ ok: true });
    const [pack] = (await readPacks(db, a)).get(brand)!;
    const rename = (name: string) => act(db, a, "edit", "format", pack!.id, { name });
    expect(await rename("grosso")).toMatchObject({ ok: false });
    expect(await rename("450 g")).toMatchObject({ ok: true });
  });

  it("a pack named with a word before stays whole: its price, its size, its undo (W-201)", async () => {
    const brand = await item("product", "Finta vecchia", food);
    const id = await item("format", "grosso", brand);
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: id, field: "size", num: "1000" });
    const held = async () => (await readPacks(db, a)).get(brand)?.[0];
    expect(await setPackPrice(db, a, id, 90, "2026-11-20")).toEqual({ before: null });
    expect(await held()).toMatchObject({ name: "grosso", size: 1000 });
    // its own name again passes; another word does not
    expect(await setPackSize(db, a, id, "900", "grosso")).toBe(true);
    expect(await setPackSize(db, a, id, "900", "fino")).toBe("name");
    expect(await held()).toMatchObject({ name: "grosso", size: 900 });
    // its label edited with no name, then renamed by its size, then put back as it was
    expect(await act(db, a, "edit", "format", id, { values: { salt: 1 } })).toMatchObject(
      {
        ok: true,
      },
    );
    const named = await run(db, a, setPackSizeVerb, {
      formatId: id,
      size: "750",
      name: "750 g",
    });
    expect(await held()).toMatchObject({ name: "750 g", size: 750 });
    expect(await revert(db, a, named.ok ? named.changes : [])).toEqual({ ok: true });
    expect(await held()).toMatchObject({ name: "grosso", size: 900 });
  });

  it("a code with no size is kept on its new brand, and a scan finds it (W-201)", async () => {
    const made = await createProduct(
      db,
      a,
      food,
      "Finta col codice",
      {},
      undefined,
      "40170725",
    );
    expect(typeof made).toBe("object");
    expect(await readFoodByBarcode(db, a, "40170725")).toBe(food);
  });

  it("a barcode lives on its format and a scan finds the food through it (objects.md §8 test 6)", async () => {
    const [brand] = await db
      .select({ id: s.catalogItems.id })
      .from(s.catalogItems)
      .where(eq(s.catalogItems.name, "Nonna Mia"));
    const fmt = await createFormat(db, a, brand!.id, {
      name: "500 g",
      unit: "g",
      size: "500",
      barcode: "8001234567890",
    });
    expect(fmt).not.toBeNull();
    // the same size again on this brand: refused in words, never a crash (his §317)
    expect(
      await createFormat(db, a, brand!.id, {
        name: "500 g",
        unit: "g",
        size: "500",
        barcode: null,
      }),
    ).toBe("taken");
    expect(await readFoodByBarcode(db, a, "8001234567890")).toBe(food);
    expect(await readFoodByBarcode(db, a, "0000000000000")).toBeNull();
    expect(
      await createFormat(db, a, food, {
        name: "x",
        unit: "g",
        size: null,
        barcode: null,
      }),
    ).toBeNull();
  });

  it("a pack split in two is joined: the barcode onto the sized one, the sizeless one gone (FD-01, Q-99 (a))", async () => {
    const brand = await item("product", "Lidl", food);
    // made before names were weights (W-201)
    const sizeless = await item("format", "confezione", brand);
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: sizeless, field: "barcode", text: "20849054" });
    const sized = await createFormat(db, a, brand, {
      name: "750 g",
      unit: "g",
      size: "750",
      barcode: null,
    });
    const elsewhere = await item("format", "1 kg", await item("product", "Aia", food));
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: elsewhere, field: "size", num: "1000" });
    // the wrong way round, another brand's pack, another owner: refused, nothing moved
    expect(await joinPack(db, a, sized!, sizeless!)).toBe("not twins");
    expect(await joinPack(db, a, sizeless!, elsewhere)).toBe("not twins");
    const other = { id: "00000000-0000-0000-0000-000000000000" } as never;
    expect(await joinPack(db, other, sizeless!, sized!)).toBe("gone");

    expect(await joinPack(db, a, sizeless!, sized!)).toBe("joined");
    const packs = [...(await readPacks(db, a)).values()].flat();
    expect(packs.some((p) => p.id === sizeless)).toBe(false);
    const [code] = await db
      .select({ itemId: s.catalogValues.itemId })
      .from(s.catalogValues)
      .where(eq(s.catalogValues.text, "20849054"));
    expect(code!.itemId).toBe(sized);
    expect(await readFoodByBarcode(db, a, "20849054")).toBe(food);
    // a second run finds nothing to join
    expect(await joinPack(db, a, sizeless!, sized!)).toBe("gone");
  });

  it("a pack carries its barcode and its own label's numbers, not its facts (W-40; FD-01, FD-03)", async () => {
    const brand = await item("product", "Nonna Mia (W-40)", food);
    const pack = await item("format", "gnocchi (W-40)", brand);
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: pack, field: "size", num: "1000" },
      { userId: a.id, itemId: pack, field: "barcode", text: "20849054" },
      { userId: a.id, itemId: pack, field: "salt", num: "0.8" },
      { userId: a.id, itemId: pack, field: "saturatedFat", num: "0.1" },
    ]);
    const p = (await readPacks(db, a)).get(brand)![0]!;
    expect(p).toMatchObject({
      size: 1000,
      code: "20849054",
      values: { salt: 0.8, saturatedFat: 0.1 },
    });
    // its size is a fact of the pack, not a value of its label
    expect(p.values).not.toHaveProperty("size");
  });

  // Q-194 (a): a value typed with a confezione picked is its own label; null removes it
  it("a confezione's own label value is typed on it and removed again", async () => {
    const brand = await item("product", "Rana", food);
    const pack = await item("format", "da cuocere", brand);
    expect(
      await act(db, a, "edit", "format", pack, { values: { salt: 0.8 } }),
    ).toMatchObject({
      ok: true,
    });
    let own = (await readPacks(db, a)).get(brand)?.[0];
    expect(own?.values).toEqual({ salt: 0.8 });
    await act(db, a, "edit", "format", pack, { values: { salt: null } });
    own = (await readPacks(db, a)).get(brand)?.[0];
    expect(own?.values).toBeUndefined();
  });
});
