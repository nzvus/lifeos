import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "./db";
import * as s from "./schema";
import { createTestDb, createTestUser } from "./test-db";
import { dryRun } from "./dry-run";

/** PAT-13 «a change shown before it is written» (Q-464 (P1)): read, then rolled back. */
describe("dryRun — a change read as it would be, nothing written (PAT-13, Q-464 (P1))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let user: string;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    user = await createTestUser(t.db, "a@example.test");
  });
  afterAll(() => close());

  const names = async (d: Db) =>
    (
      await d
        .select({ name: s.catalogItems.name })
        .from(s.catalogItems)
        .where(eq(s.catalogItems.userId, user))
    ).map((r) => r.name);

  it("what the run reads sees its own writes; after it, they are gone", async () => {
    const seen = await dryRun(db, async (tx) => {
      await tx
        .insert(s.catalogItems)
        .values({ userId: user, catalog: "food", name: "Nutella" });
      return names(tx);
    });
    expect(seen).toEqual(["Nutella"]);
    expect(await names(db)).toEqual([]);
  });

  it("an error of the run itself still comes out, and writes nothing", async () => {
    await expect(
      dryRun(db, async (tx) => {
        await tx
          .insert(s.catalogItems)
          .values({ userId: user, catalog: "food", name: "X" });
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(await names(db)).toEqual([]);
  });
});
