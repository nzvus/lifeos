import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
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

  it("uses at one time: the last written first, whatever the rows' order (W-255)", async () => {
    const milk = await createFood(db, a, "Latte", "g", { kcal: "60" });
    if (typeof milk !== "object") throw new Error("expected a food");
    /** A meal written at `written`, with a line of the food for each quantity. */
    const meal = async (startAt: Date | null, written: string, quantities: string[]) => {
      const [e] = await db
        .insert(s.entries)
        .values({
          userId: a.id,
          kind: "meal",
          day: "2026-11-15",
          status: "done",
          startAt,
          createdAt: new Date(written),
        })
        .returning({ id: s.entries.id });
      const lines = quantities.map((quantity, position) => ({
        userId: a.id,
        entryId: e!.id,
        position,
        itemId: milk.id,
        name: "Latte",
        quantity,
        unit: "g",
      }));
      // a meal's own lines stored last to first: their place says which was added last
      for (const l of lines.reverse()) await db.insert(s.entryLines).values(l);
    };
    for (const startAt of [new Date("2026-11-15T07:50:00Z"), null]) {
      const first = ["2026-11-15T07:51:00Z", ["10"]] as const;
      const second = ["2026-11-15T07:52:00Z", ["20"]] as const;
      const last = ["2026-11-15T07:53:00Z", ["30", "40"]] as const;
      for (const rows of [
        [first, second, last],
        [first, last, second],
        [second, first, last],
        [second, last, first],
        [last, first, second],
        [last, second, first],
      ]) {
        await db.delete(s.entries).where(eq(s.entries.userId, a.id));
        for (const [written, quantities] of rows)
          await meal(startAt, written, [...quantities]);
        const c = (await readFoodChoices(db, a, "2026-11-20")).find(
          (x) => x.key === milk.id,
        )!;
        expect(c.recent?.map((u) => u.value)).toEqual([40, 30, 20, 10]);
        expect(c.lastQty).toBe("40.00");
      }
    }
  });
});
