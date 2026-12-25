import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readExercises } from "../training";
import { mergeItems, mergePreview } from "./merge";

describe("«Unisci» (capture.md §4, data-repair R5)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const item = async (o: Owner, name: string, catalog = "exercise") =>
    (
      (await db
        .insert(s.catalogItems)
        .values({ userId: o.id, catalog, name })
        .returning({ id: s.catalogItems.id })) as [{ id: string }]
    )[0].id;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("Run into Corsa: its sessions move, the guide comes along, «Run» stays as an alias", async () => {
    const italianRun = await item(a, "Corsa");
    const run = await item(a, "Run");
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: italianRun, field: "pattern", text: "run" },
      { userId: a.id, itemId: run, field: "pattern", text: "run" },
      { userId: a.id, itemId: run, field: "guide", text: "Passo regolare." },
    ]);
    const sessions = await db
      .insert(s.entries)
      .values(
        ["2026-10-20", "2026-10-22"].map((day) => ({
          userId: a.id,
          kind: "session_exercise",
          day,
          status: "done" as const,
          itemId: run,
        })),
      )
      .returning({ id: s.entries.id });

    expect(await mergePreview(db, a, run)).toEqual({ entries: 2, lines: 0, plans: 0 });
    const r = await mergeItems(db, a, italianRun, run);
    expect(r?.moved.entries).toBe(2);

    const moved = await db
      .select()
      .from(s.entries)
      .where(eq(s.entries.id, sessions[0]!.id));
    expect(moved[0]!.itemId).toBe(italianRun);
    const values = Object.fromEntries(
      (
        await db
          .select()
          .from(s.catalogValues)
          .where(eq(s.catalogValues.itemId, italianRun))
      ).map((v) => [v.field, v.text]),
    );
    expect(values).toEqual({ pattern: "run", guide: "Passo regolare.", aliases: "Run" });
    const gone = (
      await db.select().from(s.catalogItems).where(eq(s.catalogItems.id, run))
    )[0]!;
    expect(gone.archivedAt).not.toBeNull();
    const list = await readExercises(db, a);
    expect(list.find((e) => e.id === italianRun)?.aliases).toEqual(["Run"]);
    expect(list.some((e) => e.id === run)).toBe(false);
    expect(gone.deletedAt).toBeNull();
  });

  // F5 of the study 2026-12-25-one-food: numbers no reader shows would come back with a food less
  it("a typed pasto into one of foods: none of its numbers stays on it (W-56)", async () => {
    const [soup, typed, rice] = [
      await item(a, "Zuppa", "recipe"),
      await item(a, "Zuppa fuori", "recipe"),
      await item(a, "Riso", "food"),
    ];
    await db.insert(s.catalogParts).values({
      ...{ userId: a.id, itemId: soup, position: 0 },
      ...{ partItemId: rice, quantity: "80", unit: "g" },
    });
    const own = { kcal: "500", vitC: "20", cents: "900", fibre_pectin: "1" };
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: typed, field: "estimate", bool: true },
      ...Object.entries(own).map(([field, num]) => ({
        ...{ userId: a.id, itemId: typed, field, num },
      })),
    ]);
    const fieldsOf = async (id: string) =>
      (await db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, id)))
        .map((v) => v.field)
        .sort();
    expect(await mergeItems(db, a, soup, typed)).not.toBeNull();
    expect(await fieldsOf(soup)).toEqual(["aliases"]);
    // nothing is lost: the one gone, archived, still has them
    expect(await fieldsOf(typed)).toEqual(
      ["estimate", "mergedInto", ...Object.keys(own)].sort(),
    );
  });

  it("never across catalogs, owners, or an item into itself", async () => {
    const x = await item(a, "Tapis roulant");
    const food = await item(a, "Avena", "food");
    const other = await item(b, "Treadmill");
    expect(await mergeItems(db, a, x, food)).toBeNull();
    expect(await mergeItems(db, a, x, other)).toBeNull();
    expect(await mergeItems(db, a, x, x)).toBeNull();
  });
});
