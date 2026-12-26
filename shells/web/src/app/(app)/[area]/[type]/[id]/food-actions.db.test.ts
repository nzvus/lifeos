// W-201: the screens that make a confezione name it by its weight, never «confezione» — the real
// actions on real tables, Open Food Facts answered by the test.
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { createProduct, readFoodByBarcode } from "@lifeos/core/food/edit";
import type { OffPrefill } from "@lifeos/core/food/off";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { act } from "@lifeos/core/verbs";
import { ownerTables } from "@lifeos/core/verbs/property";
import { revertToken } from "@/app/_server/undo";
import { food as W } from "@/i18n/food";
import {
  addBrandFromCode,
  addPack,
  estimateSet,
  newFoodFromCode,
  offerFromCode,
  packPrice,
  saveFood,
  saveProduct,
  setPack,
} from "./food-actions";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown; off?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error("redirect " + to);
  },
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "a-secret-only-for-this-test-0123456789" }),
}));
vi.mock("@/app/_server/openfoodfacts", () => ({
  fetchOff: async () => ({ status: "found", prefill: state.off }),
}));

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let soup: string;

const off = (over: Partial<OffPrefill>) => {
  state.off = {
    barcode: "",
    name: "Zuppa",
    description: "",
    unit: "g",
    kcal: "50",
    protein: "2",
    carbs: "8",
    sugars: "3",
    fat: "1",
    saturatedFat: "0.2",
    fibre: "1",
    salt: "0.7",
    packageSize: "",
    nova: "",
    extras: {},
    ...over,
  };
};
const form = (of: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(of)) f.set(k, v);
  return f;
};
const START = { errors: {}, values: {}, n: 0 };
const named = async (catalog: string, name: string) =>
  (
    await db
      .select({ id: s.catalogItems.id })
      .from(s.catalogItems)
      .where(and(eq(s.catalogItems.catalog, catalog), eq(s.catalogItems.name, name)))
  )[0]?.id;
/** The names of every live pack, as shown (a plain space). */
const packs = async () =>
  (
    await db
      .select({ name: s.catalogItems.name })
      .from(s.catalogItems)
      .where(and(eq(s.catalogItems.catalog, "format"), isNull(s.catalogItems.deletedAt)))
  )
    .map((r) => r.name.replace(/\s/g, " "))
    .sort();

beforeAll(async () => {
  const t = await createTestDb();
  db = state.db = t.db as unknown as Db;
  close = t.close;
  a = state.owner = ownerFromVerifiedSession(
    await createTestUser(t.db, "a@example.test"),
  );
  [{ id: soup }] = (await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "food", name: "Zuppa finta" })
    .returning({ id: s.catalogItems.id })) as [{ id: string }];
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: soup, field: "unit", text: "g" });
});
afterAll(() => close());

