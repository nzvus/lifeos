// A tap as the screen sends it (audit of 24 Dec: time-1, devices-4, devices-7): on a page left open
// over the night it is of the day it is now; steps are added to the count stored; an add whose
// answer was lost, tried again with its id, is stored once. MOD-15, PAT-60, BD-40, ADR-0070.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { trashEntry } from "../entries/trash";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createRoute } from "../movement/routes";
import { logEstimate, logThing, type LogContext } from "./log";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const at = (iso: string, today: string, id?: string): LogContext => ({
  clock,
  now: new Date(iso),
  today,
  choices: [],
  ...(id ? { id } : {}),
});
// 08:00 in Rome
const morning = (id?: string) => at("2026-12-23T07:00:00Z", "2026-12-23", id);
const YESTERDAY = "2026-12-22";

describe("a tap on Oggi", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  beforeEach(() => db.delete(entries));
  afterAll(() => close());

  const rows = () =>
    db
      .select({
        day: entries.day,
        at: entries.startAt,
        kind: entries.kind,
        num: entryValues.num,
      })
      .from(entries)
      .leftJoin(entryValues, eq(entryValues.entryId, entries.id))
      .where(and(isNull(entries.deletedAt), isNull(entries.parentId)))
      .orderBy(asc(entries.createdAt))
      .then((r) =>
        r.map((x) => [x.kind, x.day, x.at?.toISOString() ?? null, Number(x.num)]),
      );
  const water = { key: "kind:water", day: YESTERDAY, minute: null, amount: 250 };
  const steps = (by: number, shown: number, day = "2026-12-23") => ({
    key: "kind:steps",
    day,
    minute: null,
    drawnToday: true,
    more: { by, shown },
  });

  it("on a page drawn yesterday as today is of today, at its minute", async () => {
    await logThing(db, a, { ...water, drawnToday: true }, morning());
    await logEstimate(
      db,
      a,
      { name: "Panino", day: YESTERDAY, minute: null, drawnToday: true },
      morning(),
    );
    const now = "2026-12-23T07:00:00.000Z";
    expect((await rows()).map((r) => r.slice(0, 3))).toEqual([
      ["water", "2026-12-23", now],
      ["meal", "2026-12-23", now],
    ]);
  });

  it("on a day gone opened as such, or at a spot of its hours, stays on that day", async () => {
    await logThing(db, a, water, morning());
    await logThing(db, a, { ...water, drawnToday: true, minute: 1200 }, morning());
    expect((await rows()).map((r) => r.slice(0, 3))).toEqual([
      ["water", YESTERDAY, null],
      ["water", YESTERDAY, "2026-12-22T19:00:00.000Z"],
    ]);
  });

  it("+500 steps are added to the count stored, not to an older one shown", async () => {
    await logThing(
      db,
      a,
      { key: "kind:steps", day: "2026-12-23", minute: 420, amount: 8000 },
      morning(),
    );
    const r = await logThing(db, a, steps(500, 3000), morning());
    expect(r).toMatchObject({ ok: true, count: 8500 });
    // the count shown holds more than the readings (the walks): it is the base
    expect(await logThing(db, a, steps(500, 9000), morning())).toMatchObject({
      count: 9500,
    });
  });

  it("+500 steps on yesterday's page start today's count, not yesterday's again", async () => {
    const r = await logThing(db, a, steps(500, 3000, YESTERDAY), morning());
    expect(r).toMatchObject({ ok: true, count: 500 });
    expect((await rows()).map((x) => x[1])).toEqual(["2026-12-23"]);
  });

  it("steps are added only to a running count, and never less than one", async () => {
    const no = { ok: false, refused: "invalid" };
    expect(await logThing(db, a, steps(0, 10), morning())).toEqual(no);
    expect(await logThing(db, a, steps(NaN, 10), morning())).toEqual(no);
    expect(
      await logThing(db, a, { ...water, more: { by: 1, shown: 0 } }, morning()),
    ).toEqual(no);
  });

  it("an add tried again with its id is stored once, whatever it is", async () => {
    const route = await createRoute(db, a, {
      name: "Casa",
      mode: "walk",
      distanceKm: 1,
      durationMin: 12,
      walkingM: null,
      mapsUrl: null,
    });
    const adds = [
      (c: LogContext) => logThing(db, a, { ...water, drawnToday: true }, c),
      (c: LogContext) => logThing(db, a, steps(500, 0), c),
      (c: LogContext) =>
        logThing(db, a, { key: "item:" + route, day: c.today, minute: null }, c),
      (c: LogContext) =>
        logEstimate(db, a, { name: "Panino", day: c.today, minute: null }, c),
    ];
    for (const add of adds) {
      await db.delete(entries);
      const id = crypto.randomUUID();
      expect(await add(morning(id))).toMatchObject({ ok: true, id });
      const stored = await rows();
      expect(await add(morning(id))).toMatchObject({ ok: true, id, undo: [] });
      const later = at("2026-12-23T07:03:00Z", "2026-12-23", id);
      expect(await add(later)).toMatchObject({ ok: true, id, undo: [] });
      expect(await rows()).toEqual(stored);
    }
  });

  it("the first one deleted since: the add tried again is a new one", async () => {
    const id = crypto.randomUUID();
    await logThing(db, a, water, morning(id));
    await trashEntry(db, a, id);
    const r = await logThing(db, a, water, morning(id));
    expect(r.ok && r.id !== id).toBe(true);
    expect(await rows()).toHaveLength(1);
  });

  it("another person's id answers nothing of theirs", async () => {
    const id = crypto.randomUUID();
    await logThing(db, b, water, morning(id));
    await expect(logThing(db, a, water, morning(id))).rejects.toThrow();
    expect(await rows()).toHaveLength(1);
  });
});
