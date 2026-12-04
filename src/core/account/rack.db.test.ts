import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readClock } from "../day";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { saveRack } from "./rack";
import { saveUseRule } from "./use-rule";

// Q-361 (a), TR-02: his gym's dumbbells live in `settings.prefs.rack` and come with the day's
// clock, no read of their own.
describe("his rack (Q-361 (a), TR-02)", () => {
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

  it("unset: none, with the clock", async () => {
    expect((await readClock(db, a)).rack).toBeNull();
  });

  it("saved: his, for him alone; his other numbers stay", async () => {
    const use = { top: 3, days: 14, neverDays: 20, rareUses: 1, rareDays: 45 };
    await saveUseRule(db, a, use);
    expect(await saveRack(db, a, "2-4 12,5 14")).toBe(true);
    const k = await readClock(db, a);
    expect(k.rack).toEqual([2, 3, 4, 12.5, 14]);
    expect(k.use).toEqual(use);
    expect((await readClock(db, b)).rack).toBeNull();
  });

  it("words that are not a rack change nothing; empty takes it out", async () => {
    expect(await saveRack(db, a, "tanti")).toBe(false);
    expect((await readClock(db, a)).rack).toEqual([2, 3, 4, 12.5, 14]);
    expect(await saveRack(db, a, " ")).toBe(true);
    expect((await readClock(db, a)).rack).toBeNull();
  });
});
