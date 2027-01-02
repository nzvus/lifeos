import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { addDays } from "../engines/time";
import { weightProgress } from "./progress";
import {
  inForce,
  readGoals,
  readMinutes,
  readNumbers,
  readSpans,
  type GoalRow,
} from "./read";
import { checkGoal, createGoal } from "./write";

describe("a weight goal's progress", () => {
  // 80 kg on 1 Oct, losing 0.1 kg a day (0.7 a week) to the 17th.
  const ws = Array.from({ length: 17 }, (_, i) => ({
    day: addDays("2026-10-01", i),
    kg: 80 - 0.1 * i,
  }));

  it("measures from the first week to the last, with the pace and the ETA", () => {
    const p = weightProgress(
      ws,
      { value: 75, since: "2026-10-01", by: "2026-12-10" },
      "2026-10-17",
    )!;
    expect(p.start).toBeCloseTo(79.7, 5);
    expect(p.now).toBeCloseTo(78.7, 5);
    expect(p.pace).toBeCloseTo(-0.7, 5);
    expect(p.needed).toBeCloseTo(-3.7 / (54 / 7), 5);
    expect(p.onTrack).toBe(true);
    expect(p.eta).toBe(addDays("2026-10-17", Math.ceil((3.7 / 0.7) * 7)));
    expect(p.done).toBeCloseTo(1 / 4.7, 5);
  });

  it("says nothing without a recent weighing, and no ETA going the wrong way", () => {
    expect(
      weightProgress(ws, { value: 75, since: "2026-10-01", by: null }, "2026-11-30"),
    ).toBeNull();
    const up = ws.map((w, i) => ({ ...w, kg: 78 + 0.1 * i }));
    expect(
      weightProgress(up, { value: 75, since: "2026-10-01", by: null }, "2026-10-17")?.eta,
    ).toBeNull();
  });
});

describe("the goals in force", () => {
  const g = (source: string, since: string, until: string | null = null): GoalRow => ({
    id: source + since,
    source,
    metric: {},
    target: "at_least",
    value: 1,
    low: null,
    high: null,
    by: null,
    since,
    until,
  });
  it("keeps the latest started per metric, not yet ended", () => {
    const got = inForce(
      [
        g("weight", "2026-10-10"),
        g("weight", "2026-10-12"),
        g("steps", "2026-10-20"),
        g("read", "2026-10-01", "2026-10-05"),
      ],
      "2026-10-17",
    );
    expect(got.map((x) => x.id)).toEqual(["weight2026-10-12"]);
  });
});

describe("the numbers a goal reads", () => {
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
    const add = async (
      owner: Owner,
      day: string,
      status: "done" | "planned",
      kg: string,
    ) => {
      const [e] = await db
        .insert(s.entries)
        .values({ userId: owner.id, kind: "weigh_in", day, status })
        .returning({ id: s.entries.id });
      await db
        .insert(s.entryValues)
        .values({ userId: owner.id, entryId: e!.id, field: "weightKg", num: kg });
    };
    await add(a, "2026-10-15", "done", "78.4");
    await add(a, "2026-10-16", "planned", "70");
    await add(a, "2026-09-01", "done", "80");
    await add(b, "2026-10-15", "done", "60");
    for (const [cat, h] of [
      ["study", 2],
      ["work", 3],
    ] as const) {
      const [e] = await db
        .insert(s.entries)
        .values({
          userId: a.id,
          kind: "activity",
          day: "2026-10-14",
          status: "done",
          startAt: new Date("2026-10-14T08:00:00Z"),
          endAt: new Date(Date.parse("2026-10-14T08:00:00Z") + h * 3600000),
        })
        .returning({ id: s.entries.id });
      await db
        .insert(s.entryValues)
        .values({ userId: a.id, entryId: e!.id, field: "category", text: cat });
    }
    const night = (owner: Owner, day: string, status: "done" | "planned", end?: string) =>
      db.insert(s.entries).values({
        userId: owner.id,
        kind: "sleep",
        day,
        status,
        startAt: new Date(day + "T00:30:00Z"),
        endAt: end ? new Date(day + end) : null,
      });
    await night(a, "2026-10-16", "done", "T07:00:00Z");
    await night(a, "2026-10-15", "done", "T06:30:00Z");
    await night(a, "2026-10-14", "done");
    await night(a, "2026-10-13", "planned", "T07:00:00Z");
    await night(b, "2026-10-16", "done", "T07:00:00Z");
  });
  afterAll(() => close());

  it("reads one field of the owner's done entries in the range", async () => {
    expect(
      await readNumbers(db, a, "weigh_in", "weightKg", "2026-10-01", "2026-10-17"),
    ).toEqual([{ day: "2026-10-15", n: 78.4 }]);
  });

  it("starts a new goal today, in force over the old one of its metric", async () => {
    await createGoal(
      db,
      a,
      { kind: "steps", value: "6000", by: null, weekdays: false },
      "2026-10-10",
    );
    await createGoal(
      db,
      a,
      { kind: "steps", value: "8000", by: null, weekdays: true },
      "2026-10-17",
    );
    const got = await readGoals(db, a, "2026-10-17");
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({
      source: "steps",
      value: 8000,
      metric: { days: "weekdays" },
    });
    expect(await readGoals(db, b, "2026-10-17")).toEqual([]);
  });

  it("adds the minutes of the intervals of one category", async () => {
    expect(
      await readMinutes(
        db,
        a,
        "activity",
        "category",
        "study",
        "2026-10-12",
        "2026-10-17",
      ),
    ).toBe(120);
  });

  it("reads the done intervals with both ends, oldest first", async () => {
    const got = await readSpans(db, a, "sleep", "2026-10-10", "2026-10-17");
    expect(got.map((n) => [n.day, n.end.toISOString()])).toEqual([
      ["2026-10-15", "2026-10-15T06:30:00.000Z"],
      ["2026-10-16", "2026-10-16T07:00:00.000Z"],
    ]);
    await db.insert(s.entries).values({
      ...{ userId: a.id, kind: "nap", day: "2026-10-15", status: "done" },
      startAt: new Date("2026-10-15T12:00:00Z"),
      endAt: new Date("2026-10-15T12:30:00Z"),
    });
    const both = await readSpans(db, a, ["sleep", "nap"], "2026-10-10", "2026-10-17");
    expect(both.map((n) => [n.day, n.end.toISOString()])).toEqual([
      ["2026-10-15", "2026-10-15T06:30:00.000Z"],
      ["2026-10-15", "2026-10-15T12:30:00.000Z"],
      ["2026-10-16", "2026-10-16T07:00:00.000Z"],
    ]);
  });
});

