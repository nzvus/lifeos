import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readIntakeDays } from "./catalog";

describe("the «assunzioni» by the day (PAT-99: the dock's guesses and Q-96's usual)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let coffee: string;
  let creatine: string;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const food = async (owner: Owner, name: string) => {
      const [{ id }] = (await db
        .insert(s.catalogItems)
        .values({ userId: owner.id, catalog: "food", name })
        .returning({ id: s.catalogItems.id })) as [{ id: string }];
      return id;
    };
    const take = async (
      owner: Owner,
      day: string,
      itemId: string,
      over: { kind?: string; status?: "done" | "planned"; gone?: boolean } = {},
      also: (string | null)[] = [],
    ) => {
      const [{ id }] = (await db
        .insert(s.entries)
        .values({
          userId: owner.id,
          kind: over.kind ?? "intake",
          day,
          status: over.status ?? "done",
          ...(over.gone ? { deletedAt: new Date() } : {}),
        })
        .returning({ id: s.entries.id })) as [{ id: string }];
      await db.insert(s.entryLines).values(
        [itemId, ...also].map((itemId, position) => ({
          ...{ userId: owner.id, entryId: id, position, itemId },
          ...{ name: "x", quantity: "1", unit: "g" },
        })),
      );
    };
    coffee = await food(a, "Caffè");
    creatine = await food(a, "Creatina");
    await take(a, "2026-11-01", coffee);
    await take(a, "2026-11-01", coffee);
    await take(a, "2026-11-02", coffee);
    await take(a, "2026-11-02", creatine);
    // one voce with two lines of a thing: two times; its line of no thing: none
    await take(a, "2026-11-03", creatine, {}, [creatine, null]);
    // none of these count: a planned, a deleted one, a meal, a day before `since`, another user's
    await take(a, "2026-11-02", creatine, { status: "planned" });
    await take(a, "2026-11-02", creatine, { gone: true });
    await take(a, "2026-11-02", creatine, { kind: "meal" });
    await take(a, "2026-10-01", coffee);
    await take(b, "2026-11-01", await food(b, "Caffè"));
  });
  afterAll(() => close());

  it("one row per assunzione and day with its times: done, live, his own, since the day asked", async () => {
    const days = await readIntakeDays(db, a, "2026-11-01");
    const sorted = days
      .map((d) => [d.day, d.itemId, d.n] as const)
      .sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1]));
    expect(sorted).toEqual(
      [
        ["2026-11-01", coffee, 2],
        ["2026-11-02", coffee, 1],
        ["2026-11-02", creatine, 1],
        ["2026-11-03", creatine, 2],
      ].sort((x, y) => (String(x[0]) + x[1]).localeCompare(String(y[0]) + y[1])),
    );
    expect(await readIntakeDays(db, b, "2026-11-01")).toHaveLength(1);
  });
});
