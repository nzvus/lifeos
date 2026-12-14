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

  it("an unknown cibo opens nothing", async () => {
    const { opened } = await judged("00000000-0000-0000-0000-000000000000");
    expect(opened).toBeNull();
  });
});
