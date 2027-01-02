import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { counting, createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { addDays } from "../engines/time";
import { weightProgress } from "./progress";
import {
  inForce,
  numbersFrom,
  readGoals,
  readMinutes,
  readNumberFields,
  readNumbers,
  readNumbersByKind,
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
  let sent: ReturnType<typeof counting>;
  const entry = async (
    owner: Owner,
    kind: string,
    day: string,
    values: Record<string, number>,
    over: { status?: "planned"; startAt?: Date } = {},
  ) => {
    const [e] = await db
      .insert(s.entries)
      .values({ userId: owner.id, kind, day, status: "done", ...over })
      .returning({ id: s.entries.id });
    for (const [field, n] of Object.entries(values))
      await db
        .insert(s.entryValues)
        .values({ userId: owner.id, entryId: e!.id, field, num: String(n) });
  };
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    sent = counting(t.client);
    await entry(a, "weigh_in", "2026-10-15", { weightKg: 78.4 });
    await entry(a, "weigh_in", "2026-10-16", { weightKg: 70 }, { status: "planned" });
    await entry(a, "weigh_in", "2026-09-01", { weightKg: 80 });
    await entry(b, "weigh_in", "2026-10-15", { weightKg: 60 });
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

  it("several readings of passi in a day are one number, the largest; another kind keeps every row (BD-40)", async () => {
    await entry(b, "steps", "2026-11-23", { steps: 4200 });
    await entry(b, "steps", "2026-11-23", { steps: 11000 });
    await entry(b, "steps", "2026-11-24", { steps: 9000 });
    await entry(b, "water", "2026-11-23", { ml: 250 });
    await entry(b, "water", "2026-11-23", { ml: 500 });
    const by = (rows: { day: string; n: number }[]) =>
      rows.map((r) => r.day + " " + r.n).sort();
    expect(
      by(await readNumbers(db, b, "steps", "steps", "2026-11-20", "2026-11-27")),
    ).toEqual(["2026-11-23 11000", "2026-11-24 9000"]);
    expect(
      by(await readNumbers(db, b, "water", "ml", "2026-11-20", "2026-11-27")),
    ).toEqual(["2026-11-23 250", "2026-11-23 500"]);
  });

  it("two fields in one read, each its own list, both ends of the days in (PRD-31)", async () => {
    for (const [day, values] of [
      ["2026-06-05", { weightKg: 77, waistCm: 87 }],
      ["2026-06-04", { weightKg: 78 }],
      ["2026-06-03", { waistCm: 89 }],
      ["2026-06-02", { weightKg: 80, waistCm: 90 }],
      ["2026-06-01", { weightKg: 81, waistCm: 91 }],
    ] as const)
      await entry(a, "weigh_in", day, values);
    sent.n = 0;
    const fields = ["weightKg", "waistCm", "servings"];
    expect(
      await readNumberFields(db, a, "weigh_in", fields, "2026-06-02", "2026-06-04"),
    ).toEqual({
      weightKg: [
        { day: "2026-06-02", n: 80 },
        { day: "2026-06-04", n: 78 },
      ],
      waistCm: [
        { day: "2026-06-02", n: 90 },
        { day: "2026-06-03", n: 89 },
      ],
      servings: [],
    });
    expect(sent.n).toBe(1);
  });

  it("a field of each kind in one read: a field two kinds share, one reading of passi a day, by the hour (read-door 5c)", async () => {
    const at = (h: string) => ({ startAt: new Date(`2026-07-02T${h}:00:00Z`) });
    for (const day of ["2026-07-01", "2026-07-02", "2026-07-03", "2026-07-04"]) {
      await entry(a, "meal", day, { servings: 2 });
      await entry(a, "intake", day, { servings: 3 });
    }
    await entry(a, "meal", "2026-07-02", { servings: 9 }, { status: "planned" });
    await entry(a, "steps", "2026-07-02", { steps: 4200, onFeetH: 5 });
    await entry(a, "steps", "2026-07-02", { steps: 11000 });
    await entry(a, "water", "2026-07-02", { ml: 500 }, at("12"));
    await entry(a, "water", "2026-07-02", { ml: 250 }, at("08"));
    const read = (fieldOf: [string, string][]) =>
      readNumbersByKind(db, a, new Map(fieldOf), "2026-07-02", "2026-07-03");
    sent.n = 0;
    expect([
      ...(await read([
        ["water", "ml"],
        ["meal", "servings"],
        ["steps", "steps"],
        ["intake", "servings"],
        ["trip", "distanceKm"],
      ])),
    ]).toEqual([
      [
        "water",
        [
          { day: "2026-07-02", n: 250 },
          { day: "2026-07-02", n: 500 },
        ],
      ],
      [
        "meal",
        [
          { day: "2026-07-02", n: 2 },
          { day: "2026-07-03", n: 2 },
        ],
      ],
      ["steps", [{ day: "2026-07-02", n: 11000 }]],
      [
        "intake",
        [
          { day: "2026-07-02", n: 3 },
          { day: "2026-07-03", n: 3 },
        ],
      ],
      ["trip", []],
    ]);
    expect(sent.n).toBe(1);
    expect(await read([])).toEqual(new Map());
    expect(sent.n).toBe(1);
  });

  it("a wider read handed on from a day keeps that day, each list in its order (read-door 5b)", () => {
    const [before, first, after] = ["2026-10-01", "2026-10-02", "2026-10-03"].map(
      (day) => ({ day }),
    ) as [{ day: string }, { day: string }, { day: string }];
    expect(
      numbersFrom({ weightKg: [after, before, first], waistCm: [before] }, "2026-10-02"),
    ).toEqual({ weightKg: [after, first], waistCm: [] });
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
