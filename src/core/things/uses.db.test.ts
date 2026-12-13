import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readUses } from "./uses";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };

describe("when each thing was logged (PAT-42, PAT-109)", () => {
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
  });
  afterAll(() => close());

  it("a voce goes to its item, its one riga's cibo, or its kind; the owner's only; a kind its tap's number", async () => {
    const [porridge, walnuts, oats] = await db
      .insert(s.catalogItems)
      .values([
        { userId: a.id, catalog: "recipe", name: "Porridge" },
        { userId: a.id, catalog: "food", name: "Noci" },
        { userId: a.id, catalog: "food", name: "Avena" },
      ])
      .returning({ id: s.catalogItems.id });
    const entry = (
      kind: string,
      at: string,
      more: Partial<typeof s.entries.$inferInsert> = {},
    ): typeof s.entries.$inferInsert => ({
      userId: a.id,
      kind,
      day: "2026-11-29",
      status: "done",
      startAt: new Date(at),
      ...more,
    });
    const [fromRecipe, alone, mixed, intake, weighIn, , steps] = await db
      .insert(s.entries)
      .values([
        entry("meal", "2026-11-29T06:30:00Z", { itemId: porridge!.id }),
        entry("meal", "2026-11-29T15:00:00Z"),
        entry("meal", "2026-11-29T12:00:00Z"),
        entry("intake", "2026-11-29T08:00:00Z"),
        entry("weigh_in", "2026-11-29T05:50:00Z"),
        entry("water", "2026-11-29T10:00:00Z", { status: "planned" }),
        entry("steps", "2026-11-29T19:00:00Z"),
      ])
      .returning({ id: s.entries.id });
    const line = (entryId: string, itemId: string, position = 0) => ({
      userId: a.id,
      entryId,
      itemId,
      position,
      name: "x",
      quantity: "10",
      unit: "g",
    });
    await db
      .insert(s.entryLines)
      .values([
        line(fromRecipe!.id, oats!.id),
        line(alone!.id, walnuts!.id),
        line(mixed!.id, walnuts!.id),
        line(mixed!.id, oats!.id, 1),
        line(intake!.id, oats!.id),
      ]);
    // the weight's kg rides along (one tap logs it again); steps is a reading, never repeated
    await db.insert(s.entryValues).values([
      { userId: a.id, entryId: weighIn!.id, field: "weightKg", num: "76.4" },
      { userId: a.id, entryId: weighIn!.id, field: "bodyFatPct", num: "18" },
      { userId: a.id, entryId: steps!.id, field: "steps", num: "9000" },
    ]);
    const uses = await readUses(db, a, "2026-11-28", "2026-11-30", clock);
    expect(uses.sort((x, y) => x.minute - y.minute)).toEqual([
      { key: "kind:weigh_in", day: "2026-11-29", minute: 6 * 60 + 50, value: 76.4 },
      { key: "item:" + porridge!.id, day: "2026-11-29", minute: 7 * 60 + 30 },
      { key: "item:" + oats!.id, day: "2026-11-29", minute: 9 * 60 },
      { key: "item:" + walnuts!.id, day: "2026-11-29", minute: 16 * 60 },
      { key: "kind:steps", day: "2026-11-29", minute: 20 * 60 },
    ]);
    expect(await readUses(db, b, "2026-11-28", "2026-11-30", clock)).toEqual([]);
  });
});
