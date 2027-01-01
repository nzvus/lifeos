import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readRangeDecisions } from "../day/targets";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { weekCostsReader } from "./costs";

// BD-31 (Q-525 (a)): a planned session raises its day and lowers the others; one left
// undone on a past day counts 0; another person's sessions never count (DT-30).
const monday = "2026-12-07";
const today = "2026-12-10"; // a Thursday
const week = {
  source: "auto",
  expenditureKcal: 2700,
  sigmaKcal: 200,
  trendKg: 76,
  bmr: 1780,
  deficitKcal: 400,
};

describe("the week's kcal follow its sessions (BD-31)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const session = (owner: Owner, day: string, status: "planned" | "done") =>
    db.insert(s.entries).values({ userId: owner.id, kind: "session", day, status });

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    for (const o of [a, b])
      await db.insert(s.decisions).values({
        userId: o.id,
        kind: "week_targets",
        day: monday,
        key: "",
        payload: week,
      });
    await session(a, "2026-12-08", "planned"); // Tuesday, past, never done: 0
    await session(a, "2026-12-11", "planned"); // Friday, ahead: its cost
    await session(b, "2026-12-12", "planned"); // his only: not a's
  });
  afterAll(() => close());

  it("a planned session from today on raises its day; the week keeps its kcal", async () => {
    const { targets: t } = await readRangeDecisions(
      db,
      a,
      monday,
      "2026-12-13",
      undefined,
      weekCostsReader(db, a, today),
    );
    const kcal = [...t.values()].map((x) => x!.kcal);
    expect(kcal.reduce((x, y) => x + y, 0)).toBe(7 * 2300);
    const [mon, tue, , , fri, sat] = kcal;
    expect(fri).toBeGreaterThan(mon!);
    // integers by largest remainder: equal days within 1 kcal
    expect(Math.abs(tue! - mon!)).toBeLessThanOrEqual(1); // undone on a past day: no share
    expect(Math.abs(sat! - mon!)).toBeLessThanOrEqual(1); // b's session is not a's
    // 60 min × (4.25 − 1) MET × 76 kg = 247 kcal burned, × 0.75 counted (BD-14) = 185
    expect(Math.abs(fri! - mon! - 185)).toBeLessThanOrEqual(1);
  });

  it("his usual length is the 28 days' before the week, however many weeks are read", async () => {
    const long = new Date("2026-09-15T17:00:00Z"); // 120 min, far before the 28 days
    const short = new Date("2026-12-01T17:00:00Z"); // 40 min, inside them
    const done = (day: string, startAt: Date, min: number) =>
      db.insert(s.entries).values({
        userId: a.id,
        kind: "session",
        day,
        status: "done",
        startAt,
        endAt: new Date(startAt.getTime() + min * 60_000),
      });
    await done("2026-09-15", long, 120);
    await done("2026-12-01", short, 40);
    const read = weekCostsReader(db, a, today);
    const of = (day: string) => ({ day, payload: week });
    const [alone] = await read([of(monday)]);
    const many = await read([of("2026-09-21"), of(monday)]);
    expect(many[1]).toEqual(alone);
    // 40 min × (4.25 − 1) MET × 76 kg × 0.75, on Friday alone
    expect(Math.abs(alone!.costs[4]! - 123.5)).toBeLessThan(1);
  });

  it("without the reader every day keeps the week's kcal", async () => {
    const { targets: t } = await readRangeDecisions(db, a, monday, "2026-12-13");
    expect([...t.values()].map((x) => x!.kcal)).toEqual(Array(7).fill(2300));
  });
});
