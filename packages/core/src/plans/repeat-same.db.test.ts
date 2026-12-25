// «Ripeti» (PL-44): the same thing at the same hour or part of the day is one repeat, from whatever
// day it is asked — or it would be planned twice; at another hour it is a second one.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { recorded } from "../verbs/undo";
import { readBlocks } from "./blocks";
import { readRepeat, repeatEntry, stopRepeat, type RepeatWhen } from "./repeat";
import { writeDayPlan } from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate; // a Wednesday
const [YESTERDAY, TOMORROW] = [addDays(TODAY, -1), addDays(TODAY, 1)];
const NOW = instantAt(TODAY, 1200, clock);
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

describe("the same thing at the same hour or part is one repeat, from any day", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    [db, close] = [t.db as unknown as Db, t.close];
  });
  afterAll(() => close());
  const user = async () =>
    (a = ownerFromVerifiedSession(
      await createTestUser(db as never, `same${(n += 1)}@example.test`),
    ));
  beforeEach(user);

  /** These oats eaten at `minute` of `day`. */
  const oats = (itemId: string, day: IsoDate, minute: number) => {
    const line = { itemId, productId: null, name: "Avena", quantity: "60", unit: "g" };
    const at = { startAt: instantAt(day, minute, clock), endAt: null };
    const lines = [{ ...line, per100: { kcal: "370" } }];
    const what = { kind: "meal", status: "done" as const, note: "", values: [], lines };
    return createEntry(db, a, { ...what, ...at, day }, NOW);
  };
  const repeat = (id: string, when: RepeatWhen, today = TODAY) =>
    repeatEntry(db, a, { id, when, amounts: false, today, clock, at: NOW });
  const stop = (id: string) => stopRepeat(db, a, { id, today: TODAY, clock, at: NOW });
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
  /** The same oats at `minute` of two days gone, the later one repeated; the earlier's id. */
  const twoDays = async (when: RepeatWhen, minute = 470) => {
    const [r] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Avena" })
      .returning({ id: s.catalogItems.id });
    const food = r!.id;
    const late = await oats(food, TODAY, minute);
    const early = await oats(food, YESTERDAY, minute);
    await repeat(late, when);
    return { food, early };
  };
  const at750: RepeatWhen = { days: EVERY_DAY, at: { minute: 470 } };
  const morning: RepeatWhen = { days: EVERY_DAY, at: { part: "morning" } };
  const once = async (n: number) => {
    const next = addDays(TODAY, 2);
    await writeDayPlan(db, a, next, clock);
    expect([(await readBlocks(db, a)).length, (await rows(next)).length]).toEqual([n, n]);
  };

  for (const [name, when] of [
    ["its hour", at750],
    ["its part", morning],
  ] as const)
    it(
      "asked from the day before, its key opens lit by " + name + " and changes it",
      async () => {
        const { early } = await twoDays(when);
        expect(await readRepeat(db, a, early, clock)).toMatchObject(when);
        expect(await repeat(early, when)).toMatchObject({ did: "changed" });
        await once(1);
        await stop(early);
        expect(await readBlocks(db, a)).toEqual([]);
      },
    );

  it("at another hour it is a second one; saved at the first's hour, the first", async () => {
    const { food, early } = await twoDays(at750);
    const snack = await oats(food, YESTERDAY, 990);
    expect(await readRepeat(db, a, snack, clock)).toBeNull();
    expect(await repeat(snack, at750)).toMatchObject({ did: "changed" });
    expect(await readBlocks(db, a)).toHaveLength(1);
    await stop(early);
    await repeat(early, at750);
    await user();
    const two = await twoDays(at750);
    const other = await oats(two.food, YESTERDAY, 990);
    expect(await repeat(other, { days: EVERY_DAY, at: { minute: 990 } })).toMatchObject({
      did: "made",
    });
    await once(2);
  });

  describe("a repeat with its own days moved onto another's hour", () => {
    /** Breakfast on Monday, Tuesday and Wednesday; a snack of the same on Thursday and Sunday. */
    const two = async (snackDays = [4, 7]) => {
      const [r] = await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "food", name: "Avena" })
        .returning({ id: s.catalogItems.id });
      const morning = await oats(r!.id, YESTERDAY, 470);
      const snack = await oats(r!.id, YESTERDAY, 990);
      const early = await oats(r!.id, addDays(YESTERDAY, -7), 470);
      await repeat(morning, { days: [1, 2, 3], at: { minute: 470 } }, YESTERDAY);
      await repeat(snack, { days: snackDays, at: { minute: 990 } }, YESTERDAY);
      await writeDayPlan(db, a, TODAY, clock);
      return { morning, snack, early };
    };
    const [at1630, days] = [{ minute: 990 }, [1, 2, 3, 4, 7]];

    it("one repeat on the days of both, today's row with it; «Annulla» gives both back", async () => {
      const { morning } = await two();
      const all = async () => [await readBlocks(db, a), await rows(TODAY)];
      const before = await all();
      expect(before.map((x) => x.length)).toEqual([2, 1]);
      const did = await recorded(() => repeat(morning, { days: [1, 2, 3], at: at1630 }));
      expect(did.value).toMatchObject({ ok: true, did: "changed", days });
      const [stays, ...more] = await readBlocks(db, a);
      expect([stays!.recurrence, more]).toEqual([{ type: "weekdays", days }, []]);
      expect(await rows(TODAY)).toMatchObject([
        { startAt: instantAt(TODAY, 990, clock), blockId: stays!.id },
      ]);
      expect((await undo(db, a, did.changes)).ok).toBe(true);
      expect(await all()).toEqual(before);
    });

    for (const [name, snackDays] of [
      ["", [4, 7]],
      [", the other's row there that day already", EVERY_DAY],
    ] as const)
      it(
        "every entry it had opens lit on the one that stays; the tick stops that one" +
          name,
        async () => {
          const { morning, snack } = await two([...snackDays]);
          const [row] = (await rows(TODAY)).filter(
            (x) => x.startAt! < instantAt(TODAY, 800, clock),
          );
          // today's breakfast is eaten: its entry stays, whoever's it is
          await db
            .update(s.entries)
            .set({ status: "done" })
            .where(eq(s.entries.id, row!.id));
          await repeat(row!.id, { days: [1, 2, 3], at: at1630 });
          const [stays] = await readBlocks(db, a);
          for (const id of [morning, row!.id, snack])
            expect(await readRepeat(db, a, id, clock)).toMatchObject({ at: at1630 });
          expect(await stop(morning)).toEqual([]);
          expect(await readBlocks(db, a)).toEqual([]);
          // started again from either, it is the one that stayed
          await repeat(row!.id, { days: [5], at: at1630 });
          expect((await readBlocks(db, a)).map((b) => b.id)).toEqual([stays!.id]);
        },
      );
  });

  it("a second repeat of a thing keeps the thing's name for the day beside its own", async () => {
    const { food } = await twoDays(at750);
    const snack = await oats(food, YESTERDAY, 990);
    await repeat(snack, { days: EVERY_DAY, at: { minute: 990 } });
    const named = async () => (await readBlocks(db, a)).map((b) => [b.name, b.title]);
    expect(await named()).toEqual([
      ["Avena", undefined],
      ["Avena 2", "Avena"],
    ]);
    // named by hand, that is its name
    await db
      .update(s.catalogItems)
      .set({ name: "Merenda" })
      .where(eq(s.catalogItems.name, "Avena 2"));
    expect((await named())[1]).toEqual(["Merenda", undefined]);
  });

  it("moved onto the other's hour the two are one, «Annulla» whole", async () => {
    const { food } = await twoDays(at750);
    const snack = await oats(food, YESTERDAY, 990);
    await repeat(snack, { days: EVERY_DAY, at: { minute: 990 } });
    await writeDayPlan(db, a, TOMORROW, clock);
    const all = async () => [await readBlocks(db, a), await rows(TOMORROW)];
    const before = await all();
    expect(before.map((x) => x.length)).toEqual([2, 2]);
    const did = await recorded(() => repeat(snack, at750, TOMORROW));
    expect((await all()).map((x) => x.length)).toEqual([1, 1]);
    expect((await undo(db, a, did.changes)).ok).toBe(true);
    expect(await all()).toEqual(before);
  });
});
