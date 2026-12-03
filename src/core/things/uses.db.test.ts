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

  it("a voce goes to its item, its one riga's cibo, or its kind; the owner's only", async () => {
    const [porridge, noci, avena] = await db
      .insert(s.catalogItems)
      .values([
        { userId: a.id, catalog: "recipe", name: "Porridge" },
        { userId: a.id, catalog: "food", name: "Noci" },
        { userId: a.id, catalog: "food", name: "Avena" },
      ])
      .returning({ id: s.catalogItems.id });
    const voce = (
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
    const [fromRecipe, alone, mixed, intake] = await db
      .insert(s.entries)
      .values([
        voce("meal", "2026-11-29T06:30:00Z", { itemId: porridge!.id }),
        voce("meal", "2026-11-29T15:00:00Z"),
        voce("meal", "2026-11-29T12:00:00Z"),
        voce("intake", "2026-11-29T08:00:00Z"),
        voce("weigh_in", "2026-11-29T05:50:00Z"),
        voce("water", "2026-11-29T10:00:00Z", { status: "planned" }),
      ])
      .returning({ id: s.entries.id });
    const riga = (entryId: string, itemId: string, position = 0) => ({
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
        riga(fromRecipe!.id, avena!.id),
        riga(alone!.id, noci!.id),
        riga(mixed!.id, noci!.id),
        riga(mixed!.id, avena!.id, 1),
        riga(intake!.id, avena!.id),
      ]);
    const uses = await readUses(db, a, "2026-11-28", "2026-11-30", clock);
    expect(uses.sort((x, y) => x.minute - y.minute)).toEqual([
      { key: "kind:weigh_in", day: "2026-11-29", minute: 6 * 60 + 50 },
      { key: "item:" + porridge!.id, day: "2026-11-29", minute: 7 * 60 + 30 },
      { key: "item:" + avena!.id, day: "2026-11-29", minute: 9 * 60 },
      { key: "item:" + noci!.id, day: "2026-11-29", minute: 16 * 60 },
    ]);
    expect(await readUses(db, b, "2026-11-28", "2026-11-30", clock)).toEqual([]);
  });
});
