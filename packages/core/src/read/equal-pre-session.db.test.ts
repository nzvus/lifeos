/**
 * Change 2026-12-19-read-door, the floors' row `readPreSessionUses` (PAT-114, FD-51, DT-30;
 * floors.md 5): the uses of each saved meal before a session, from one pass over his meals and
 * sessions, equal to the old join of the two, pasted below as before the cut (26f65730). On 60
 * random histories of two people — meals and sessions of every state, some in the trash, some
 * with no start or no thing, the edges at 0 and 90 minutes and one microsecond past them, a meal
 * before midnight UTC and its session after — the answer is the same in the same order, one
 * statement, his rows only. A difference is reported, never tolerated.
 */
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { catalogItems, entries } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { PRE_SESSION_MIN } from "../food/moment";
import { readPreSessionUses } from "../food/moment-read";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, type Seeded } from "../verbs/property";
import { FIRST } from "./seed";

async function oldReadPreSessionUses(db: Db, owner: Owner): Promise<Map<string, number>> {
  const session = alias(entries, "session_e");
  const rows = await db
    .select({ itemId: entries.itemId, n: sql<string>`count(distinct ${entries.id})` })
    .from(entries)
    .innerJoin(
      session,
      and(
        eq(session.userId, entries.userId),
        eq(session.day, entries.day),
        eq(session.kind, "session"),
        inArray(session.status, ["done", "planned"]),
        isNull(session.deletedAt),
        sql`${session.startAt} >= ${entries.startAt}`,
        sql`${session.startAt} <= ${entries.startAt} + make_interval(mins => ${PRE_SESSION_MIN})`,
      ),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "meal"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(entries.itemId),
        isNotNull(entries.startAt),
      ),
    )
    .groupBy(entries.itemId);
  return new Map(rows.map((r) => [r.itemId!, Number(r.n)]));
}

describe("a meal's uses before a session, one pass (PAT-114, FD-51)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let statements = 0;
  const people: { owner: Owner; meals: string[] }[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const email of ["a@example.invalid", "b@example.invalid"]) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const meals = await db
        .insert(catalogItems)
        .values(
          ["M1", "M2", "M3", "M4"].map((name) => ({
            userId: owner.id,
            catalog: "recipe",
            name,
          })),
        )
        .returning({ id: catalogItems.id });
      people.push({ owner, meals: meals.map((m) => m.id) });
    }
  });
  afterAll(() => close());

  /** Some days of `p`'s meals and sessions, the starts near the moment's two edges. */
  const history = (r: Seeded, p: (typeof people)[number]) => {
    const rows: (typeof entries.$inferInsert)[] = [];
    for (let n = r.int(3, 12); n > 0; n--) {
      const day: IsoDate = addDays(FIRST, r.int(0, 5));
      const t0 = new Date(`${day}T00:00:00Z`).getTime() + r.int(0, 1439) * 60_000;
      const state = () => ({
        userId: p.owner.id,
        day,
        status: r.pick(["done", "done", "done", "planned", "skipped"] as const),
        deletedAt: r.next() < 0.1 ? new Date() : null,
      });
      for (let k = r.int(1, 2); k > 0; k--)
        rows.push({
          ...state(),
          kind: r.pick(["meal", "meal", "meal", "intake"]),
          itemId: r.next() < 0.9 ? r.pick(p.meals) : null,
          startAt: r.next() < 0.93 ? new Date(t0 + r.int(0, 1) * 60_000) : null,
        });
      for (let k = r.int(0, 2); k > 0; k--) {
        const min = r.pick([-1, 0, 0, 1, 20, 89, 90, 90, 91, r.int(-30, 130)]);
        const at = new Date(t0 + min * 60_000).toISOString();
        const past = r.next() < 0.2 ? 1 : 0;
        rows.push({
          ...state(),
          kind: r.pick(["session", "session", "session", "trip"]),
          ...(r.next() < 0.1 ? { day: addDays(day, 1) } : {}),
          startAt:
            r.next() < 0.93
              ? (sql`${at}::timestamptz + make_interval(secs => ${past} * 0.000001)` as never)
              : null,
        });
      }
    }
    return rows;
  };

  it("equals the old join in the same order, one statement, his rows only", async () => {
    const r = seeded(2212);
    const met = { uses: 0, many: 0, none: 0 };
    for (let i = 0; i < 60; i++) {
      await db.delete(entries);
      for (const p of people) await db.insert(entries).values(history(r, p));
      for (const [k, p] of people.entries()) {
        const where = `set ${i}, person ${k}`;
        statements = 0;
        const now = await readPreSessionUses(db, p.owner);
        expect(statements, where).toBe(1);
        expect([...now], where).toEqual([...(await oldReadPreSessionUses(db, p.owner))]);
        expect(
          [...now.keys()].every((id) => p.meals.includes(id)),
          where,
        ).toBe(true);
        if (now.size) met.uses += 1;
        else met.none += 1;
        if (now.size > 1) met.many += 1;
      }
    }
    expect(met.uses).toBeGreaterThan(60);
    expect(met.many).toBeGreaterThan(20);
    expect(met.none).toBeGreaterThan(0);
  });
});
