import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { checkEntry, createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { readFoodChoices } from "./catalog";
import { createFood } from "./edit";
import { checkMealLines } from "./meal";
import { usualShares } from "./portion";
import { readRoleKcal } from "./portion-read";

describe("the kcal eaten by day and ruolo, for his usual share (FD-55, MOD-51)", () => {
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

  const eat = async (
    day: string,
    min: number,
    key: string,
    quantity: string,
    more: { servings?: string } = {},
  ) => {
    const choices = await readFoodChoices(db, a, "2026-11-20");
    const lines = checkMealLines(
      [{ key, quantity }],
      new Map(choices.map((c) => [c.key, c])),
    );
    const entry = checkEntry(
      kindRegistry().get("meal"),
      {
        day,
        status: "done",
        startMin: min,
        endMin: null,
        values: more.servings ? { servings: more.servings } : {},
        note: "",
      },
      { timeZone: "Europe/Rome", boundaryMin: 240 },
    );
    if (!lines.ok || !entry.ok) throw new Error("expected a valid meal");
    await createEntry(db, a, { ...entry.entry, lines: lines.lines });
  };

  it("a row per pasto with its ruolo, the days before; never another's", async () => {
    const oats = await createFood(db, a, "Avena", "g", { kcal: "400" });
    if (typeof oats !== "object") throw new Error("expected a food");
    await eat("2026-11-10", 8 * 60, oats.id, "100");
    await eat("2026-11-10", 8 * 60 + 30, oats.id, "50");
    await eat("2026-11-10", 20 * 60, oats.id, "100", { servings: "2" });
    await eat("2026-11-12", 13 * 60, oats.id, "100");
    const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
    const rows = await readRoleKcal(db, a, "2026-11-12", clock);
    // a row per pasto, its ruolo from its time when not stored (FD-10); 12 Nov is not «before»
    expect(rows.sort((x, y) => x.kcal - y.kcal)).toEqual([
      { day: "2026-11-10", role: "breakfast", kcal: 200 },
      { day: "2026-11-10", role: "breakfast", kcal: 400 },
      { day: "2026-11-10", role: "dinner", kcal: 800 },
    ]);
    expect(usualShares(rows, "2026-11-12")).toEqual({});
    expect(await readRoleKcal(db, b, "2026-11-12", clock)).toEqual([]);
  });
});
