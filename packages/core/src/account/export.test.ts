import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { exportAll } from "./export";

describe("the export (DT-40)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    await db.insert(s.catalogItems).values([
      { userId: a.id, catalog: "food", name: "Avena" },
      { userId: b.id, catalog: "food", name: "Riso" },
    ]);
  });
  afterAll(() => close());

  it("holds the owner's rows only, every table named", async () => {
    const out = await exportAll(db, a, new Date("2026-10-17T20:00:00Z"));
    expect(out.format).toBe("lifeos-v2-export");
    expect(out.tables.catalog_items.map((r) => (r as { name: string }).name)).toEqual([
      "Avena",
    ]);
    expect(Object.keys(out.tables)).toContain("training_sets");
  });

  it("is one moment: a session saved while it is read is in it whole or not at all (backup-2)", async () => {
    const t = await createTestDb({ reads: "plain" });
    const its = t.db as unknown as Db;
    const c = ownerFromVerifiedSession(await createTestUser(t.db, "c@example.test"));
    const [item] = await its
      .insert(s.catalogItems)
      .values({ userId: c.id, catalog: "exercise", name: "Squat" })
      .returning();
    const save = async () => {
      const [session] = await its
        .insert(s.entries)
        .values({
          userId: c.id,
          kind: "exercise",
          day: "2026-06-11",
          itemId: item!.id,
          status: "done",
        })
        .returning();
      await its
        .insert(s.trainingSets)
        .values({ userId: c.id, entryId: session!.id, position: 0, reps: 5 } as never);
    };
    // the save lands after `entries` is read and before `training_sets` is
    const query = t.client.query.bind(t.client);
    let saved = false;
    t.client.query = (async (...args: Parameters<typeof query>) => {
      if (!saved && args[0].includes('from "training_sets"')) {
        saved = true;
        await save();
      }
      return query(...args);
    }) as typeof t.client.query;
    const transaction = vi.spyOn(its, "transaction");
    const out = await exportAll(its, c, new Date("2026-06-11T20:00:00Z"));
    expect(out.tables.training_sets).toHaveLength(out.tables.entries.length);
    // PGlite has one connection, so nothing lands inside a transaction: the level is what holds
    // it on the server
    expect(transaction).toHaveBeenCalledWith(expect.anything(), {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    });
    await t.close();
  });
});
