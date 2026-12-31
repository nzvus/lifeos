/** W-183 (2): «Finisci» reads its session once, as it holds it; what is no live session is refused. */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { finishSession } from "./index";

it("one read of the session; a meal, one in the bin and another's are refused", async () => {
  const t = await createTestDb({ reads: "plain" });
  const asked: string[] = [];
  const logger = { logQuery: (q: string) => void asked.push(q) };
  const db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
  const [a, b] = [
    ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test")),
    ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test")),
  ];
  const startAt = new Date("2026-10-16T16:00Z");
  const end = async (row: Partial<typeof s.entries.$inferInsert>) => {
    const [e] = await db
      .insert(s.entries)
      .values({
        userId: a.id,
        kind: "session",
        day: "2026-10-16",
        status: "planned",
        startAt,
        ...row,
      })
      .returning();
    asked.length = 0;
    const done = await finishSession(db, a, e!.id, new Date("2026-10-16T17:00Z"));
    const reads = asked.filter((q) => /^select .* from "entries" where/.test(q));
    const [now] = await db.select().from(s.entries).where(eq(s.entries.id, e!.id));
    return { done, reads: reads.length, same: now!.status === e!.status };
  };
  expect(await end({})).toEqual({ done: true, reads: 1, same: false });
  const no = { done: false, reads: 1, same: true };
  expect(await end({ kind: "meal" })).toEqual(no);
  expect(await end({ deletedAt: startAt })).toEqual(no);
  expect(await end({ userId: b.id })).toEqual(no);
  await t.close();
});
