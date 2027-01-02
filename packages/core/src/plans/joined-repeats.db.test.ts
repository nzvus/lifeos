// Two pasti made one, each with a repeat (PA-32 of W-286; PL-44): at one hour or part of the day the
// two repeats are one, on the days of both; at another both stay. «Annulla» puts every row back.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, isoWeekday } from "../engines/time";
import { createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act, undo } from "../verbs";
import { daysOf, readBlocks } from "./blocks";
import { repeatEntry, type RepeatWhen } from "./repeat";
import { clock, NOW, on, p, repeatBed, TODAY } from "./test-repeat";
import { writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let food: string;
let milk: string;
const { item, rows } = repeatBed(() => ({ db, a, food }));

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  // the join stamps its own now: the evening these days are told from
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
});
afterAll(async () => {
  vi.useRealTimers();
  await close();
});
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `joined${(n += 1)}@example.test`),
  );
  food = await item("food", "Avena");
  milk = await item("food", "Latte");
});

/** A saved pasto of one food, eaten today and repeated. */
const saved = async (name: string, of: string, when: RepeatWhen) => {
  const id = await item("recipe", name);
  await db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId: id, partItemId: of, position: 0, quantity: "60" });
  const minute = "minute" in when.at ? when.at.minute : 480;
  const entry = await createEntry(
    db,
    a,
    {
      ...{ kind: "meal", day: TODAY, status: "done", itemId: id, note: "", values: [] },
      ...{ startAt: instantAt(TODAY, minute, clock), endAt: null },
      lines: [
        {
          ...{ itemId: of, productId: null, name: "Uno", quantity: "60", unit: "g" },
          per100: { kcal: "370" },
        },
      ],
    },
    NOW,
  );
  const r = await repeatEntry(db, a, { id: entry, when, amounts: false, ...p });
  if (!r.ok) throw new Error(r.refused);
  return { id, block: r.blockId };
};
const at = (minute: number, days: number[]) => ({ days, at: { minute } });
const morning = (days: number[]): RepeatWhen => ({ days, at: { part: "morning" } });
const join = async (gone: string, into: string) => {
  const r = await act(db, a, "merge", "recipe", gone, { into });
  if (!r.ok) throw new Error(r.refused);
  return r.undo!;
};
const all = async () => {
  const order = <T extends object>(xs: T[]) => xs.map((x) => JSON.stringify(x)).sort();
  return [
    order(await db.select().from(s.catalogItems).where(eq(s.catalogItems.userId, a.id))),
    order(
      await db.select().from(s.catalogValues).where(eq(s.catalogValues.userId, a.id)),
    ),
    order(await db.select().from(s.catalogParts).where(eq(s.catalogParts.userId, a.id))),
    order(await db.select().from(s.entries).where(eq(s.entries.userId, a.id))),
  ];
};

/** Its foods made the other pasto's since: two of the same foods from the start repeat as one. */
const sameNow = (id: string) =>
  db
    .update(s.catalogParts)
    .set({ partItemId: food })
    .where(eq(s.catalogParts.itemId, id));