describe("a confezione made on a screen (W-201, FD-03)", () => {
  it("a code whose size Open Food Facts does not give stays on the new marca", async () => {
    off({ description: "Finta" });
    expect(await addBrandFromCode(soup, "40170725")).toMatchObject({ ok: true });
    expect(await readFoodByBarcode(db, a, "40170725")).toBe(soup);
    expect(await packs()).toEqual([]);
    // the marca is there: a second code with no size asks for the size, and writes nothing
    expect(await addBrandFromCode(soup, "96385074")).toEqual({
      ok: false,
      say: W.brands.packBad,
    });
    expect(await offerFromCode(soup, "96385074", [])).toEqual({ say: W.brands.packBad });
    expect(await readFoodByBarcode(db, a, "96385074")).toBeNull();
  });

  it("with its size, the pack is its weight and holds the code", async () => {
    off({ description: "Finta", packageSize: "400" });
    expect(await addBrandFromCode(soup, "96385074")).toMatchObject({ ok: true });
    expect(await packs()).toEqual(["400 g"]);
    expect(await readFoodByBarcode(db, a, "96385074")).toBe(soup);
  });

  it("door-3: a pack there already takes the code when it has none, never over another", async () => {
    const codes = async () =>
      (
        await db
          .select({ name: s.catalogItems.name, code: s.catalogValues.text })
          .from(s.catalogValues)
          .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogValues.itemId))
          .where(
            and(
              eq(s.catalogValues.field, "barcode"),
              eq(s.catalogItems.catalog, "format"),
            ),
          )
      ).map((r) => [r.name.replace(/\s/g, " "), r.code]);
    const was = await codes();
    off({ description: "Scaffale", packageSize: "500" });
    const brand = await createProduct(db, a, soup, "Scaffale", {});
    expect(await addPack((brand as { id: string }).id, 500, "g")).toBeNull();
    expect(await addBrandFromCode(soup, "12345670")).toEqual({
      ok: true,
      say: W.brands.code.onBrand("Scaffale"),
    });
    expect(await codes()).toEqual([...was, ["500 g", "12345670"]]);
    // another code for the same pack: the first stays, and nothing says it was added
    const no = W.brands.packTaken;
    expect(await addBrandFromCode(soup, "65833254")).toEqual({ ok: false, say: no });
    expect(await offerFromCode(soup, "65833254", [])).toEqual({ say: no });
    const typed = { name: "Scaffale", barcode: "65833254", packageSize: "500" };
    expect((await saveProduct(soup, START, form(typed))).errors).toEqual({
      packageSize: no,
    });
    expect(await codes()).toEqual([...was, ["500 g", "12345670"]]);
    await db
      .delete(s.catalogItems)
      .where(eq(s.catalogItems.parentId, (brand as { id: string }).id));
  });

  it("a new cibo from a code with no size keeps the code too", async () => {
    off({ name: "Brodo finto" });
    expect(await newFoodFromCode("20849054")).toEqual({ made: "Brodo finto" });
    expect(await readFoodByBarcode(db, a, "20849054")).toBe(
      await named("food", "Brodo finto"),
    );
    expect(await packs()).toEqual(["400 g"]);
  });

  it("a value read by a code says so; typed over, it is the user's (MOD-12)", async () => {
    const values = async (id: string) =>
      Object.fromEntries(
        (
          await db
            .select()
            .from(s.catalogValues)
            .where(and(eq(s.catalogValues.itemId, id), isNotNull(s.catalogValues.num)))
        ).map((v) => [v.field, [Number(v.num), v.source, Number(v.confidence)]]),
      );
    const by = (code: string) => (n: number) => [n, "Open Food Facts " + code, 0.8];
    off({ description: "Letta", extras: { ca: "120" } });
    expect(await addBrandFromCode(soup, "4006381333931", ["salt"])).toMatchObject({
      ok: true,
    });
    const label = { kcal: 50, protein: 2, carbs: 8, sugars: 3, fat: 1, fibre: 1 };
    const all = { ...label, saturatedFat: 0.2 };
    const read = (code: string, of: Record<string, number>) =>
      Object.fromEntries(Object.entries(of).map(([f, n]) => [f, by(code)(n)]));
    expect(await values((await named("product", "Letta"))!)).toEqual(
      read("4006381333931", all),
    );
    off({ name: "Crema letta", extras: { ca: "120" } });
    await newFoodFromCode("5901234123457");
    const cream = (await named("food", "Crema letta"))!;
    const was = read("5901234123457", { ...all, salt: 0.7, ca: 120 });
    expect(await values(cream)).toEqual(was);
    const edit = await act(db, a, "edit", "food", cream, { values: { kcal: 60 } });
    expect(edit.ok).toBe(true);
    await estimateSet(cream, "ca", 90);
    expect(await values(cream)).toEqual({
      ...was,
      kcal: [60, "typed", 1],
      ca: [90, "typed", 1],
    });
  });

  it("the forms ask the size of a code, and write nothing until it is typed", async () => {
    const bad = { packageSize: W.brands.packBad };
    const ask = { name: "Tisana", brand: "Finta", barcode: "73513537" };
    expect((await saveFood(null, START, form(ask))).errors).toEqual(bad);
    expect(await named("food", "Tisana")).toBeUndefined();
    const brand = { name: "Altra", barcode: "73513537" };
    for (const packageSize of ["", "0", "grande"])
      expect(
        (await saveProduct(soup, START, form({ ...brand, packageSize }))).errors,
      ).toEqual(bad);
    expect(await named("product", "Altra")).toBeUndefined();
    await expect(
      saveProduct(soup, START, form({ ...brand, packageSize: "1500", unit: "ml" })),
    ).rejects.toThrow("redirect");
    expect(await packs()).toEqual(["1.500 ml", "400 g"]);
    await expect(
      saveFood(null, START, form({ ...ask, barcode: "", packageSize: "12,5" })),
    ).rejects.toThrow("redirect");
    expect(await packs()).toEqual(["1.500 ml", "12,5 g", "400 g"]);
  });

  it("a size typed on a held pack, or a new one: every size from 1 g makes a name", async () => {
    const brand = (await named("product", "Altra"))!;
    for (const unit of ["g", "ml"] as const)
      for (const size of [1, 8.6, 98.6, 100, 999, 1000, 12_500, 1_000_000])
        expect(await addPack(brand, size, unit), `${size} ${unit}`).toBeNull();
    const pack = (await named("format", "999\u00a0g"))!;
    expect(await setPack(pack, 998, "g")).toMatchObject({ ok: true });
    // under half a decigram it reads «0 g»: refused in words
    expect(await setPack(pack, 0.01, "g")).toEqual({
      ok: false,
      refused: W.brands.packBad,
    });
    expect(await addPack(brand, 0.01, "g")).toBe(W.brands.packBad);
  });

  it("«Annulla» of a size gives a pack named with a word its name back too", async () => {
    const brand = (await named("product", "Altra"))!;
    const [pack] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "format", name: "grosso", parentId: brand })
      .returning({ id: s.catalogItems.id });
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: pack!.id, field: "size", num: "250" },
      { userId: a.id, itemId: pack!.id, field: "unit", text: "g" },
    ]);
    const before = await ownerTables(db, a);
    const r = await setPack(pack!.id, 300, "g");
    expect(await named("format", "300\u00a0g")).toBe(pack!.id);
    expect(await revertToken(r.ok && r.undo)).toBe(true);
    expect(await named("format", "grosso")).toBe(pack!.id);
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("«Annulla» of a price typed on a pack gives that day's rows back, both of a merge (undo-2)", async () => {
    const brand = (await named("product", "Altra"))!;
    expect(await addPack(brand, 640, "g")).toBeNull();
    const pack = (await named("format", "640\u00a0g"))!;
    expect(await packPrice(pack, 2)).not.toHaveProperty("refused");
    // two prices of one day, as a merge of two packs leaves them; one of another size
    const [day] = await db.select().from(s.priceObservations);
    await db
      .insert(s.priceObservations)
      .values({ ...day!, id: undefined, cents: 150, packageQty: "500" });
    const before = await ownerTables(db, a);
    const r = await packPrice(pack, 3.5);
    expect(await ownerTables(db, a)).not.toEqual(before);
    expect(await revertToken("undo" in r && r.undo)).toBe(true);
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("«Annulla» of a micro typed on a food gives its row back as it was (undo-2)", async () => {
    // a value with no source: a second write called it «typed»
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: soup, field: "fe", num: "1.2", confidence: "0.5" });
    const before = await ownerTables(db, a);
    const r = await estimateSet(soup, "fe", 3);
    expect(await revertToken("undo" in r && r.undo)).toBe(true);
    expect(await ownerTables(db, a)).toEqual(before);
  });
});

describe("the old form's numbers typed «1.000» (door-7)", () => {
  const values = async (name: string) =>
    Object.fromEntries(
      (
        await db
          .select({ field: s.catalogValues.field, num: s.catalogValues.num })
          .from(s.catalogValues)
          .where(eq(s.catalogValues.itemId, (await named("food", name))!))
      ).map((r) => [r.field, r.num === null ? null : Number(r.num)]),
    );
  it("a pack and a micro are thousands, a label's grams are a decimal", async () => {
    const typed = { unit: "g", brand: "Orto", packageSize: "1.230", salt: "1.250" };
    await expect(
      saveFood(
        null,
        START,
        form({ name: "Banana secca", ...typed, "x.k": "1.491", "x.zn": "1.250" }),
      ),
    ).rejects.toThrow("redirect");
    expect(await values("Banana secca")).toMatchObject({ k: 1491, zn: 1.25, salt: 1.25 });
    expect(await packs()).toContain("1.230 g");
  });
  it("kcal over what 100 g can hold are refused, never kept as 1", async () => {
    const r = await saveFood(null, START, form({ name: "Olio finto", kcal: "1.000" }));
    expect(Object.keys(r.errors)).toEqual(["kcal"]);
  });
});
