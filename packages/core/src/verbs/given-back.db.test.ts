// A deleted thing given back whose name was taken meanwhile is refused as any name there already, and
// nothing of it is written (W-286, MOD-20): every type, and a food with its marche. And a marca or a
// confezione that a day's line or a price names is used: «Elimina» offers its archive, as its bin does.
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { removeBrand, removePack } from "../food/remove";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { CATALOG_TYPES } from "../kinds/catalog";
import { act } from "./index";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "back@example.test"));
});
afterEach(() => close());

const make = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  return r!.id;
};
const all = async () => {
  const rows = await db.select().from(s.catalogItems);
  return rows.sort((x, y) => x.id.localeCompare(y.id));
};
/** Given back: refused, every row as it was. */
const taken = async (type: string, id: string) => {
  const before = await all();
  expect(await act(db, a, "restore", type, id, {})).toEqual({
    ...{ ok: false, refused: "name_taken" },
  });
  expect(await all()).toEqual(before);
};

const TYPES = CATALOG_TYPES.flatMap(({ key, verbs, storage }) =>
  storage.table === "catalog_items" && verbs.includes("delete")
    ? [{ key, ...storage }]
    : [],
);
it.each(TYPES)("$key: its name taken, refused; freed, it comes back", async (t) => {
  const mine = async (name: string) => {
    const id = await make(t.catalog, name);
    if (t.flag)
      await db
        .insert(s.catalogValues)
        .values({ userId: a.id, itemId: id, field: t.flag, bool: true });
    return id;
  };
  const id = await mine("Uno");
  expect(await act(db, a, "delete", t.key, id, {})).toMatchObject({ ok: true });
  const other = await mine("uno");
  await taken(t.key, id);
  // one in the archive has its name too
  const put = (set: object) =>
    db.update(s.catalogItems).set(set).where(eq(s.catalogItems.id, other));
  await put({ archivedAt: new Date() });
  await taken(t.key, id);
  await put({ deletedAt: new Date() });
  expect(await act(db, a, "restore", t.key, id, {})).toMatchObject({ ok: true });
});

it("a food with its marche: its name or one of theirs taken, none comes back", async () => {
  const food = await make("food", "Kiwi");
  const brand = await make("product", "Lidl", food);
  await make("format", "500 g", brand);
  await act(db, a, "archive", "food", food, {});
  expect(await act(db, a, "delete", "food", food, {})).toMatchObject({ ok: true });
  const named = await make("food", "Kiwi");
  await taken("food", food);
  await db.delete(s.catalogItems).where(eq(s.catalogItems.id, named));
  const twin = await make("product", "LIDL", food);
  await taken("food", food);
  await db.delete(s.catalogItems).where(eq(s.catalogItems.id, twin));
  // the same name under another food is no matter
  await make("product", "Lidl", await make("food", "Mela"));
  expect(await act(db, a, "restore", "food", food, {})).toMatchObject({ ok: true });
  expect((await all()).filter((r) => r.deletedAt)).toEqual([]);
});

describe("«Elimina» on a marca or a confezione, in use or not as its bin says", () => {
  const line = async (names: object) => {
    const [e] = await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: "2026-12-20", status: "done" })
      .returning({ id: s.entries.id });
    const at = { userId: a.id, entryId: e!.id, position: 0, name: "Kiwi" };
    await db.insert(s.entryLines).values({ ...at, quantity: "100", unit: "g", ...names });
  };
  const USED: Record<string, (brand: string, pack: string) => Promise<unknown>> = {
    "a line of the marca": (productId) => line({ productId }),
    "a line of the confezione": (productId, formatId) => line({ productId, formatId }),
    "a price": (_, formatId) =>
      db.insert(s.priceObservations).values({
        ...{ userId: a.id, formatId, day: "2026-12-20", cents: 199 },
        ...{ packageQty: "500", unit: "g", source: "manual" },
      }),
    nothing: async () => {},
  };
  it.each(Object.entries(USED))("%s", async (how, use) => {
    const food = await make("food", "Kiwi");
    const brand = await make("product", "Lidl", food);
    const pack = await make("format", "500 g", brand);
    await use(brand, pack);
    const no = { ok: false, refused: "in_use", offer: "archive" };
    const ofPack = ["a line of the confezione", "a price"].includes(how);
    const did = await act(db, a, "delete", "format", pack, {});
    expect(did).toMatchObject(ofPack ? no : { ok: true });
    if (ofPack) expect(await removePack(db, a, pack)).toMatchObject({ how: "archived" });
    const ofBrand = await act(db, a, "delete", "product", brand, {});
    expect(ofBrand).toMatchObject(how === "nothing" ? { ok: true } : no);
    if (how === "a line of the marca")
      expect(await removeBrand(db, a, brand)).toMatchObject({ how: "archived" });
  });
});
