import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readClock } from "@lifeos/core/day";
import { readLibrary } from "./library-data";

// its server actions are imported, never called here
vi.mock("server-only", () => ({}));

// His W-10 (27 Nov, «l'elenco è molto lento a caricarsi»): an area's Library shows one list, so
// only that list is read and sent; the Library of every area (no `only`) still reads them all.
describe("readLibrary reads only the list shown (W-10, PAT-43)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  const today = "2026-11-27";

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [oats] = (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Fiocchi d'avena" })
      .returning({ id: s.catalogItems.id })) as [{ id: string }];
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: oats.id, field: "kcal", num: "370" });
    await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "exercise", name: "Panca piana" });
  });
  afterAll(() => close());

  const read = (only?: "foods" | "meals" | "exercises") =>
    readLibrary(db, a, today, null as never, undefined, false, false, false, only);

  it("the esercizi alone: no cibo read", async () => {
    const { lists } = await read("exercises");
    expect(lists.foods).toEqual([]);
    expect(lists.meals).toEqual([]);
    expect(lists.exercises.map((r) => r.name)).toEqual(["Panca piana"]);
  });

  it("the cibi alone: no esercizio read", async () => {
    const { lists } = await read("foods");
    expect(lists.foods.map((r) => r.name)).toEqual(["Fiocchi d'avena"]);
    expect(lists.exercises).toEqual([]);
  });

  it("every list when none is named (Oggi · Elenco)", async () => {
    const { lists } = await read();
    expect(lists.foods.length).toBe(1);
    expect(lists.exercises.length).toBe(1);
  });
  // W-10's second cut: a food's box is read when it opens, never with the list
  const judged = async (open?: string) =>
    readLibrary(
      db,
      a,
      today,
      (await readClock(db, a)).clock,
      undefined,
      true,
      false,
      false,
      "foods",
      open,
    );

  it("a shut cibo sends its strip and voto, not its box", async () => {
    const { lists, opened } = await judged();
    const oats = lists.foods[0]!;
    expect(Object.keys(oats.food ?? {})).toEqual(["strip"]);
    expect(opened).toBeNull();
  });

  it("opened, the one cibo's box: its nutrients per 100 g", async () => {
    const { lists } = await judged();
    const { opened } = await judged(lists.foods[0]!.foodId);
    expect(opened?.food.data.foods?.map((f) => [f.name, f.kcal])).toEqual([
      ["Fiocchi d'avena", 370],
    ]);
    expect(opened?.products).toEqual({});
  });

  // its kinds and micros were read from the brand, whatever its own label said (W-273 (8))
  it("a confezione's own values are drawn, each of them; the brand's elsewhere", async () => {
    const item = async (
      catalog: string,
      name: string,
      parentId: string | null,
      values: Record<string, number>,
      source = "typed",
    ) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog, name, parentId })
        .returning({ id: s.catalogItems.id });
      const rows = Object.entries(values).map(([field, n]) => ({
        ...{ userId: a.id, itemId: row!.id, field, num: String(n), source },
      }));
      await db.insert(s.catalogValues).values(rows);
      return row!.id;
    };
    const food = await item("food", "Bevanda", null, { kcal: 60, protein: 8 });
    const label = { kcal: 60, protein: 8, salt: 0.1, vitC: 5, ca: 100, protein_low: 8 };
    const brand = await item("product", "Orto", food, label, "label");
    const own = {
      size: 500,
      salt: 0.9,
      vitC: 40,
      vitD: 2,
      protein_high: 6,
      protein_low: 2,
    };
    const pack = await item("format", "500 g", brand, own);
    await item("format", "1 kg", brand, { size: 1000 });

    const { opened } = await judged(food);
    const [orto] = Object.values(opened!.products);
    const micro = (d: NonNullable<typeof orto>["data"], key: string) =>
      d.micros!.groups.flatMap((g) => g.items).find((i) => i.key === key);
    const mine = orto!.packs![pack]!.data;
    // what is stored: 40 and 2 its own, 100 the brand's; the sodium is its salt's, ÷ 2,5
    expect(["vitC", "vitD", "ca", "na"].map((k) => micro(mine, k)?.v)).toEqual([
      40, 2, 100, 360,
    ]);
    expect(["vitC", "ca", "na"].map((k) => micro(orto!.data, k)?.v)).toEqual([
      5, 100, 40,
    ]);
    expect(mine.macros.find((m) => m.key === "protein")?.parts).toEqual({
      ...{ high: 6, low: 2 },
    });
    // the brand's source is not said of the pack's own number
    expect(micro(mine, "ca")?.origin).toBe(micro(orto!.data, "ca")?.origin);
    expect(micro(mine, "vitC")?.origin).toBeUndefined();
    expect(Object.keys(orto!.packs!)).toEqual([pack]);
  });

  it("an unknown cibo opens nothing", async () => {
    const { opened } = await judged("00000000-0000-0000-0000-000000000000");
    expect(opened).toBeNull();
  });
});
