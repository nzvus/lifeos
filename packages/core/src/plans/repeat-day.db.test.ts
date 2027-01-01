// A repeat acted on from a day (PL-44, PL-40, W-219; change 2026-12-26-front-map, calendar.md):
// one day taken out, its hour or its tick with no entry there yet, the whole repeat by its blocco,
// a thing put on a day and repeated from it. Each one command: undone whole or refused whole.
import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { restoreEntry, setEntryStatus, trashEntry } from "../entries";
import { DAY_PART } from "../entries/day-part";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setReadiness } from "../training/write";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { recorded } from "../verbs/undo";
import { revive } from "../verbs/writer";
import { readBlocks } from "./blocks";
import { repeatEntry, type RepeatWhen } from "./repeat";
import {
  changeRepeatOf,
  onRepeatDay,
  putAndRepeat,
  readRepeatOf,
  skipDay,
  stopRepeatOf,
} from "./repeat-day";
import { plannedRows, readPlanDay, writeDayPlan } from "./write-day";
import { at8, clock, EVERY_DAY, NOW, on, p, repeatBed, TODAY } from "./test-repeat";

describe("a repeat from a day", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let food: string;
  let n = 0;
  const { item, put, repeated, routine, rows } = repeatBed(() => ({ db, a, food }));
  const user = async () =>
    ownerFromVerifiedSession(
      await createTestUser(db as never, `day${(n += 1)}@example.test`),
    );
  // a database a test: each read checks again every answer its database gave before
  // (`db/conditional.ts`, `sweep`), so the last tests paid for all of them
  afterEach(() => close());
  beforeEach(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = await user();
    food = await item("food", "Avena");
  });

  const all = () => ownerTables(db, a);
  /** What a day shows: its live entries, and what repeats fill it with, worked out. */
  const shows = async (day: IsoDate) => {
    return [(await rows(day)).length, (await plan(day)).length];
  };
  const plan = async (day: IsoDate) => {
    const { held, input } = await readPlanDay(db, a, day, clock);
    return (await plannedRows(db, a, day, clock, held, input)).map((r) => r.e);
  };
  /** The repeat changed: by its blocco, or from an entry of it. */
  const join = (
    from: string,
    id: string,
    blockId: string,
    when: RepeatWhen,
  ): Promise<unknown> =>
    from === "from an entry"
      ? repeatEntry(db, a, { id, when, amounts: false, ...p })
      : changeRepeatOf(db, a, { blockId, when, ...p });
  const minuteOf = (r: { startAt: Date | null }, day: IsoDate) =>
    r.startAt && (r.startAt.getTime() - instantAt(day, 0, clock).getTime()) / 60_000;
  /** Done, seen to change something, then undone whole; what it answered. */
  const andUndone = async <T>(fn: () => Promise<T>) => {
    const before = await all();
    const { value, changes } = await recorded(fn);
    const after = await all();
    expect(after).not.toEqual(before);
    expect(await undo(db, a, changes)).toMatchObject({ ok: true });
    expect(await all()).toEqual(before);
    return value;
  };
  /** Refused for this, and nothing written. */
  const refused = async (why: string, fn: () => Promise<unknown>) => {
    const before = await all();
    expect(await fn()).toMatchObject({ ok: false, refused: why });
    expect(await all()).toEqual(before);
  };
  const runningSet = async (session: string) => {
    const [part] = await db
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(eq(s.entries.parentId, session));
    await db
      .insert(s.trainingSets)
      .values({ userId: a.id, entryId: part!.id, position: 0, reps: 5 });
  };

  describe("skipDay: one day taken out", () => {
    const D = on(3);
    const skip = (blockId: string, day = D, owner = a) =>
      skipDay(db, owner, { blockId, day, ...p });

    it("a day to come only the repeat fills: empty, opened as today too; the day after repeats", async () => {
      const b = await repeated();
      expect(await shows(D)).toEqual([0, 1]);
      expect(await andUndone(() => skip(b))).toEqual({ ok: true, before: [] });
      expect(await shows(D)).toEqual([0, 1]);
      await skip(b);
      expect(await shows(D)).toEqual([0, 0]);
      expect(await writeDayPlan(db, a, D, clock)).toBe(0);
      expect(await shows(on(4))).toEqual([0, 1]);
    });

    it("given back from the Cestino the day has it again, planned, once", async () => {
      const b = await repeated();
      await skip(b);
      const [gone] = await db
        .select()
        .from(s.entries)
        .where(and(eq(s.entries.userId, a.id), eq(s.entries.day, D)));
      expect(await restoreEntry(db, a, gone!.id)).toBe(true);
      expect(await shows(D)).toEqual([1, 0]);
      expect((await rows(D))[0]).toMatchObject({ status: "planned", blockId: b });
      expect(minuteOf((await rows(D))[0]!, D)).toBe(480);
    });

    it("today, written by Oggi or not: its planned row goes and is not written again", async () => {
      const b = await repeated(on(-1));
      await andUndone(() => skip(b, TODAY));
      expect(await writeDayPlan(db, a, TODAY, clock)).toBe(1);
      expect(await andUndone(() => skip(b, TODAY))).toMatchObject({ ok: true });
      await skip(b, TODAY);
      expect(await writeDayPlan(db, a, TODAY, clock)).toBe(0);
      expect(await shows(TODAY)).toEqual([0, 0]);
    });

    it("out already: nothing is written", async () => {
      const b = await repeated();
      await skip(b);
      const before = await all();
      expect(await skip(b)).toEqual({ ok: true, before: [] });
      expect(await all()).toEqual(before);
    });

    it.each([D, TODAY])(
      "planned by hand over it, both go for that day (%s)",
      async (day) => {
        const b = await repeated(on(-1));
        await put(day);
        expect(await shows(day)).toEqual([1, 0]);
        await andUndone(() => skip(b, day));
        await skip(b, day);
        expect(await shows(day)).toEqual([0, 0]);
        expect(await writeDayPlan(db, a, day, clock)).toBe(0);
        expect(await shows(on(4))).toEqual([0, 1]);
      },
    );

    it("of two hand-made ones only the one that stands for it goes", async () => {
      const b = await repeated();
      await put(D);
      await put(D);
      await skip(b);
      expect(await shows(D)).toEqual([1, 0]);
    });

    it("of two repeats of the thing, the other stays", async () => {
      const b = await repeated();
      const at20: RepeatWhen = { days: EVERY_DAY, at: { minute: 1200 } };
      await repeated(TODAY, at20);
      expect(await shows(D)).toEqual([0, 2]);
      await skip(b);
      expect(await shows(D)).toEqual([0, 1]);
    });

    it("the entry it was made from, standing for another repeat too: neither fills the day", async () => {
      const b = await repeated(D);
      await repeated(TODAY, { days: EVERY_DAY, at: { minute: 1200 } });
      expect(await shows(D)).toEqual([1, 0]);
      await andUndone(() => skip(b));
      await skip(b);
      expect(await shows(D)).toEqual([0, 0]);
      expect(await shows(on(4))).toEqual([0, 2]);
    });

    it("done, begun, gone or not one of its days: refused, nothing written", async () => {
      const b = await repeated(on(-1), { days: [3, 4], at: { minute: 480 } });
      await refused("past", () => skip(b, on(-1)));
      await refused("not_due", () => skip(b, D));
      await put(TODAY, "done");
      await refused("done", () => skip(b, TODAY));
      await writeDayPlan(db, a, on(1), clock);
      await setEntryStatus(db, a, (await rows(on(1)))[0]!.id, "done");
      await refused("done", () => skip(b, on(1)));
    });

    it("a scheda: its exercises with it; one that runs is not taken out", async () => {
      const push = await routine();
      const r = await putAndRepeat(db, a, {
        ...{ key: "item:" + push, day: on(1), when: at8, ...p },
      });
      const b = r.ok ? r.blockId : "";
      await andUndone(() => skip(b));
      await writeDayPlan(db, a, D, clock);
      const session = (await rows(D))[0]!.id;
      // begun with how ready one feels, no set yet: it stays too, and says so
      expect(await setReadiness(db, a, session, 4)).toBe(true);
      await refused("running", () => skip(b));
      await setReadiness(db, a, session, null);
      await runningSet(session);
      await refused("running", () => skip(b));
    });

    it("another user's repeat: refused, theirs as it was", async () => {
      const b = await repeated();
      const stranger = await user();
      await refused("gone", () => skip(b, D, stranger));
      expect(await rows(D, stranger)).toEqual([]);
    });

    it("asked again after its answer was lost: stored once, its «Annulla» known", async () => {
      const b = await repeated();
      const before = await all();
      const ask = { id: crypto.randomUUID(), lost: [] };
      const say = () => skipDay(db, a, { blockId: b, day: D, ...p, asked: ask });
      await say();
      const once = await all();
      const again = await say();
      expect(await all()).toEqual(once);
      expect(await undo(db, a, again.ok ? again.before.map(revive) : [])).toMatchObject({
        ok: true,
      });
      expect(await all()).toEqual(before);
    });

    it.each(["by its blocco", "from an entry"])(
      "it stays skipped when its repeat joins another, unless the other filled it too (%s)",
      async (from) => {
        const sat = { days: [6], at: { minute: 600 } };
        const fri = { days: [5], at: { minute: 600 } };
        for (const [other, day] of [
          [fri, [0, 0]],
          [sat, [0, 1]],
        ] as const) {
          a = await user();
          food = await item("food", "Avena");
          const b = await repeated(on(-1), { days: [4, 6], at: { minute: 480 } });
          const [entry] = await rows(on(-1));
          const into = await repeated(on(-1), other);
          await skip(b);
          expect(await shows(D)).toEqual(day);
          const when: RepeatWhen = { days: [4, 6], at: { minute: 600 } };
          await andUndone(() => join(from, entry!.id, b, when));
          await join(from, entry!.id, b, when);
          expect((await readBlocks(db, a)).map((x) => x.id)).toEqual([into]);
          expect(await shows(D)).toEqual(day);
          expect(await writeDayPlan(db, a, D, clock)).toBe(day[1]);
          expect(await shows(on(1))).toEqual([0, 1]);
          expect(await shows(on(10))).toEqual([0, 1]);
        }
      },
    );

    it("one put by hand over it and taken out already: out, nothing more is written", async () => {
      const b = await repeated();
      await trashEntry(db, a, await put(D));
      expect(await shows(D)).toEqual([0, 0]);
      const before = await all();
      expect(await skip(b)).toEqual({ ok: true, before: [] });
      await refused("out", () =>
        onRepeatDay(db, a, {
          blockId: b,
          day: D,
          act: { do: "time", minute: 600 },
          ...p,
        }),
      );
      expect(await all()).toEqual(before);
    });

    /** Oats at eight and at twenty, each a repeat: both fill `D`. */
    const twice = async () => [
      await repeated(),
      await repeated(TODAY, { days: EVERY_DAY, at: { minute: 1200 } }),
    ];
    // taken out after the repeats were made, as it is on the screen
    const now = () => ({ day: D, ...p, at: new Date() });

    it("two repeats, one of them under a hand-made one: the other still fills the day", async () => {
      const [b] = await twice();
      await put(D, "planned", food, 840);
      expect(await shows(D)).toEqual([1, 1]);
      await andUndone(() => skipDay(db, a, { blockId: b!, ...now() }));
      await skipDay(db, a, { blockId: b!, ...now() });
      expect(await shows(D)).toEqual([0, 1]);
      expect((await plan(D))[0]).toMatchObject({
        blockId: expect.not.stringMatching(b!),
      });
    });

    it.each([0, 1])(
      "two repeats under two hand-made ones: one goes, the other stays (%i)",
      async (i) => {
        const both = await twice();
        await put(D, "planned", food, 840);
        await put(D, "planned", food, 900);
        expect(await shows(D)).toEqual([2, 0]);
        await skipDay(db, a, { blockId: both[i]!, ...now() });
        expect(await shows(D)).toEqual([1, 0]);
      },
    );

    it("one put by hand and taken out before, then put again: the other repeat still fills the day", async () => {
      const [b] = await twice();
      await trashEntry(db, a, await put(D, "planned", food, 840));
      expect(await shows(D)).toEqual([0, 1]);
      await put(D, "planned", food, 840);
      expect(await shows(D)).toEqual([1, 1]);
      await skipDay(db, a, { blockId: b!, ...now() });
      expect(await shows(D)).toEqual([0, 1]);
    });

    it("the hand-made one given back: it stands for the repeat again, once", async () => {
      const b = await repeated();
      const id = await put(D);
      await skip(b);
      expect(await restoreEntry(db, a, id)).toBe(true);
      expect((await rows(D)).map((r) => r.id)).toEqual([id]);
      expect(await shows(D)).toEqual([1, 0]);
    });
  });

  describe("onRepeatDay: a day of it with no entry yet", () => {
    const D = on(3);
    type Act = Parameters<typeof onRepeatDay>[2]["act"];
    const act = (blockId: string, day: IsoDate, a1: Act, owner = a) =>
      onRepeatDay(db, owner, { blockId, day, act: a1, ...p });
    const at10: Act = { do: "time", minute: 600 };

    it("another hour, that day only, still planned; the repeat as it was", async () => {
      const b = await repeated();
      await andUndone(() => act(b, D, at10));
      await act(b, D, at10);
      expect(await shows(D)).toEqual([1, 0]);
      const [r] = await rows(D);
      expect([r!.status, minuteOf(r!, D)]).toEqual(["planned", 600]);
      expect(await shows(on(4))).toEqual([0, 1]);
      expect(await readRepeatOf(db, a, b)).toMatchObject(at8);
    });

    it("today at an hour gone by it stays planned: only its tick says done", async () => {
      const b = await repeated(on(-1));
      await act(b, TODAY, at10);
      expect((await rows(TODAY))[0]).toMatchObject({ status: "planned" });
    });

    it("done today, at the tick, the planned hour kept; not on a day to come", async () => {
      const b = await repeated(on(-1));
      const r = await andUndone(() => act(b, TODAY, { do: "done" }));
      expect(r).toMatchObject({ ok: true });
      await act(b, TODAY, { do: "done" });
      expect(await rows(TODAY)).toMatchObject([{ status: "done", startAt: NOW }]);
      await refused("done", () => act(b, TODAY, { do: "done" }));
      await refused("not_today", () => act(b, D, { do: "done" }));
    });

    it("a scheda started: its session is there with its exercises", async () => {
      const push = await routine();
      const [e] = await db
        .insert(s.entries)
        .values({
          ...{ userId: a.id, kind: "session", day: on(-1), status: "done" as const },
          itemId: push,
        })
        .returning();
      const when = { id: e!.id, when: at8, amounts: false, ...p, today: on(-1) };
      const r = await repeatEntry(db, a, when);
      const got = await act(r.ok ? r.blockId : "", TODAY, { do: "start" });
      const parts = await db
        .select()
        .from(s.entries)
        .where(eq(s.entries.parentId, got.ok ? got.id : ""));
      expect(parts).toHaveLength(1);
      expect(await rows(TODAY)).toMatchObject([{ status: "planned", itemId: push }]);
    });

    it("Oggi wrote it since: that row, never a second", async () => {
      const b = await repeated();
      await writeDayPlan(db, a, D, clock);
      const [r] = await rows(D);
      expect(await act(b, D, at10)).toMatchObject({ ok: true, id: r!.id });
      expect(await shows(D)).toEqual([1, 0]);
    });

    it("taken out, put by hand, not its day, gone, another user's: refused", async () => {
      const b = await repeated(TODAY, { days: [4, 6], at: { minute: 480 } });
      await refused("past", () => act(b, on(-1), at10));
      await refused("not_due", () => act(b, on(2), at10));
      const stranger = await user();
      await refused("gone", () => act(b, D, at10, stranger));
      await put(on(1));
      await refused("there", () => act(b, on(1), at10));
      await skipDay(db, a, { blockId: b, day: D, ...p });
      await refused("out", () => act(b, D, at10));
    });

    it("asked again after its answer was lost: the same row", async () => {
      const b = await repeated();
      const ask = { id: crypto.randomUUID(), lost: [] };
      const say = () =>
        onRepeatDay(db, a, { blockId: b, day: D, act: at10, ...p, asked: ask });
      const [first, again] = [await say(), await say()];
      expect(again).toMatchObject({ ok: true, id: first.ok ? first.id : "" });
      expect(await shows(D)).toEqual([1, 0]);
    });
  });

  describe("the whole repeat, by its blocco", () => {
    const D = on(3);
    const change = (blockId: string, when: RepeatWhen, owner = a) =>
      changeRepeatOf(db, owner, { blockId, when, ...p });
    const fromOf = async (id: string) =>
      (await readBlocks(db, a)).find((b) => b.id === id)?.from;

    it("read: its days and hour, nothing written; stopped or another's: none", async () => {
      const b = await repeated(TODAY, { days: [1, 6], at: { part: "evening" } });
      const before = await all();
      expect(await readRepeatOf(db, a, b)).toEqual({
        ...{ days: [1, 6], at: { part: "evening" }, differs: false },
      });
      expect(await all()).toEqual(before);
      expect(await readRepeatOf(db, await user(), b)).toBeNull();
      await stopRepeatOf(db, a, { blockId: b, ...p });
      expect(await readRepeatOf(db, a, b)).toBeNull();
    });

    it("changed: from tomorrow; today's row stays as it is, written by Oggi or not", async () => {
      for (const opened of [true, false]) {
        a = await user();
        food = await item("food", "Avena");
        const b = await repeated(on(-1));
        if (opened) await writeDayPlan(db, a, TODAY, clock);
        const when: RepeatWhen = { days: [5], at: { minute: 600 } };
        await andUndone(() => change(b, when));
        expect(await change(b, when)).toMatchObject({
          ...{ ok: true, blockId: b, name: "Avena", days: [5], first: on(2) },
        });
        const [r] = await rows(TODAY);
        expect([r!.status, minuteOf(r!, TODAY)]).toEqual(["planned", 480]);
        expect(await shows(TODAY)).toEqual([1, 0]);
        expect([await shows(on(1)), await shows(on(2))]).toEqual([
          [0, 0],
          [0, 1],
        ]);
      }
    });

    it("one not yet begun keeps its first day", async () => {
      const b = await repeated(on(4));
      expect(await change(b, { days: EVERY_DAY, at: { minute: 600 } })).toMatchObject({
        first: on(5),
      });
      expect(await fromOf(b)).toBe(on(5));
      expect(await shows(on(3))).toEqual([0, 0]);
    });

    it("moved onto another repeat of the thing: one, on the days of both; today keeps both", async () => {
      const b = await repeated(on(-1), { days: [3, 4], at: { minute: 480 } });
      const other = await repeated(on(-1), { days: [3, 6], at: { minute: 600 } });
      const onto: RepeatWhen = { days: [4], at: { minute: 600 } };
      await andUndone(() => change(b, onto));
      expect(await change(b, onto)).toMatchObject({ blockId: other, days: [3, 4, 6] });
      expect((await readBlocks(db, a)).map((x) => x.id)).toEqual([other]);
      expect(await shows(TODAY)).toEqual([2, 0]);
      expect(await shows(on(1))).toEqual([0, 1]);
    });

    it("stopped: no day after shows it, the done stays; a session that runs stops it", async () => {
      const b = await repeated(on(-1));
      await andUndone(() => stopRepeatOf(db, a, { blockId: b, ...p }));
      await stopRepeatOf(db, a, { blockId: b, ...p });
      expect(await shows(on(1))).toEqual([0, 0]);
      expect(await rows(on(-1))).toHaveLength(1);
      await refused("gone", () => stopRepeatOf(db, a, { blockId: b, ...p }));
      const push = await routine();
      const r = await putAndRepeat(db, a, {
        ...{ key: "item:" + push, day: on(1), when: at8, ...p },
      });
      const its = { blockId: r.ok ? r.blockId : "", ...p, today: on(2) };
      await writeDayPlan(db, a, on(2), clock);
      await runningSet((await rows(on(2)))[0]!.id);
      await refused("running", () => stopRepeatOf(db, a, its));
    });

    it("another user's: refused, theirs as it was", async () => {
      const b = await repeated();
      const stranger = await user();
      await refused("gone", () => change(b, at8, stranger));
      await refused("gone", () => stopRepeatOf(db, stranger, { blockId: b, ...p }));
    });

    it.each(["by its blocco", "from an entry"])(
      "an hour moved for one day to come stays when the repeat changes or joins another; the others take the new one (%s)",
      async (from) => {
        for (const joins of [false, true]) {
          a = await user();
          food = await item("food", "Avena");
          const b = await repeated(on(-1));
          const [entry] = await rows(on(-1));
          if (joins) await repeated(on(-1), { days: [7], at: { minute: 720 } });
          for (const k of [2, 3, 5]) await writeDayPlan(db, a, on(k), clock);
          for (const k of [3, 5])
            await onRepeatDay(db, a, {
              ...{ blockId: b, day: on(k), act: { do: "time", minute: 600 }, ...p },
            });
          // its weekday taken off, too: what was put on that day by hand stays (Monday, on(5))
          const when: RepeatWhen = { days: [2, 3, 4, 5, 6, 7], at: { minute: 720 } };
          await andUndone(() => join(from, entry!.id, b, when));
          await join(from, entry!.id, b, when);
          const at = async (k: number) =>
            (await rows(on(k))).map((x) => [x.status, minuteOf(x, on(k))]);
          expect([await at(2), await at(3), await at(5)]).toEqual([
            [["planned", 720]],
            [["planned", 600]],
            [["planned", 600]],
          ]);
          expect(await shows(on(3))).toEqual([1, 0]);
        }
      },
    );

    it("given another part of the day, or an hour in place of one, that day keeps it", async () => {
      const b = await repeated(on(-1), { days: EVERY_DAY, at: { part: "morning" } });
      for (const k of [2, 3]) await writeDayPlan(db, a, on(k), clock);
      const act = { do: "time", minute: 600 } as const;
      await onRepeatDay(db, a, { blockId: b, day: D, act, ...p });
      await change(b, { days: EVERY_DAY, at: { part: "evening" } });
      expect(minuteOf((await rows(D))[0]!, D)).toBe(600);
      const [v] = await db
        .select()
        .from(s.entryValues)
        .where(eq(s.entryValues.entryId, (await rows(on(2)))[0]!.id));
      expect(v).toMatchObject({ field: DAY_PART, text: "evening" });
    });
  });

  describe("putAndRepeat: put on an empty day and repeated from it", () => {
    const D = on(3); // a Saturday
    const make = (day: IsoDate, when: RepeatWhen, key = "item:" + food, owner = a) =>
      putAndRepeat(db, owner, { key, day, when, ...p });

    it("one planned use on that day, the repeat from the day after it, none before", async () => {
      await andUndone(() => make(D, at8));
      const r = await make(D, at8);
      const [e] = await rows(D);
      expect(r).toMatchObject({ ok: true, name: "Avena", first: D, id: e!.id });
      expect([e!.status, minuteOf(e!, D)]).toEqual(["planned", 480]);
      const days = [1, 2, 3, 4].map((k) => shows(on(k)));
      expect(await Promise.all(days)).toEqual([
        [0, 0],
        [0, 0],
        [1, 0],
        [0, 1],
      ]);
    });

    it("a weekday not chosen: nothing on the day, the answer says the first one", async () => {
      const mondays: RepeatWhen = { days: [1], at: { minute: 480 } };
      await andUndone(() => make(D, mondays));
      expect(await make(D, mondays)).toMatchObject({ ok: true, id: null, first: on(5) });
      expect(await db.select().from(s.entries).where(eq(s.entries.userId, a.id))).toEqual(
        [],
      );
      expect([await shows(D), await shows(on(5))]).toEqual([
        [0, 0],
        [0, 1],
      ]);
    });

    it("today only while the hour is still to come, or the part not over; never a fatto", async () => {
      const cases: [RepeatWhen["at"], boolean][] = [
        [{ minute: 1320 }, true], // 22:00, at 20:00
        [{ minute: 1210 }, false], // 20:10, inside the slack that counts as now
        [{ minute: 480 }, false],
        [{ minute: 60 }, true], // 01:00, the night of this day
        [{ part: "evening" }, true],
        [{ part: "morning" }, false],
      ];
      for (const [at, stays] of cases) {
        a = await user();
        food = await item("food", "Avena");
        const r = await make(TODAY, { days: EVERY_DAY, at });
        const got = await rows(TODAY);
        const said = JSON.stringify(at);
        expect(
          got.map((e) => e.status),
          said,
        ).toEqual(stays ? ["planned"] : []);
        expect(r, said).toMatchObject({ first: stays ? TODAY : on(1) });
        expect(await shows(on(1)), said).toEqual([0, 1]);
      }
    });

    it("a part of the day: no hour made up", async () => {
      const r = await make(D, { days: EVERY_DAY, at: { part: "morning" } });
      const [e] = await rows(D);
      expect(e!.startAt).toBeNull();
      const v = await db
        .select()
        .from(s.entryValues)
        .where(and(eq(s.entryValues.entryId, e!.id), eq(s.entryValues.field, DAY_PART)));
      expect(v).toMatchObject([{ text: "morning" }]);
      expect(await readRepeatOf(db, a, r.ok ? r.blockId : "")).toMatchObject({
        at: { part: "morning" },
      });
    });

    it("a scheda, with its exercises; not put, no exercise is left behind", async () => {
      const key = "item:" + (await routine());
      await andUndone(() => make(D, at8, key));
      await andUndone(() => make(D, { days: [1], at: { part: "evening" } }, key));
      await make(D, { days: [1], at: { minute: 480 } }, key);
      expect(await db.select().from(s.entries).where(eq(s.entries.userId, a.id))).toEqual(
        [],
      );
      expect(await shows(on(5))).toEqual([0, 1]);
    });

    it("a scheda repeated for a part of the day is written on its days, and skipped", async () => {
      const push = await routine();
      const when: RepeatWhen = { days: EVERY_DAY, at: { part: "evening" } };
      const r = await make(on(1), when, "item:" + push);
      const blockId = r.ok ? r.blockId : "";
      expect(await shows(on(2))).toEqual([0, 1]);
      expect(await writeDayPlan(db, a, on(2), clock)).toBe(1);
      const [e] = await rows(on(2));
      expect(e).toMatchObject({ kind: "session", status: "planned", startAt: null });
      const v = await db
        .select()
        .from(s.entryValues)
        .where(eq(s.entryValues.entryId, e!.id));
      expect(v).toMatchObject([{ field: DAY_PART, text: "evening" }]);
      expect(
        await db.select().from(s.entries).where(eq(s.entries.parentId, e!.id)),
      ).toHaveLength(1);
      expect(await skipDay(db, a, { blockId, day: D, ...p })).toMatchObject({ ok: true });
      expect(await shows(D)).toEqual([0, 0]);
    });

    it("it repeats already, is on the day, a day gone, no thing to repeat: refused", async () => {
      await refused("past", () => make(on(-1), at8));
      const [gone] = await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "route", name: "Parco", archivedAt: NOW })
        .returning({ id: s.catalogItems.id });
      await refused("cannot", () => make(D, at8, "item:" + gone!.id));
      await refused("cannot", () => make(D, at8, "kind:water"));
      await put(D);
      await refused("there", () => make(D, at8));
      const b = await repeated();
      await refused("repeats", () => make(on(5), { days: [1], at: { minute: 900 } }));
      expect(await make(on(5), at8)).toMatchObject({ blockId: b });
    });

    it("another user's thing: refused, nothing written on either side", async () => {
      const stranger = await user();
      await refused("cannot", () => make(D, at8, "item:" + food, stranger));
      expect(await readBlocks(db, stranger)).toEqual([]);
      expect(await rows(D, stranger)).toEqual([]);
    });

    it("asked again after its answer was lost: stored once, the same answer", async () => {
      for (const when of [at8, { days: [1], at: { minute: 480 } }]) {
        a = await user();
        food = await item("food", "Avena");
        const before = await all();
        const asked = { id: crypto.randomUUID(), lost: [] };
        const say = () =>
          putAndRepeat(db, a, { key: "item:" + food, day: D, when, ...p, asked });
        const first = await say();
        const once = await all();
        const again = await say();
        expect(await all()).toEqual(once);
        expect({ ...again, before: [] }).toEqual(first);
        expect(await undo(db, a, again.ok ? again.before.map(revive) : [])).toMatchObject(
          {
            ok: true,
          },
        );
        expect(await all()).toEqual(before);
      }
    });
  });
});
