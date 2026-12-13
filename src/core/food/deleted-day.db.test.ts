/**
 * A day is drawn the same after a cibo it used is deleted from the archive (Q-466 (a), MOD-20
 * «the days keep it», ADR-0007): its riga, the cibo's name and the values a riga reads on each
 * view (micros, kinds, gruppo; memory micros-computed-on-read) all stay.
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readDay } from "../day/read";
import { readFoodEstimates } from "./catalog";
import { MICROS } from "../engines/targets";

describe("a day with its cibo deleted reads the same (Q-466 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let carrot: string;
  const DAY = "2026-12-01";

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [{ id }] = (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Carote", archivedAt: new Date() })
      .returning({ id: s.catalogItems.id })) as [{ id: string }];
    carrot = id;
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: carrot, field: MICROS[0]!, num: "835" },
      { userId: a.id, itemId: carrot, field: "group", text: "veg" },
    ]);
    const [{ id: entry }] = (await db
      .insert(s.entries)
      .values({ userId: a.id, kind: "meal", day: DAY, status: "done" })
      .returning({ id: s.entries.id })) as [{ id: string }];
    await db.insert(s.entryLines).values({
      userId: a.id,
      entryId: entry,
      position: 0,
      itemId: carrot,
      name: "Carote",
      quantity: "91",
      unit: "g",
    });
  });
  afterAll(async () => close());

  const read = async () => {
    const day = await readDay(db, a, DAY);
    const ids = day.lines.map((l) => l.itemId!).filter(Boolean);
    return {
      lines: day.lines.map((l) => [l.itemId, l.name, l.quantity]),
      items: day.items,
      drawing: day.itemValues,
      estimates: Object.fromEntries(await readFoodEstimates(db, a, ids, [])),
    };
  };

  it("its riga, name, drawing and the values read on view stay", async () => {
    const before = await read();
    expect(before.estimates[carrot]).toMatchObject({
      [MICROS[0]!]: "835.0000",
      group: "veg",
    });
    await db
      .update(s.catalogItems)
      .set({ deletedAt: new Date() })
      .where(eq(s.catalogItems.id, carrot));
    expect(await read()).toEqual(before);
  });
});
