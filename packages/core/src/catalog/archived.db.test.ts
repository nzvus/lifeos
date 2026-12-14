import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readArchived } from "./archived";
import { mergeItems } from "./merge";

describe("the archived, reached in the Elenco (Q-465 (D1), MOD-20)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const mk = async (o: Owner, catalog: string, name: string, archived = false) =>
    (
      await db
        .insert(s.catalogItems)
        .values({
          userId: o.id,
          catalog,
          name,
          ...(archived ? { archivedAt: new Date() } : {}),
        })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("each archived thing with its uses; not the live, the deleted, the merged, nor another's", async () => {
    const kale = await mk(a, "food", "Cavolo nero", true);
    await mk(a, "food", "Carote");
    const gone = await mk(a, "food", "Tofu", true);
    await db
      .update(s.catalogItems)
      .set({ deletedAt: new Date() })
      .where(eq(s.catalogItems.id, gone));
    // merged: archived with mergedInto, it lives on in the one kept
    const run = await mk(a, "exercise", "Run");
    const italianRun = await mk(a, "exercise", "Corsa");
    await mergeItems(db, a, italianRun, run);
    const [ran] = await db
      .select()
      .from(s.catalogItems)
      .where(eq(s.catalogItems.id, run));
    expect(ran!.archivedAt).not.toBeNull();
    const soup = await mk(a, "recipe", "Zuppa", true);
    await mk(b, "food", "Cavolo nero di b", true);
    const [day] = await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: "2026-11-05", status: "done" })
      .returning({ id: s.entries.id });
    await db.insert(s.entryLines).values([
      {
        userId: a.id,
        entryId: day!.id,
        position: 0,
        itemId: kale,
        name: "Cavolo nero",
        quantity: "50",
        unit: "g",
      },
      {
        userId: a.id,
        entryId: day!.id,
        position: 1,
        itemId: kale,
        name: "Cavolo nero",
        quantity: "20",
        unit: "g",
      },
    ]);
    expect(await readArchived(db, a, ["food", "recipe", "exercise"])).toEqual([
      { id: kale, catalog: "food", name: "Cavolo nero", uses: 2 },
      { id: soup, catalog: "recipe", name: "Zuppa", uses: 0 },
    ]);
    expect(await readArchived(db, a, ["exercise"])).toEqual([]);
  });
});