describe("a new goal", () => {
  it("checks the value by kind and the weight's date", () => {
    expect(
      checkGoal(
        {
          kind: "weight",
          goalKind: "recomp",
          value: "72,5",
          by: "2026-12-20",
          weekdays: "",
        },
        "2026-10-17",
      ),
    ).toEqual({
      ok: true,
      kind: "weight",
      goalKind: "recomp",
      value: "72.5",
      by: "2026-12-20",
      weekdays: false,
    });
    expect(
      checkGoal(
        { kind: "steps", goalKind: "", value: "8000", by: "2026-12-20", weekdays: "yes" },
        "2026-10-17",
      ),
    ).toMatchObject({
      by: null,
      weekdays: true,
    });
    expect(
      checkGoal(
        { kind: "weight", goalKind: "", value: "7", by: "2026-10-01", weekdays: "" },
        "2026-10-17",
      ),
    ).toEqual({
      ok: false,
      at: { goalKind: true, value: true, by: true },
    });
    expect(
      checkGoal(
        { kind: "x", goalKind: "", value: "1", by: "", weekdays: "" },
        "2026-10-17",
      ),
    ).toEqual({ ok: false, at: { kind: true } });
  });
});

describe("readNumbers on a running total (BD-40)", () => {
  it("several readings of passi in a day are one number, the largest; another kind keeps every row", async () => {
    const t = await createTestDb();
    const db2 = t.db as unknown as Db;
    const u = ownerFromVerifiedSession(await createTestUser(t.db, "steps@example.test"));
    const entry = async (kind: string, field: string, day: string, n: number) => {
      const [e] = await t.db
        .insert(s.entries)
        .values({ userId: u.id, kind, day, status: "done" })
        .returning({ id: s.entries.id });
      await t.db
        .insert(s.entryValues)
        .values({ userId: u.id, entryId: e!.id, field, num: String(n) });
    };
    await entry("steps", "steps", "2026-11-23", 4200);
    await entry("steps", "steps", "2026-11-23", 11000);
    await entry("steps", "steps", "2026-11-24", 9000);
    await entry("water", "ml", "2026-11-23", 250);
    await entry("water", "ml", "2026-11-23", 500);
    const by = (rows: { day: string; n: number }[]) =>
      rows.map((r) => r.day + " " + r.n).sort();
    expect(
      by(await readNumbers(db2, u, "steps", "steps", "2026-11-20", "2026-11-27")),
    ).toEqual(["2026-11-23 11000", "2026-11-24 9000"]);
    expect(
      by(await readNumbers(db2, u, "water", "ml", "2026-11-20", "2026-11-27")),
    ).toEqual(["2026-11-23 250", "2026-11-23 500"]);
    await t.close();
  });
});
