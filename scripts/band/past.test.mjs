// W-233, BD-44: the band's past is written only by the count just told, never on a day the user
// typed, and goes out whole. Made-up files and rows.
import { and, eq, isNull } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bandFacts, stepsRead } from "../../packages/core/src/band";
import { minutes, none, ROME } from "../../packages/core/src/band/test-band";
import { putBandVerb } from "../../packages/core/src/band/write";
import { entries, entryValues } from "../../packages/core/src/db/schema";
import { createTestDb, createTestUser } from "../../packages/core/src/db/test-db";
import { ownerFromVerifiedSession } from "../../packages/core/src/identity/owner";
import { call } from "../../packages/core/src/verbs/door";
import { pastFacts, plan, takeOut, writePast, written } from "./past";
import { countBand } from "./rows";

const sec = (iso) => Date.parse(iso) / 1000;
const nightOf = (bed, wake, more = {}) => ({
  start_epoch_s: sec(bed),
  end_epoch_s: sec(wake),
  asleep_min: 400,
  awake_min: 5,
  deep_min: 60,
  light_min: 250,
  rem_min: 90,
  stages: [{}],
  ...more,
});
const FILES = {
  steps: {
    records: [
      { date: "2024-06-10", steps: 5000 },
      { date: "2024-06-11", steps: 0 },
      { date: "2024-10-26", steps: 7000 }, // 25 hours: the clock changes at its end
      { date: "2026-06-01", steps: 6000 }, // typed too
      { date: "2026-06-11", steps: 8000 }, // the band's own file has it
    ],
  },
  sleep: {
    records: [
      {
        sessions: [
          nightOf("2024-06-09T22:00Z", "2024-06-10T05:00Z"),
          // no phases: none, not 0
          nightOf("2024-06-10T22:00Z", "2024-06-11T05:00Z", {
            deep_min: null,
            light_min: null,
            rem_min: null,
            stages: null,
          }),
          nightOf("2024-06-11T01:00Z", "2024-06-11T03:00Z"), // meets a longer one
          nightOf("2026-05-31T22:30Z", "2026-06-01T05:30Z"), // meets a typed one
          nightOf("2026-06-01T12:00Z", "2026-06-01T12:40Z"), // a nap on a typed day
          nightOf("2024-06-12T12:00Z", "2024-06-12T12:30Z", {
            asleep_min: 0,
            awake_min: 0,
          }),
        ],
      },
    ],
  },
  heart_rate_daily: {
    records: [
      { date: "2024-06-10", resting_bpm: 0, avg_bpm: 70, max_bpm: 120, min_bpm: 50 },
    ],
  },
  stress_daily: { records: [{ date: "2024-06-10", avg_stress_level: 30 }] },
  spo2_daily: { records: [{ date: "2024-06-11", avg_spo2_pct: 0 }] },
};

let db, close, a, b;
beforeEach(async () => {
  ({ db, close } = await createTestDb());
  a = ownerFromVerifiedSession(await createTestUser(db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(db, "b@example.test"));
  const typed = await db
    .insert(entries)
    .values([
      { userId: a.id, kind: "steps", day: "2026-06-01", status: "done" },
      {
        userId: a.id,
        kind: "sleep",
        day: "2026-06-01",
        status: "done",
        startAt: new Date("2026-05-31T22:00Z"),
        endAt: new Date("2026-06-01T05:00Z"),
      },
    ])
    .returning();
  await db
    .insert(entryValues)
    .values({ userId: a.id, entryId: typed[0].id, field: "steps", num: "6100" });
  await call(db, a, putBandVerb, {
    now: new Date("2026-06-13T10:00Z"),
    facts: bandFacts(
      {
        ...none,
        minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
          "2026-06-11T06:10Z": 300,
        }),
      },
      { owner: a.id, clock: ROME },
    ),
  });
});
afterEach(() => close());

const all = async () => ({
  entries: (await db.select().from(entries)).sort((x, y) => (x.id < y.id ? -1 : 1)),
  values: (await db.select().from(entryValues)).sort((x, y) => (x.id < y.id ? -1 : 1)),
});

describe("the band's past", () => {
  it("counts and writes nothing; a typed day and the band's own days are left", async () => {
    const before = await all();
    const { write, left } = await plan(db, a, FILES);
    expect(await all()).toEqual(before);
    expect(write.map((f) => `${f.day} ${f.kind}`)).toEqual([
      "2024-06-10 sleep",
      "2024-06-10 steps",
      "2024-06-10 vitals",
      "2024-06-11 sleep",
      "2024-10-26 steps",
    ]);
    expect(left.map(({ f, why }) => `${f.day} ${f.kind} ${why}`).sort()).toEqual([
      "2026-06-01 sleep theirs",
      "2026-06-01 sleep theirs",
      "2026-06-01 steps theirs",
      "2026-06-11 steps band",
    ]);
    const since = await plan(db, a, FILES, "2024-06-11");
    expect(since.write).toHaveLength(2);
  });

  it("another count than today's writes nothing; the right one writes them all, once", async () => {
    const before = await all();
    await expect(writePast(db, a, FILES, 6)).rejects.toThrow("5 to write now, not 6");
    expect(await all()).toEqual(before);
    expect(await writePast(db, a, FILES, 5)).toBe(5);
    const after = await all();
    const old = new Set(before.entries.map((e) => e.id));
    expect(after.entries.filter((e) => old.has(e.id))).toEqual(before.entries);
    expect(after.values.filter((v) => old.has(v.entryId))).toEqual(before.values);
    expect((await plan(db, a, FILES)).write).toHaveLength(0);
    expect((await countBand(db, b)).rows).toBe(0);
  });

  it("a day's steps are read as the day's total, with no hour; a night without phases has none", () => {
    const facts = pastFacts(FILES, { owner: "x", clock: ROME });
    const steps = facts.find((f) => f.day === "2024-10-26");
    expect(steps.more.hours).toHaveLength(25);
    const band = JSON.stringify({ print: "", whole: true, ...steps.more });
    expect(stepsRead([{ day: steps.day, at: null, steps: 7000, band }])).toContainEqual(
      expect.objectContaining({ at: null, steps: 7000 }),
    );
    const bare = facts.find((f) => f.kind === "sleep" && f.day === "2024-06-11");
    expect(bare.more).toEqual({ minutes: {} });
  });

  it("goes out whole, but for what the user changed; the band's own rows and the typed stay", async () => {
    const before = await all();
    await writePast(db, a, FILES, 5);
    const [one] = (await plan(db, a, FILES)).left.filter(({ why }) => why === "written");
    await db.update(entries).set({ note: "x" }).where(eq(entries.id, one.f.id));
    const now = await written(db, a);
    expect([now.live, now.theirs, now.out.length]).toEqual([5, [one.f.id], 4]);
    await expect(takeOut(db, a, 5)).rejects.toThrow("4 to take out now, not 5");
    await takeOut(db, a, 4);
    const live = await db
      .select({ id: entries.id })
      .from(entries)
      .where(and(eq(entries.userId, a.id), isNull(entries.deletedAt)));
    expect(live.map((e) => e.id).sort()).toEqual(
      [...before.entries.map((e) => e.id), one.f.id].sort(),
    );
    // in the bin they are not written again
    expect((await plan(db, a, FILES)).write).toHaveLength(0);
  });
});
