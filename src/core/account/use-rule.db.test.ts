import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { USE_RULE } from "../catalog/disused";
import { readClock } from "../day";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readTiming, saveTiming } from "./timing";
import { checkUseRule, saveUseRule } from "./use-rule";

// MOD-20 (his W-78: «I loro settaggi devono essere configurabili dalle impostazioni»; Q-315 (a)):
// his five numbers live in `settings.prefs.use` and come with the day's clock, no read of their own.
describe("his numbers of «preferito» and «disusato» (MOD-20, Q-315 (a))", () => {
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

  it("unset: the defaults, with the clock", async () => {
    expect((await readClock(db, a)).use).toEqual(USE_RULE);
  });

  it("saved: his, for him alone; the other settings stay as they were", async () => {
    await saveTiming(db, a, { slackMin: 10, pastPlanned: "confirmed" });
    const mine = { top: 3, days: 14, neverDays: 20, rareUses: 1, rareDays: 45 };
    expect(await saveUseRule(db, a, mine)).toEqual(mine);
    expect((await readClock(db, a)).use).toEqual(mine);
    expect(await readTiming(db, a)).toEqual({ slackMin: 10, pastPlanned: "confirmed" });
    expect((await readClock(db, b)).use).toEqual(USE_RULE);
    // and the timing saved after keeps his numbers
    await saveTiming(db, a, { slackMin: 15, pastPlanned: "unconfirmed" });
    expect((await readClock(db, a)).use).toEqual(mine);
  });

  it("the form: an empty field is its default; a word or a number out of range is named", () => {
    expect(checkUseRule({ top: "3", days: "" })).toEqual({
      ok: true,
      rule: { ...USE_RULE, top: 3 },
    });
    expect(checkUseRule({ top: "tanti", days: "500" })).toEqual({
      ok: false,
      errors: { top: "invalid", days: "range" },
    });
  });
});
