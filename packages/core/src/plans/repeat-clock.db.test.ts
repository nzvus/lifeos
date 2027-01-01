// «Ripeti» saved and stopped with no clock said (W-280 (5); `scripts/floors.json`, `saveEntryRepeat`,
// `stopEntryRepeat`): the user's own, read with the entry, does what the same clock said does, and no
// statement more is sent for it.
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import { clockFrom } from "../day/read";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, logicalDay, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession } from "../identity/owner";
import { repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { at8, EVERY_DAY } from "./test-repeat";

// 10 November still in New York, where the day turns at 5; 11 November in Rome
const AT = new Date("2026-11-11T09:30:00.000Z");

it.each([
  [
    "their own clock",
    { timezone: "America/New_York", dayBoundaryMin: 300 },
    "2026-11-10",
  ],
  ["no settings", null, "2026-11-11"],
])(
  "%s: the same rows and days as with it said, no statement more",
  async (_, set, day) => {
    const t = await createTestDb({ reads: "plain" });
    let sent = 0;
    const logger = { logQuery: () => void (sent += 1) };
    const db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
    const clock = set
      ? { timeZone: set.timezone, boundaryMin: set.dayBoundaryMin }
      : clockFrom(null).clock;
    const today = logicalDay(AT, clock);
    expect(today).toBe(day);
    const does = async (said: { clock: typeof clock; today: IsoDate } | object) => {
      const name = "said" + Object.keys(said).length;
      const userId = await createTestUser(db as never, name + "@example.test");
      const a = ownerFromVerifiedSession(userId);
      if (set) await db.insert(s.settings).values({ userId, ...set });
      const [food] = await db
        .insert(s.catalogItems)
        .values({ userId, catalog: "food", name: "Pane" })
        .returning();
      const [e] = await db
        .insert(s.entries)
        .values({ userId, kind: "meal", day: today, status: "done", startAt: AT })
        .returning();
      const line = { entryId: e!.id, itemId: food!.id, name: "Pane", quantity: "50" };
      await db.insert(s.entryLines).values({ userId, position: 0, unit: "g", ...line });
      const counts: number[] = [];
      const left: unknown[] = [];
      const ran = async (go: () => Promise<unknown>) => {
        sent = 0;
        await go();
        counts.push(sent);
        const values = await db
          .select({ field: s.catalogValues.field, text: s.catalogValues.text })
          .from(s.catalogValues)
          .where(eq(s.catalogValues.userId, userId))
          .orderBy(s.catalogValues.field);
        const rows = await db
          .select()
          .from(s.entries)
          .where(eq(s.entries.userId, userId));
        left.push([values, rows.map((r) => [r.day, r.status, r.deletedAt])]);
      };
      const save = (when: RepeatWhen) => () =>
        repeatEntry(db, a, { id: e!.id, when, amounts: false, at: AT, ...said });
      await ran(save(at8));
      // a row the day's opening wrote, moved by a change, then gone with the stop
      const [block] = await db
        .select({ id: s.entries.blockId })
        .from(s.entries)
        .where(eq(s.entries.id, e!.id));
      const next = { day: addDays(today, 1), blockId: block!.id, startAt: AT };
      await db
        .insert(s.entries)
        .values({ userId, kind: "meal", status: "planned", source: "template", ...next });
      await ran(save({ days: EVERY_DAY, at: { minute: 1380 } }));
      await ran(() => stopRepeat(db, a, { id: e!.id, at: AT, ...said }));
      return { counts, left };
    };
    const plain = await does({ clock, today });
    expect(JSON.stringify(plain.left[2])).toContain(AT.toISOString());
    expect(await does({})).toEqual(plain);
    await t.close();
  },
);