describe.each([
  ["the same foods by now: one ricetta", true],
  ["other foods: a ricetta beside it", false],
])("%s", (_, same) => {
  it.each([
    ["one hour", at(480, [1, 2, 3]), at(480, [3, 4, 5])],
    ["one part of the day", morning([1, 2, 3]), morning([3, 4, 5])],
  ])("at %s they become one, on the days of both", async (_at, mine, its) => {
    const keep = await saved("Porridge", food, mine);
    const gone = await saved("Avena calda", milk, its);
    if (same) await sameNow(gone.id);
    const was = await all();
    const back = await join(gone.id, keep.id);
    const [one, ...more] = await readBlocks(db, a);
    expect(more).toEqual([]);
    expect(one).toMatchObject({
      ...{ id: keep.block, of: keep.id },
      recurrence: { type: "weekdays", days: [1, 2, 3, 4, 5] },
    });
    // Thursday, Friday, then a Monday: once each
    for (const d of [1, 2, 5]) {
      await writeDayPlan(db, a, on(d), clock);
      expect(await rows(on(d))).toHaveLength(1);
      await db
        .delete(s.entries)
        .where(and(eq(s.entries.userId, a.id), eq(s.entries.day, on(d))));
    }
    expect(await undo(db, a, back)).toMatchObject({ ok: true });
    expect(await all()).toEqual(was);
  });

  it("at another hour both stay", async () => {
    const keep = await saved("Porridge", food, at(480, [1, 2, 3, 4, 5, 6, 7]));
    const gone = await saved("Avena calda", milk, at(720, [1, 2, 3, 4, 5, 6, 7]));
    if (same) await sameNow(gone.id);
    await join(gone.id, keep.id);
    await writeDayPlan(db, a, on(1), clock);
    expect(await rows(on(1))).toHaveLength(2);
  });

  // two of one thing at one hour are made by a join of days: here, as the rows of one put on the other
  it.each([
    ["the first's", [1], [2, 3], [1, 4], [1, 4], [2, 3]],
    ["the second's", [1], [2, 3], [2, 4], [1], [2, 3, 4]],
    ["of each", [1], [2, 3], [1, 2, 3], [1], [2, 3]],
    ["of neither", [1], [2], [4], [1, 4], [2]],
  ])(
    "the kept one repeats twice at that hour, the days %s: no day twice, none lost",
    async (_whose, first, second, its, one, two) => {
      const keep = await saved("Porridge", food, at(480, first));
      const more = await saved("Zuppa", await item("food", "Ceci"), at(480, second));
      await db
        .update(s.catalogValues)
        .set({ refItemId: keep.id })
        .where(eq(s.catalogValues.refItemId, more.id));
      const gone = await saved("Avena calda", milk, at(480, its));
      if (same) await sameNow(gone.id);
      // what is to come is written already, each by its own
      for (const d of [1, 2, 5, 6, 7]) await writeDayPlan(db, a, on(d), clock);
      const was = await all();
      const back = await join(gone.id, keep.id);
      const left = await all();
      expect(await undo(db, a, back)).toMatchObject({ ok: true });
      expect(await all()).toEqual(was);
      await join(gone.id, keep.id);
      expect((await all()).map((x) => x.length)).toEqual(left.map((x) => x.length));
      const now = new Map((await readBlocks(db, a)).map((b) => [b.id, daysOf(b)]));
      expect(now).toEqual(
        new Map([
          [keep.block, one],
          [more.block, two],
        ]),
      );
      for (const d of [1, 2, 5, 6, 7]) {
        await writeDayPlan(db, a, on(d), clock);
        const falls = [...one, ...two].includes(isoWeekday(on(d)));
        expect(await rows(on(d)), `day ${d}`).toHaveLength(falls ? 1 : 0);
      }
    },
  );

  it("the row of the one that goes, already written on a day to come, is the one kept's", async () => {
    const keep = await saved("Porridge", food, at(480, [1]));
    const gone = await saved("Avena calda", milk, at(480, [4]));
    if (same) await sameNow(gone.id);
    await writeDayPlan(db, a, on(1), clock);
    const [row] = await rows(on(1));
    expect(row!.blockId).toBe(gone.block);
    await join(gone.id, keep.id);
    await writeDayPlan(db, a, on(1), clock);
    const now = await rows(on(1));
    expect(now.map((r) => [r.id, r.blockId])).toEqual([[row!.id, keep.block]]);
  });
});

it("another user's repeats, and another pasto's at the same hour, are left", async () => {
  const mine = a;
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `other${(n += 1)}@example.test`),
  );
  food = await item("food", "Avena");
  const theirs = await saved("Porridge", food, at(480, [1]));
  const b = a;
  a = mine;
  food = await item("food", "Farro");
  const third = await saved("Zuppa", await item("food", "Ceci"), at(480, [2]));
  const keep = await saved("Porridge", food, at(480, [1]));
  const gone = await saved("Avena calda", milk, at(480, [2]));
  await join(gone.id, keep.id);
  expect((await readBlocks(db, a)).map((x) => x.id).sort()).toEqual(
    [keep.block, third.block].sort(),
  );
  expect((await readBlocks(db, b)).map((x) => x.id)).toEqual([theirs.block]);
  const left = await db
    .select()
    .from(s.catalogItems)
    .where(and(eq(s.catalogItems.id, theirs.block), isNull(s.catalogItems.archivedAt)));
  expect(left).toHaveLength(1);
});
