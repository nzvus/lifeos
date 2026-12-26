// What a repeat keeps of what the user did (PL-44): a day it was taken out of stays without it,
// and one still to begin keeps its first day.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry, restoreEntry, setEntryStatus, trashEntry } from "../entries";
import { TIMING_DEFAULTS } from "../entries/timing";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readBlocks } from "./blocks";
import { repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { readThingDays } from "./thing-days";
import { writeDayPlan } from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate; // a Wednesday
const TOMORROW = addDays(TODAY, 1);
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const at8: RepeatWhen = { days: EVERY_DAY, at: { minute: 480 } };
const at = (day: IsoDate, minute: number) => instantAt(day, minute, clock);

describe("what a repeat keeps (PL-44)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  beforeEach(async () => {
    const u = await createTestUser(db as never, "u" + (n += 1) + "@example.test");
    a = ownerFromVerifiedSession(u);
  });

  const item = async (catalog: string, name: string) => {
    const [r] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    return r!.id;
  };
  /** One food put by hand on a day; planned, as every one after `now` is. */
  const byHand = (food: string, day: IsoDate, minute: number, now = at(TODAY, 0)) =>
    createEntry(
      db,
      a,
      {
        kind: "meal",
        day,
        status: "planned",
        startAt: at(day, minute),
        endAt: null,
        note: "",
        values: [],
        lines: [
          {
            ...{
              itemId: food,
              productId: null,
              name: "Avena",
              quantity: "80",
              unit: "g",
            },
            per100: { kcal: "370" },
          },
        ],
      },
      now,
    );
  /** Oats eaten today at eight. */
  const oats = async () => {
    const food = await item("food", "Avena");
    return { food, id: await byHand(food, TODAY, 480, at(TODAY, 600)) };
  };
  const ask = (id: string) => ({ id, today: TODAY, clock, at: at(TODAY, 1200) });
  const repeat = (id: string, when = at8) =>
    repeatEntry(db, a, { ...ask(id), when, amounts: false });
  const rows = (day: IsoDate) =>
    db
      .select()
      .from(s.entries)
      .where(
        and(
          eq(s.entries.userId, a.id),
          eq(s.entries.day, day),
          isNull(s.entries.deletedAt),
        ),
      );

  describe("planned by hand over the repeat, then taken out (PL-44)", () => {
    it("the repeat does not come back that day; the day after it does", async () => {
      const { food, id } = await oats();
      await repeat(id);
      const own = await byHand(food, TOMORROW, 540);
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
      await trashEntry(db, a, own);
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
      expect(await rows(TOMORROW)).toEqual([]);
      // the thing's own days say the same (PAT-114)
      const known = { clock, timing: TIMING_DEFAULTS };
      const { days } = (await readThingDays(db, a, food, "open", {
        today: TODAY,
        known,
      }))!;
      const fills = (day: IsoDate) => days.find((d) => d.day === day)?.fills.length ?? 0;
      expect([fills(TOMORROW), fills(addDays(TODAY, 2))]).toEqual([0, 1]);
      expect(await writeDayPlan(db, a, addDays(TODAY, 2), clock)).toBe(1);
    });

    it("taken out before the day is opened, too; put back, it stands for the repeat again", async () => {
      const { food, id } = await oats();
      await repeat(id);
      const own = await byHand(food, TOMORROW, 540);
      await trashEntry(db, a, own);
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
      await restoreEntry(db, a, own);
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
      expect((await rows(TOMORROW)).map((r) => r.id)).toEqual([own]);
    });

    it("one of two hours: only the one taken out stays out, planned by hand twice or not", async () => {
      const { food, id } = await oats();
      await repeat(id);
      const evening = await byHand(food, TODAY, 1230);
      await repeat(evening, { days: EVERY_DAY, at: { minute: 1230 } });
      expect(await readBlocks(db, a)).toHaveLength(2);
      for (let i = 0; i < 2; i++)
        await trashEntry(db, a, await byHand(food, TOMORROW, 480));
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(1);
      expect((await rows(TOMORROW))[0]!.startAt).toEqual(at(TOMORROW, 1230));
    });

    it("another food, one eaten and deleted, or one taken out before «Ripeti»: the repeat is written", async () => {
      const { food, id } = await oats();
      // taken out while nothing repeated it
      await trashEntry(db, a, await byHand(food, TOMORROW, 480));
      await repeat(id);
      await trashEntry(db, a, await byHand(await item("food", "Riso"), TOMORROW, 480));
      const done = await byHand(food, TOMORROW, 480);
      await setEntryStatus(db, a, done, "done");
      await trashEntry(db, a, done);
      expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(1);
    });
  });

  it("one still to begin keeps its first day when changed, moved onto another or started again (PL-44)", async () => {
    const { food, id } = await oats();
    const DAY = addDays(TODAY, 5);
    const own = await byHand(food, DAY, 480);
    const from = async () => (await readBlocks(db, a)).map((b) => b.from);
    const every = (minute: number): RepeatWhen => ({ days: EVERY_DAY, at: { minute } });
    await repeat(own);
    expect(await from()).toEqual([addDays(DAY, 1)]);
    await repeat(own, every(555));
    expect(await from()).toEqual([addDays(DAY, 1)]);
    expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
    // stopped and started again on that same day
    await stopRepeat(db, a, ask(own));
    await repeat(own, every(555));
    expect(await from()).toEqual([addDays(DAY, 1)]);
    // moved onto one that runs already: that one goes on
    await repeat(id);
    await repeat(own, at8);
    expect(await from()).toEqual([TOMORROW]);
  });
});
