import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readCompoundDays, takenCells } from "./compound-days";

describe("the days each compound was taken (his Q-35 (a); ATT-14, FD-65)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;

  const voce = async (
    owner: Owner,
    day: string,
    itemId: string,
    status: "done" | "planned" = "done",
  ) => {
    const [{ id }] = (await db
      .insert(s.entries)
      .values({ userId: owner.id, kind: "intake", day, status })
      .returning({ id: s.entries.id })) as [{ id: string }];
    await db.insert(s.entryLines).values({
      userId: owner.id,
      entryId: id,
      position: 0,
      itemId,
      name: "x",
      quantity: "5",
      unit: "g",
    });
  };
  const food = async (owner: Owner, name: string, values: Record<string, string>) => {
    const [{ id }] = (await db
      .insert(s.catalogItems)
      .values({ userId: owner.id, catalog: "food", name })
      .returning({ id: s.catalogItems.id })) as [{ id: string }];
    for (const [field, num] of Object.entries(values))
      await db
        .insert(s.catalogValues)
        .values({ userId: owner.id, itemId: id, field, num });
    return id;
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const creatine = await food(a, "Creatina", { creatine: "100" });
    const coffee = await food(a, "Caffè", { caffeine: "212", kcal: "2" });
    await voce(a, "2026-11-10", creatine);
    await voce(a, "2026-11-10", creatine); // twice the same day: one day
    await voce(a, "2026-11-12", creatine);
    await voce(a, "2026-11-13", creatine, "planned"); // not taken
    await voce(a, "2026-10-20", creatine); // before the window
    await voce(a, "2026-11-13", coffee);
    await voce(b, "2026-11-11", await food(b, "Creatina", { creatine: "100" }));
  });
  afterAll(() => close());

  it("by compound, done only, inside the window, his own", async () => {
    const d = await readCompoundDays(db, a, "2026-11-13");
    expect([...(d.get("creatine") ?? [])].sort()).toEqual(["2026-11-10", "2026-11-12"]);
    expect([...(d.get("caffeine") ?? [])]).toEqual(["2026-11-13"]);
    expect(d.has("taurine")).toBe(false);
  });

  it("the cells, oldest first, today last", async () => {
    const d = await readCompoundDays(db, a, "2026-11-13");
    const c = takenCells(d.get("creatine"), "2026-11-13", 4);
    expect(c).toEqual(["done", "missed", "done", "missed"]);
  });
});
