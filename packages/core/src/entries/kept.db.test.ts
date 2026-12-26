// An hour typed and a state, kept by the entry's own acts (MOD-15, PL-42, PL-44): its tick taken
// back, and its page saved, never lose the one or say the other by themselves. Made-up rows.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { recorded } from "../verbs/undo";
import { DAY_PART } from "./day-part";
import { setEntryStatus } from "./status";
import { moveEntry, setEntryTime } from "./times";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-11-11" as IsoDate;
const TOMORROW = "2026-11-12" as IsoDate;
const at = (minute: number, day = TODAY) => instantAt(day, minute, clock);
const NOW = at(1200); // 20:00

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "kept@example.test"));
});
afterAll(() => close());
beforeEach(() => db.delete(entries));

type Row = Partial<typeof entries.$inferInsert>;
/** Planned today; `part`: for that part of the day, with no hour. */
const planned = async (more: Row = {}, part?: string) => {
  const [r] = await db
    .insert(entries)
    .values({ userId: a.id, kind: "meal", day: TODAY, status: "planned", ...more })
    .returning({ id: entries.id });
  if (part)
    await db
      .insert(entryValues)
      .values({ userId: a.id, entryId: r!.id, field: DAY_PART, text: part });
  return r!.id;
};
const row = async (id: string) =>
  (await db.select().from(entries).where(eq(entries.id, id)))[0]!;
const stands = async (id: string) => {
  const { status, startAt } = await row(id);
  return [status, startAt && (startAt.getTime() - at(0).getTime()) / 60_000];
};
const partOf = async (id: string) =>
  (
    await db
      .select({ text: entryValues.text })
      .from(entryValues)
      .where(and(eq(entryValues.entryId, id), eq(entryValues.field, DAY_PART)))
  )[0]?.text;
const type = (id: string, minute: number, now = NOW) =>
  setEntryTime(db, a, id, minute, clock, now);
const tick = (id: string, now = NOW, today = TODAY) =>
  setEntryStatus(db, a, id, "done", { at: now, today });
const untick = (id: string) => setEntryStatus(db, a, id, "planned");

/** Done, then given back: the rows as they were. */
const andUndone = async (id: string, fn: () => Promise<unknown>) => {
  const all = async () => [
    await row(id),
    await db.select().from(entryValues).where(eq(entryValues.entryId, id)),
  ];
  const before = await all();
  const done = await recorded(fn);
  expect(await all()).not.toEqual(before);
  expect((await undo(db, a, done.changes)).ok).toBe(true);
  expect(await all()).toEqual(before);
  await fn();
};

describe("for a part of the day, then given an hour: its tick taken back keeps the hour (PL-44)", () => {
  it("ticked today, at the tick's time: the hour typed is back, for its part still", async () => {
    const id = await planned({}, "evening");
    await type(id, 1290);
    await tick(id);
    expect(await stands(id)).toEqual(["done", 1200]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1290]);
    expect(await partOf(id)).toBe("evening");
  });

  it("ticked the day after, by the rail's clock or by «Sposta»", async () => {
    for (const move of [
      (id: string) => type(id, 1290),
      (id: string) => moveEntry(db, a, id, at(1290), null),
    ]) {
      const id = await planned({}, "evening");
      await move(id);
      await andUndone(id, () => tick(id, at(600, TOMORROW), TOMORROW));
      expect(await stands(id)).toEqual(["done", 1290]);
      await untick(id);
      expect(await stands(id)).toEqual(["planned", 1290]);
    }
  });

  it("an appointment, which keeps its hour when ticked", async () => {
    const id = await planned({}, "evening");
    await db
      .insert(entryValues)
      .values({ userId: a.id, entryId: id, field: "timeMode", text: "fixed" });
    await type(id, 1290);
    await tick(id);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1290]);
  });

  it("moved to an hour gone by, so done: taken back, it is at that hour", async () => {
    const id = await planned({}, "evening");
    await andUndone(id, () => type(id, 1150));
    expect(await stands(id)).toEqual(["done", 1150]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1150]);
  });

  it("ticked, moved on, then moved to an hour gone by: the last hour typed, not the first plan", async () => {
    const id = await planned({ startAt: at(1230) });
    await tick(id);
    await type(id, 1290);
    await type(id, 1150);
    expect(await stands(id)).toEqual(["done", 1150]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1150]);
  });

  it("no hour typed: the tick's own goes with the tick, one corrected after it too", async () => {
    const id = await planned({}, "evening");
    await tick(id);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", null]);
    await tick(id);
    await type(id, 1190);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", null]);
    expect(await partOf(id)).toBe("evening");
  });
});
