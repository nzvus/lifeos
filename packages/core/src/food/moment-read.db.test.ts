import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { catalogItems, entries } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readPreSessionUses } from "./moment-read";

describe("a pasto's uses before a sessione (FD-51)", () => {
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

  it("counts the pasti with a sessione 0–90 minutes after, the same day; never another's", async () => {
    const [meal, late] = await db
      .insert(catalogItems)
      .values(
        ["Preworkout", "Banana"].map((name) => ({
          ...{ userId: a.id, catalog: "recipe", name },
        })),
      )
      .returning({ id: catalogItems.id });
    const at = (day: string, hm: string) => new Date(`${day}T${hm}:00Z`);
    const put = (
      kind: string,
      day: string,
      hm: string,
      more: Partial<typeof entries.$inferInsert> = {},
    ) =>
      db.insert(entries).values({
        userId: a.id,
        kind,
        day,
        startAt: at(day, hm),
        status: "done",
        ...(kind === "meal" ? { itemId: meal!.id } : {}),
        ...more,
      });
    // 20 minutes before a session fatta
    await put("meal", "2026-12-01", "07:00");
    await put("session", "2026-12-01", "07:20");
    // 90 minutes before a prevista: still the moment
    await put("meal", "2026-12-02", "07:00");
    await put("session", "2026-12-02", "08:30", { status: "planned" });
    // 91 minutes before; after a session; before a saltata; a deleted session: none counts
    await put("meal", "2026-12-03", "07:00");
    await put("session", "2026-12-03", "08:31");
    await put("meal", "2026-12-04", "09:00");
    await put("session", "2026-12-04", "08:00");
    await put("meal", "2026-12-05", "07:00");
    await put("session", "2026-12-05", "07:20", { status: "skipped" });
    await put("meal", "2026-12-06", "07:00");
    await put("session", "2026-12-06", "07:20", { deletedAt: new Date() });
    // two sessions after one meal: one use
    await put("meal", "2026-12-07", "07:00");
    await put("session", "2026-12-07", "07:20");
    await put("session", "2026-12-07", "08:00");
    // at the session's own minute; another pasto over midnight, on one logical day
    await put("meal", "2026-12-08", "07:00");
    await put("session", "2026-12-08", "07:00");
    await put("meal", "2026-12-09", "23:50", { itemId: late!.id });
    await put("session", "2026-12-09", "00:10", { startAt: at("2026-12-10", "00:10") });
    // a session of the next day, 20 minutes after: none
    await put("meal", "2026-12-11", "23:50");
    await put("session", "2026-12-12", "00:10");
    // before one session: an assunzione, a pasto previsto, one in the trash, one of no thing
    await put("session", "2026-12-13", "07:20");
    await put("intake", "2026-12-13", "07:00", { itemId: meal!.id });
    await put("meal", "2026-12-13", "07:00", { status: "planned" });
    await put("meal", "2026-12-13", "07:00", { deletedAt: new Date() });
    await put("meal", "2026-12-13", "07:00", { itemId: null });
    // neither with an hour
    await put("meal", "2026-12-14", "07:00", { startAt: null });
    await put("session", "2026-12-14", "07:20", { startAt: null });
    expect(await readPreSessionUses(db, a)).toEqual(
      new Map([
        [meal!.id, 4],
        [late!.id, 1],
      ]),
    );
    expect(await readPreSessionUses(db, b)).toEqual(new Map());
  });
});
