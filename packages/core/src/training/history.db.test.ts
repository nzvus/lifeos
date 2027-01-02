/**
 * The exercises' histories (PAT-114, DT-30, Q-617 (a), TR-20), on sessions written by hand: whose
 * rows, which days, in what order, from one statement. Each test has its own exercises.
 */
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { counting, createTestDb, createTestUser } from "../db/test-db";
import type { IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { historyOf, readHistoryRows, readTrainingHistory } from "./history";

type Kid = Partial<typeof s.entries.$inferInsert> & {
  place?: { num?: string; text?: string };
};
type Sets = Partial<Record<keyof typeof s.trainingSets.$inferInsert, unknown>>[];

describe("the exercises' histories", () => {
  let db: Db;
  let close: () => Promise<void>;
  let sent: ReturnType<typeof counting>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    sent = counting(t.client);
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  const thing = async (catalog: string, values: Record<string, string> = {}, who = a) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog, name: crypto.randomUUID() })
      .returning({ id: s.catalogItems.id });
    for (const [field, text] of Object.entries(values))
      await db
        .insert(s.catalogValues)
        .values({ userId: who.id, itemId: row!.id, field, text });
    return row!.id;
  };
  const lift = (who = a) => thing("exercise", { muscleGroups: "chest, triceps" }, who);
  const entry = async (kind: string, day: IsoDate, more: Kid = {}, who = a) => {
    const { place, ...own } = more;
    const [row] = await db
      .insert(s.entries)
      .values({ userId: who.id, kind, day, status: "done", ...own })
      .returning({ id: s.entries.id });
    if (place)
      await db
        .insert(s.entryValues)
        .values({ userId: who.id, entryId: row!.id, field: "position", ...place });
    return row!.id;
  };
  const session = (day: IsoDate, more: Kid = {}, who = a) =>
    entry("session", day, more, who);
  /** An exercise done in a session: its sets, 8 reps each where nothing is said. */
  const did = async (
    day: IsoDate,
    itemId: string | null,
    sets: Sets,
    more: Kid,
    who = a,
  ) => {
    const entryId = await entry("session_exercise", day, { itemId, ...more }, who);
    await db.insert(s.trainingSets).values(
      sets.map((x, position) => ({
        userId: who.id,
        entryId,
        position,
        done: true,
        ...x,
      })) as never,
    );
  };
  const read = (ids: string[], day: IsoDate, except: string | null = null, who = a) =>
    readTrainingHistory(db, who, ids, except, day);
  type History = Awaited<ReturnType<typeof read>>;
  const daysOf = (h: History, id: string) => h.byExercise.get(id)?.map((x) => x.day);
  const repsOf = (h: History) =>
    h.sessions.map((x) => x.map((e) => e.map((t) => t.reps)));

  it("a past session whole: its done sets by position, its exercises by theirs, its routine", async () => {
    const [push, press, fly] = [await thing("routine"), await lift(), await lift()];
    const bike = await thing("exercise", { muscleGroups: "chest", kind: "cardio" });
    const parentId = await session("2026-12-10", { itemId: push });
    // sx · dx is one set (TR-13)
    const pair = [
      { reps: 12, side: "left" },
      { reps: 11, side: "right" },
    ];
    await did("2026-12-10", fly, pair, { parentId, place: { num: "2" } });
    const sets = [
      { position: 2, reps: 6, loadKg: "60", rir: 1, durationS: 30 },
      { position: 3, reps: 5, done: false },
      { position: 0, reps: 10, loadKg: "20", warmup: true },
      {
        position: 1,
        reps: 8,
        loadKg: "62.5",
        startedAt: sql`'2026-12-10T10:00:00.999999Z'::timestamptz`,
        endedAt: new Date("2026-12-10T10:00:40Z"),
      },
    ];
    await did("2026-12-10", press, sets, { parentId, place: { num: "1" } });
    await did("2026-12-10", bike, [{ reps: 1 }], { parentId, place: { num: "0" } });
    const h = await read([press, fly], "2026-12-11");
    const none = { loadKg: null, rir: null, warmup: false, side: null, durationS: null };
    const plain = { ...none, startedAt: null, endedAt: null };
    const at = { day: "2026-12-10", sessionId: parentId };
    expect(Object.fromEntries(h.byExercise)).toEqual({
      // a cardio first takes no place (TR-20, TR-50); the press before the fly does
      [press]: [
        {
          ...at,
          place: 0,
          sets: [
            { ...plain, reps: 10, loadKg: "20.00", warmup: true },
            {
              ...none,
              reps: 8,
              loadKg: "62.50",
              startedAt: Date.parse("2026-12-10T10:00:00.999Z"),
              endedAt: Date.parse("2026-12-10T10:00:40Z"),
            },
            { ...plain, reps: 6, loadKg: "60.00", rir: 1, durationS: 30 },
          ],
        },
      ],
      [fly]: [{ ...at, place: 1, sets: [{ ...plain, reps: 11 }] }],
    });
    expect(repsOf(h)).toEqual([[[1], [10, 8, 6], [11]]]);
    // two working sets, a pair, the cardio's
    expect([...h.past]).toEqual([
      [parentId, { day: "2026-12-10", routine: push, work: 4 }],
    ]);
  });

  it("a skipped one is no use, one in the trash or with no exercise is out, one with no session makes none", async () => {
    const [press, squat, row] = [await lift(), await lift(), await lift()];
    const parentId = await session("2026-12-10");
    const deletedAt = new Date();
    await did("2026-12-10", press, [{ reps: 7 }], { parentId, status: "skipped" });
    await did("2026-12-10", row, [{ reps: 6 }], { parentId, deletedAt });
    await did("2026-12-10", null, [{ reps: 5 }], { parentId });
    await did("2026-12-10", row, [{ reps: 4 }], {});
    expect((await read([press, row], "2026-12-11")).past.size).toBe(0);
    const rows = await readHistoryRows(db, a, [press, row], "2026-12-01", "2026-12-11");
    expect(rows.children).toEqual([]);
    await did("2026-12-10", squat, [{ reps: 8 }], { parentId });
    // the session is met by the squat: the skipped one's done sets come with it
    expect(repsOf(await read([press, squat, row], "2026-12-11"))).toEqual([[[7], [8]]]);
  });

  it("an exercise on another day than its session counts on its own", async () => {
    const [press, fly] = [await lift(), await lift()];
    const parentId = await session("2026-12-10");
    await did("2026-12-12", fly, [{}], { parentId });
    await did("2026-12-09", press, [{}], { parentId });
    expect((await read([fly], "2026-12-12")).past.size).toBe(0);
    expect(daysOf(await read([fly], "2026-12-13"), fly)).toEqual(["2026-12-12"]);
    // met by the press, the session brings the fly of the day itself
    const h = await read([press, fly], "2026-12-12");
    expect([daysOf(h, press), daysOf(h, fly)]).toEqual([["2026-12-09"], ["2026-12-12"]]);
  });

  it("no place stored: after the placed, by the instant added, then by id (Q-609 (a))", async () => {
    const press = await lift();
    const parentId = await session("2026-12-10");
    const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
    const at = (n: number) => new Date(Date.UTC(2026, 11, 10, 10, n));
    const kids: [number, Kid][] = [
      [5, { id: id(1), createdAt: at(1) }],
      [4, { id: id(3), createdAt: at(0) }],
      [3, { id: id(2), createdAt: at(0) }],
      [2, { createdAt: at(2), place: { num: "5" } }],
      // a place with no number reads as the first
      [1, { createdAt: at(3), place: { text: "?" } }],
    ];
    for (const [reps, more] of kids)
      await did("2026-12-10", press, [{ reps }], { parentId, ...more });
    expect(repsOf(await read([press], "2026-12-11"))).toEqual([
      [[1], [2], [3], [4], [5]],
    ]);
  });

  it("the sessions oldest first, two of one day in the order added", async () => {
    const press = await lift();
    for (const [reps, day, minute] of [
      [4, "2026-12-11", 0],
      [3, "2026-12-10", 2],
      [2, "2026-12-10", 1],
      [1, "2026-12-09", 3],
    ] as const) {
      const createdAt = new Date(Date.UTC(2026, 11, 12, 10, minute));
      await did(day, press, [{ reps }], { parentId: await session(day), createdAt });
    }
    const h = await read([press], "2026-12-20");
    expect(repsOf(h)).toEqual([[[1]], [[2]], [[3]], [[4]]]);
    expect(h.byExercise.get(press)!.map((x) => x.sets[0]!.reps)).toEqual([1, 2, 3, 4]);
  });

  it("one read, two histories: the day −120 in and −121 out, before the session and with it (Q-617 (a))", async () => {
    const press = await lift();
    for (const day of ["2026-08-21", "2026-08-22", "2026-08-23"])
      await did(day, press, [{}], { parentId: await session(day) });
    const parentId = await session("2026-12-20");
    // one of its own on the day before: only `except` leaves it out
    await did("2026-12-19", press, [{}], { parentId });
    await did("2026-12-20", press, [{}], { parentId });
    // another of the same day comes with it, never before it
    await did("2026-12-20", press, [{}], { parentId: await session("2026-12-20") });
    await did("2026-12-21", press, [{}], { parentId: await session("2026-12-21") });
    const rows = await readHistoryRows(db, a, [press], "2026-08-22", "2026-12-21");
    const mine = ["2026-12-19", "2026-12-20", "2026-12-20"];
    expect(rows.uses.map((u) => u.day)).toEqual(["2026-08-22", "2026-08-23", ...mine]);
    const before = historyOf(rows, [press], parentId, "2026-12-20");
    expect(daysOf(before, press)).toEqual(["2026-08-22", "2026-08-23"]);
    expect(await read([press], "2026-12-20", parentId)).toEqual(before);
    const withIt = historyOf(rows, [press], null, "2026-12-21");
    expect(daysOf(withIt, press)).toEqual(["2026-08-23", ...mine]);
  });

  it("his rows only (DT-30), in one statement, none with no exercise", async () => {
    const [mine, theirs] = [await lift(), await lift(b)];
    await did("2026-12-10", mine, [{}], { parentId: await session("2026-12-10") });
    const parentId = await session("2026-12-10", {}, b);
    await did("2026-12-10", theirs, [{}], { parentId }, b);
    sent.n = 0;
    const h = await read([mine, theirs, mine], "2026-12-11");
    expect(sent.n).toBe(1);
    expect([[...h.byExercise.keys()], h.past.size]).toEqual([[mine], 1]);
    expect((await read([], "2026-12-11")).past.size).toBe(0);
    expect(sent.n).toBe(1);
  });
});
