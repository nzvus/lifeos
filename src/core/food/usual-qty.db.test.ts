import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { checkEntry, createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { readFoodChoices } from "./catalog";
import { usualQty } from "./choices";
import { createFood, setIntake } from "./edit";
import { checkMealLines } from "./meal";

describe("a food's usual quantity by the meal's role (MOD-51, Q-50 (a))", () => {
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

  const eat = async (day: string, min: number, key: string, quantity: string) => {
    const choices = await readFoodChoices(db, a, "2026-11-20");
    const lines = checkMealLines(
      [{ key, quantity }],
      new Map(choices.map((c) => [c.key, c])),
    );
    const entry = checkEntry(
      kindRegistry().get("meal"),
      { day, status: "done", startMin: min, endMin: null, values: {}, note: "" },
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!lines.ok || !entry.ok) throw new Error("expected a valid meal");
    await createEntry(db, a, { ...entry.entry, lines: lines.lines });
  };

  it("the median at that meal, else of any meal; his own value wins; never another's", async () => {
    const oats = await createFood(db, a, "Avena", "g", { kcal: "370" });
    if (typeof oats !== "object") throw new Error("expected a food");
    await eat("2026-11-10", 8 * 60, oats.id, "80");
    await eat("2026-11-11", 8 * 60, oats.id, "90");
    await eat("2026-11-12", 8 * 60, oats.id, "70");
    await eat("2026-11-13", 20 * 60, oats.id, "200");
    const c = (await readFoodChoices(db, a, "2026-11-20")).find(
      (x) => x.key === oats.id,
    )!;
    expect(c.recent?.map((u) => u.ctx)).toEqual([
      "dinner",
      "breakfast",
      "breakfast",
      "breakfast",
    ]);
    expect(c.lastQty).toBe("200.00");
    expect(usualQty(c, "breakfast")).toEqual({ value: 80, source: "context", n: 3 });
    expect(usualQty(c, "dinner")).toEqual({ value: 85, source: "all", n: 4 });
    await setIntake(db, a, oats.id, { intake: false, dose: "60", doseName: null });
    const set = (await readFoodChoices(db, a, "2026-11-20")).find(
      (x) => x.key === oats.id,
    )!;
    expect(usualQty(set, "dinner")).toEqual({ value: 60, source: "set", n: 0 });
    expect(await readFoodChoices(db, b, "2026-11-20")).toEqual([]);
  });
});
