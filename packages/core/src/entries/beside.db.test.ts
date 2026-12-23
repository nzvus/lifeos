// BD-40, W-256: a count typed on the row a device wrote is the user's own reading beside it, and
// the device's day goes on. Made-up rows.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bandFacts } from "../band";
import { minutes, night, none, ROME } from "../band/test-band";
import { putBandVerb } from "../band/write";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readNumbers } from "../goals/read";
import { totalByDay } from "../engines/signals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { call, run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { setEntryNumVerb } from "./values";
import { readingOf, setEntryNum, updateEntry } from "./index";
import { setEntryTime } from "./times";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(entries);
});

/** The band read up to an hour of 11 June: 10 steps at the middle of every hour from 06:30 UTC. */
const putTo = (hour: number) => {
  const moved = Object.fromEntries(
    Array.from({ length: hour - 6 }, (_, i) => [
      `2026-06-11T${String(i + 6).padStart(2, "0")}:30Z`,
      10,
    ]),
  );
  const to = `2026-06-11T${String(hour).padStart(2, "0")}:00Z`;
  const facts = bandFacts(
    {
      ...none,
      minutes: minutes("2026-06-11T04:00Z", to, moved),
      nights: [night("2026-06-10T21:00Z", "2026-06-11T04:00Z")],
    },
    { owner: a.id, clock: ROME },
  );
  return call(db, a, putBandVerb, { facts, now: new Date(to) });
};
const stepsRows = async () =>
  db
    .select({
      id: entries.id,
      source: entries.source,
      at: entries.startAt,
      n: entryValues.num,
    })
    .from(entries)
    .innerJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.field, "steps")),
    )
    .where(isNull(entries.deletedAt))
    .orderBy(entries.source, entries.startAt);
const today = async () =>
  totalByDay(await readNumbers(db, a, "steps", "steps", "2026-06-11", "2026-06-11"))[0]
    ?.n;
const type = (id: string, value: number | null, now: string) =>
  call(db, a, setEntryNumVerb, { id, field: "steps", value, now: new Date(now) });

describe("a count corrected on the band's day (BD-40)", () => {
  it("on the day itself it stands at that minute, and the band goes on from it", async () => {
    await putTo(12);
    const [band] = await stepsRows();
    expect(await today()).toBe(60);
    expect(await type(band!.id, 500, "2026-06-11T12:00:41Z")).toBe(60);
    const rows = await stepsRows();
    expect(rows.map((r) => [r.source, r.at?.toISOString() ?? null, Number(r.n)])).toEqual(
      [
        ["device", null, 60],
        ["typed", "2026-06-11T12:00:00.000Z", 500],
      ],
    );
    expect(await today()).toBe(500);
    // the band is not stopped: its row is still its own, and the day goes on
    expect(await putTo(15)).toMatchObject({ ok: true, changed: 1 });
    expect(await today()).toBe(530);
    expect(await stepsRows()).toHaveLength(2);
  });

  it("said again in the same minute it replaces itself", async () => {
    await putTo(12);
    const [band] = await stepsRows();
    await type(band!.id, 500, "2026-06-11T12:00:10Z");
    await type(band!.id, 400, "2026-06-11T12:00:50Z");
    expect(await stepsRows()).toHaveLength(2);
    expect(await today()).toBe(400);
  });

  it.each(["2026-06-11T12:00Z", "2026-06-14T09:00Z"])(
    "undone, the correction is gone and the band's row was never touched (PAT-21): %s",
    async (now) => {
      await putTo(12);
      const [band] = await stepsRows();
      const before = await ownerTables(db, a);
      const input = { id: band!.id, field: "steps", value: 500, now: new Date(now) };
      const done = await run(db, a, setEntryNumVerb, input);
      if (!done.ok) throw new Error("refused");
      expect(await stepsRows()).toHaveLength(2);
      expect(await revert(db, a, done.changes)).toEqual({ ok: true });
      expect(await ownerTables(db, a)).toEqual(before);
    },
  );

  it("on another day it is the day's total, with no hour", async () => {
    await putTo(12);
    const [band] = await stepsRows();
    await type(band!.id, 900, "2026-06-14T09:00Z");
    expect((await stepsRows()).map((r) => [r.source, r.at])).toEqual([
      ["device", null],
      ["typed", null],
    ]);
    await putTo(20);
    expect(await today()).toBe(900);
  });

  it("the device's own count is not emptied, its hour not moved, nor taken for a typed reading", async () => {
    await putTo(12);
    const [band] = await stepsRows();
    expect(await type(band!.id, null, "2026-06-11T12:00Z")).toBeUndefined();
    expect(await setEntryNum(db, a, band!.id, "steps", 1_000_000)).toBeUndefined();
    expect(
      await setEntryTime(
        db,
        a,
        band!.id,
        600,
        { ...ROME },
        new Date("2026-06-11T12:00Z"),
      ),
    ).toBeUndefined();
    expect(await readingOf(db, a, "steps", "2026-06-11", null)).toBeNull();
    expect(await stepsRows()).toHaveLength(1);
    expect(await today()).toBe(60);
  });

  it("from its sheet too: the count goes beside, hours on feet stay on the row", async () => {
    await putTo(12);
    const [band] = await stepsRows();
    const e = {
      kind: "steps",
      day: "2026-06-11" as const,
      status: "done" as const,
      startAt: new Date("2026-06-11T09:00Z"),
      endAt: null,
      note: "nota",
      values: [
        { field: "steps", num: "700" },
        { field: "onFeetH", num: "2" },
      ],
    };
    expect(await updateEntry(db, a, band!.id, e, ["steps", "onFeetH"])).toBe(true);
    const rows = await stepsRows();
    expect(rows.map((r) => [r.source, r.at, Number(r.n)])).toEqual([
      ["device", null, 60],
      ["typed", null, 700],
    ]);
    const kept = await db
      .select({ field: entryValues.field })
      .from(entryValues)
      .where(eq(entryValues.entryId, band!.id));
    expect(kept.map((v) => v.field).sort()).toEqual(["bandRead", "onFeetH", "steps"]);
    expect(await putTo(15)).toMatchObject({ ok: true, changed: 1 });
    // the same count saved again is no correction
    const [now] = await stepsRows();
    const same = { ...e, values: [{ field: "steps", num: String(Number(now!.n)) }] };
    await updateEntry(db, a, band!.id, same, ["steps"]);
    expect(await stepsRows()).toHaveLength(2);
  });

  it("a night of the band's keeps its hours when its quality is said; its hours moved are the user's", async () => {
    await putTo(12);
    const [sleep] = await db.select().from(entries).where(eq(entries.kind, "sleep"));
    expect(await setEntryNum(db, a, sleep!.id, "quality", 3)).toBeNull();
    expect(await putTo(12)).toMatchObject({ ok: true, same: 2, left: 0 });
  });
});
