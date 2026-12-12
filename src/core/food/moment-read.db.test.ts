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
    const [pasto] = await db
      .insert(catalogItems)
      .values({ userId: a.id, catalog: "recipe", name: "Preworkout" })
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
        ...(kind === "meal" ? { itemId: pasto!.id } : {}),
        ...more,
      });
    // 20 minutes before a sessione fatta
    await put("meal", "2026-12-01", "07:00");
    await put("session", "2026-12-01", "07:20");
    // 90 minutes before a prevista: still the moment
    await put("meal", "2026-12-02", "07:00");
    await put("session", "2026-12-02", "08:30", { status: "planned" });
    // 91 minutes before; after a sessione; before a saltata; a deleted sessione: none counts
    await put("meal", "2026-12-03", "07:00");
    await put("session", "2026-12-03", "08:31");
    await put("meal", "2026-12-04", "09:00");
    await put("session", "2026-12-04", "08:00");
    await put("meal", "2026-12-05", "07:00");
    await put("session", "2026-12-05", "07:20", { status: "skipped" });
    await put("meal", "2026-12-06", "07:00");
    await put("session", "2026-12-06", "07:20", { deletedAt: new Date() });
    // two sessioni after one pasto: one use
    await put("meal", "2026-12-07", "07:00");
    await put("session", "2026-12-07", "07:20");
    await put("session", "2026-12-07", "08:00");
    expect(await readPreSessionUses(db, a)).toEqual(new Map([[pasto!.id, 3]]));
    expect(await readPreSessionUses(db, b)).toEqual(new Map());
  });
});
