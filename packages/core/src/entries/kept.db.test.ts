// An hour typed and a state, kept by the entry's own acts (MOD-15, PL-42, PL-44): its tick taken
// back, and its page saved, never lose the one or say the other by themselves. Made-up rows.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
import { updateEntry } from "./write";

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

  it("ticked again elsewhere, it is the same tick; taken back hours later, as it was (W-233)", async () => {
    const id = await planned({ startAt: at(1230) });
    await tick(id, at(1200));
    const all = () => db.select().from(entries).where(eq(entries.id, id));
    const once = await all();
    expect(await tick(id, at(1290))).toBe("done");
    expect(await stands(id)).toEqual(["done", 1200]);
    expect((await all()).length).toBe(once.length);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1230]);
    // the second «taken back» finds it so
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1230]);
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

  it("moved to an hour gone by: planned there, for its part still, before and after a tick", async () => {
    const id = await planned({}, "evening");
    await andUndone(id, () => type(id, 1150));
    expect(await stands(id)).toEqual(["planned", 1150]);
    await tick(id);
    expect(await stands(id)).toEqual(["done", 1200]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1150]);
    expect(await partOf(id)).toBe("evening");
  });

  it("planned at 21:00, moved at 20:00 to 19:00: its tick says done, taken back it is at 19:00", async () => {
    const id = await planned({ startAt: at(1260) });
    await andUndone(id, () => type(id, 1140));
    expect(await stands(id)).toEqual(["planned", 1140]);
    await andUndone(id, () => tick(id));
    expect(await stands(id)).toEqual(["done", 1200]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1140]);
  });

  it("ticked, moved on, then moved to an hour gone by: the last hour typed, not the first plan", async () => {
    const id = await planned({ startAt: at(1230) });
    await tick(id);
    await type(id, 1290);
    await type(id, 1150);
    expect(await stands(id)).toEqual(["planned", 1150]);
    await tick(id);
    expect(await stands(id)).toEqual(["done", 1200]);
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

describe("an entry's page saved says what was typed, never that it was done (MOD-15, PL-42)", () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: NOW }));
  afterAll(() => void vi.useRealTimers());
  /** Its page saved, a note typed; `minute`: its hour there. */
  const save = async (
    id: string,
    minute: number | null,
    status: "planned" | "done" = "planned",
  ) => {
    const { kind, day } = await row(id);
    const startAt = minute === null ? null : at(minute);
    const typed = { kind, day: day as IsoDate, status, startAt, endAt: null };
    const e = { ...typed, note: "con calma", values: [] };
    expect(await updateEntry(db, a, id, e, ["role"])).toBe(true);
    expect((await row(id)).note).toBe("con calma");
    return stands(id);
  };

  it("planned within 20 minutes of now: still planned, its hour kept or moved there", async () => {
    for (const minute of [1200, 1210, 1220, 1230]) {
      const id = await planned({ startAt: at(minute) });
      expect(await save(id, minute)).toEqual(["planned", minute]);
      const moved = await planned({ startAt: at(1300) });
      expect(await save(moved, minute)).toEqual(["planned", minute]);
    }
  });

  it("its hour gone by and left as it was: still to confirm", async () => {
    const id = await planned({ startAt: new Date(at(1100).getTime() + 41_000) });
    expect((await save(id, 1100))[0]).toBe("planned");
  });

  it("given an hour gone by it waits for its tick, put by hand or by its repeat (PL-40)", async () => {
    for (const source of ["typed", "template"] as const) {
      const id = await planned({ startAt: at(1300), source });
      expect(await save(id, 1100)).toEqual(["planned", 1100]);
    }
  });

  it("«Fatto» chosen there, and one done: as before", async () => {
    expect(await save(await planned({ startAt: at(1210) }), 1210, "done")).toEqual([
      "done",
      1210,
    ]);
    const gone = await planned({ startAt: at(1300) });
    expect(await save(gone, 1100, "done")).toEqual(["done", 1100]);
    await untick(gone);
    expect(await stands(gone)).toEqual(["planned", 1100]);
    const done = await planned({ startAt: at(1150), status: "done" });
    expect(await save(done, 1210, "done")).toEqual(["done", 1210]);
    expect(await save(done, 1230, "done")).toEqual(["planned", 1230]);
  });

  it("for a part of the day, given an hour gone by: its tick taken back keeps that hour", async () => {
    const id = await planned({}, "evening");
    expect(await save(id, null)).toEqual(["planned", null]);
    await andUndone(id, () => save(id, 1100));
    expect(await stands(id)).toEqual(["planned", 1100]);
    await tick(id);
    expect(await stands(id)).toEqual(["done", 1200]);
    await untick(id);
    expect(await stands(id)).toEqual(["planned", 1100]);
  });
});
