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
