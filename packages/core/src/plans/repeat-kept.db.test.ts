// What a repeat keeps of what the user did (PL-44): a day it was taken out of stays without it,
// one still to begin keeps its first day, a session begun stays when its repeat ends.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import {
  createEntry,
  restoreEntry,
  setEntryStatus,
  trashEntry,
  trashPlanned,
} from "../entries";
import { TIMING_DEFAULTS } from "../entries/timing";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { saveSet, setReadiness } from "../training/write";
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

  /** A session of a scheda of one exercise, done today at six. */
  const trained = async () => {
    const [push, bench] = [
      await item("routine", "Push"),
      await item("exercise", "Panca"),
    ];
    await db
      .insert(s.catalogParts)
      .values({ userId: a.id, itemId: push, position: 0, partItemId: bench });
    const [e] = await db
      .insert(s.entries)
      .values({
        ...{ userId: a.id, kind: "session", day: TODAY, status: "done", itemId: push },
        startAt: at(TODAY, 1080),
      })
      .returning();
    return e!.id;
  };
  const every = (minute: number): RepeatWhen => ({ days: EVERY_DAY, at: { minute } });
  const top = async (day: IsoDate) => (await rows(day)).filter((r) => !r.parentId);
  /** Asked on the day after, once its Piano is written. */
  const next = (id: string) => ({ id, today: TOMORROW, clock, at: at(TOMORROW, 1200) });
  const change = (id: string, when: RepeatWhen) =>
    repeatEntry(db, a, { ...next(id), when, amounts: false });

  /** One set of ten, ended at 18:20 of the day after. */
  const bench = (exerciseEntryId: string) =>
    saveSet(
      ...([db, a, exerciseEntryId, 0] as const),
      {
        ...{ reps: 10, loadKg: "60", loadEntry: "total", rir: null },
        ...{ durationS: null, warmup: false },
      },
      at(TOMORROW, 1100),
    );

  describe("a session begun stays, as one done does (PL-44)", () => {
    const planned = async () => {
      const id = await trained();
      await repeat(id, every(1080));
      await writeDayPlan(db, a, TOMORROW, clock);
      const [session] = await top(TOMORROW);
      const child = (await rows(TOMORROW)).find((r) => r.parentId === session!.id)!;
      return { id, session: session!.id, child: child.id };
    };
    const began = {
      "with a set": (p: { child: string }) => bench(p.child),
      "with no set yet, how ready one feels said": (p: { session: string }) =>
        setReadiness(db, a, p.session, 4),
    };
    for (const [name, begin] of Object.entries(began)) {
      it("the repeat stopped: " + name, async () => {
        const p = await planned();
        expect(await begin(p)).toBe(true);
        const before = await rows(TOMORROW);
        expect(before).toHaveLength(2);
        await stopRepeat(db, a, next(p.id));
        expect(await readBlocks(db, a)).toEqual([]);
        expect(await rows(TOMORROW)).toEqual(before);
      });

      it(
        "«Togli i previsti»: the others go, it stays with its exercises: " + name,
        async () => {
          const p = await planned();
          const own = await byHand(await item("food", "Riso"), TOMORROW, 1200);
          await begin(p);
          const before = (await rows(TOMORROW)).filter((r) => r.id !== own);
          expect(before).toHaveLength(2);
          expect(await trashPlanned(db, a, [p.session, own])).toEqual([own]);
          expect(await rows(TOMORROW)).toEqual(before);
        },
      );

      it("its weekday taken off, or its hour changed: " + name, async () => {
        const p = await planned();
        await begin(p);
        const before = await rows(TOMORROW);
        await change(p.id, { days: [1], at: { minute: 600 } });
        expect(await rows(TOMORROW)).toEqual(before);
      });

      it("the repeat joined to another: not written a second time: " + name, async () => {
        const p = await planned();
        await begin(p);
        const [own] = await db.select().from(s.entries).where(eq(s.entries.id, p.id));
        const [early] = await db
          .insert(s.entries)
          .values({
            ...{ userId: a.id, kind: "session", day: TODAY, status: "done" },
            ...{ itemId: own!.itemId, startAt: at(TODAY, 600) },
          })
          .returning();
        // only on Mondays: the day after today is not one
        await repeat(early!.id, { days: [1], at: { minute: 600 } });
        const before = (await rows(TOMORROW)).map((r) => [r.id, r.startAt]);
        await change(p.id, every(600));
        expect(await readBlocks(db, a)).toHaveLength(1);
        expect(await writeDayPlan(db, a, TOMORROW, clock)).toBe(0);
        expect((await rows(TOMORROW)).map((r) => [r.id, r.startAt])).toEqual(before);
      });
    }

    it("one not begun goes, as before", async () => {
      const p = await planned();
      await stopRepeat(db, a, next(p.id));
      expect(await rows(TOMORROW)).toEqual([]);
    });

    it("one not begun goes with «Togli i previsti», its exercises too, as before", async () => {
      const p = await planned();
      expect(await trashPlanned(db, a, [p.session])).toEqual([p.session]);
      expect(await rows(TOMORROW)).toEqual([]);
    });
  });
});
