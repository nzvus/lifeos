import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createGoal } from "../goals/write";
import { setClosure } from "../day/closure";
import { setRoughVerb } from "../day/rough";
import { call } from "../verbs/door";
import { ensureWeekTargets, readTargetsFor, recomputeWeekTargets } from "./ensure";
import { readEnergyRows } from "./read";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const today = "2026-10-24"; // a Saturday: the week's Monday is the 19th

describe("this week's automatic targets", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let client: Awaited<ReturnType<typeof createTestDb>>["client"];
  const weekRows = (owner: Owner) =>
    db
      .select({ payload: s.decisions.payload })
      .from(s.decisions)
      .where(and(eq(s.decisions.userId, owner.id), eq(s.decisions.kind, "week_targets")));

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    client = t.client;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    await db
      .insert(s.settings)
      .values({ userId: a.id, sex: "male", birthYear: 2003, heightCm: "183" });
    // Four weeks before the 19th: a fasted weigh-in at 76 kg and 2 500 kcal a day.
    for (let i = 1; i <= 28; i++) {
      const day = addDays("2026-10-19", -i);
      const [w] = await db
        .insert(s.entries)
        .values({ userId: a.id, kind: "weigh_in", day, status: "done" })
        .returning({ id: s.entries.id });
      await db.insert(s.entryValues).values([
        { userId: a.id, entryId: w!.id, field: "weightKg", num: "76" },
        { userId: a.id, entryId: w!.id, field: "fasted", bool: true },
        { userId: a.id, entryId: w!.id, field: "afterToilet", bool: true },
      ]);
      const [m] = await db
        .insert(s.entries)
        .values({ userId: a.id, kind: "meal", day, status: "done" })
        .returning({ id: s.entries.id });
      const [l] = await db
        .insert(s.entryLines)
        .values({
          userId: a.id,
          entryId: m!.id,
          position: 0,
          name: "Giorno",
          quantity: "100",
          unit: "g",
        })
        .returning({ id: s.entryLines.id });
      await db
        .insert(s.entryLineValues)
        .values({ userId: a.id, lineId: l!.id, field: "kcal", num: "2500" });
      await db.insert(s.decisions).values({ userId: a.id, kind: "day_closed", day });
    }
  });
  afterAll(() => close());

  it("reads only the kcal of each meal, and the owner's", async () => {
    const rows = await readEnergyRows(db, a, "2026-09-21", "2026-10-18");
    expect(rows.meals).toHaveLength(28);
    expect(rows.meals[0]).toMatchObject({ kcal: 2500, estimated: false });
    expect(rows.closed).toHaveLength(28);
    expect(rows.profile).toEqual({ sex: "male", birthYear: 2003, heightCm: 183 });
    expect((await readEnergyRows(db, b, "2026-09-21", "2026-10-18")).meals).toEqual([]);
  });

  it("W-271 (1): the kind said in the form reaches the week; an old row with none is read from its target", async () => {
    const c = ownerFromVerifiedSession(
      await createTestUser(db as never, "kinds@example.test"),
    );
    await db
      .insert(s.settings)
      .values({ userId: c.id, sex: "male", birthYear: 2003, heightCm: "183" });
    const [w] = await db
      .insert(s.entries)
      .values({ userId: c.id, kind: "weigh_in", day: "2026-10-18", status: "done" })
      .returning({ id: s.entries.id });
    await db
      .insert(s.entryValues)
      .values({ userId: c.id, entryId: w!.id, field: "weightKg", num: "76" });
    const rate = async () =>
      (await recomputeWeekTargets(db, c, today, clock))!["ratePctWeek"];
    const goal = (
      goalKind: "lose" | "gain" | "recomp" | "maintain",
      value: string,
      day: string,
    ) =>
      createGoal(
        db,
        c,
        { kind: "weight", goalKind, value, by: null, weekdays: false },
        day,
      );
    await goal("gain", "80", "2026-10-11");
    expect(await rate()).toBe(0.15);
    await goal("recomp", "72", "2026-10-12");
    expect(await rate()).toBe(-0.35);
    await goal("maintain", "72", "2026-10-13");
    expect(await rate()).toBe(0);
    await goal("lose", "72", "2026-10-14");
    expect(await rate()).toBe(-0.7);
    // the form before this change wrote no kind: a goal to gain was read as «reached»
    await db.insert(s.goals).values({
      userId: c.id,
      metric: { source: "weight" },
      target: "reach",
      value: "80",
      sinceDay: "2026-10-15",
    });
    expect(await rate()).toBe(0.15);
  });

  it("a rough food that does not say its kcal is «at least»; a food with none is not (W-56)", async () => {
    const c = ownerFromVerifiedSession(
      await createTestUser(db as never, "c@example.test"),
    );
    for (const [day, confidence, num] of [
      ["2026-10-05", "0.6", null],
      ["2026-10-06", "0.6", "300"],
      ["2026-10-07", "1", null],
    ] as const) {
      const of = { userId: c.id, kind: "meal", day, status: "done" as const, confidence };
      const [m] = await db.insert(s.entries).values(of).returning({ id: s.entries.id });
      const line = { userId: c.id, entryId: m!.id, position: 0, name: "Pranzo" };
      const [l] = await db
        .insert(s.entryLines)
        .values({ ...line, quantity: "100", unit: "g" })
        .returning({ id: s.entryLines.id });
      const at = { userId: c.id, lineId: l!.id };
      await db.insert(s.entryLineValues).values({ ...at, field: "protein", num: "10" });
      if (num) await db.insert(s.entryLineValues).values({ ...at, field: "kcal", num });
    }
    const { meals } = await readEnergyRows(db, c, "2026-10-05", "2026-10-07");
    expect(meals.map((m) => [m.day, !!m.atLeast])).toEqual([
      ["2026-10-05", true],
      ["2026-10-06", false],
      ["2026-10-07", false],
    ]);
  });

  it("is made once, on Monday, and read back after", async () => {
    const first = (await ensureWeekTargets(db, a, today, clock))!;
    expect(first).toMatchObject({ source: "auto", from: "2026-08-24", to: "2026-10-18" });
    expect(Math.abs(Number(first["expenditureKcal"]) - 2500)).toBeLessThan(200);
    await ensureWeekTargets(db, a, today, clock);
    expect(await weekRows(a)).toHaveLength(1);
    expect(await ensureWeekTargets(db, b, today, clock)).toBeNull();
    expect(await weekRows(b)).toEqual([]);
  });

  it("a range said on a day before Monday waits for the next week's, as any late log (BD-46)", async () => {
    const eaten = async (monday: string) =>
      Number((await ensureWeekTargets(db, a, monday, clock))!["expenditureKcal"]);
    const before = await eaten(today);
    const day = "2026-10-15";
    await setClosure(db, a, day, null);
    await call(db, a, setRoughVerb, { day, rough: { low: 5000, high: 9000 } });
    expect(await eaten(today)).toBe(before);
    const next = await eaten("2026-10-26");
    await db
      .delete(s.decisions)
      .where(and(eq(s.decisions.userId, a.id), eq(s.decisions.day, "2026-10-26")));
    await call(db, a, setRoughVerb, { day, rough: null });
    await setClosure(db, a, day, "complete");
    expect(await eaten("2026-10-26")).not.toBe(next);
    await db
      .delete(s.decisions)
      .where(and(eq(s.decisions.userId, a.id), eq(s.decisions.day, "2026-10-26")));
  });

  it("«Ricalcola» makes an automatic week again, never a v1 check-in", async () => {
    await recomputeWeekTargets(db, a, today, clock);
    expect(await weekRows(a)).toHaveLength(1);
    await db
      .update(s.decisions)
      .set({ payload: { kcal: "2778" } })
      .where(and(eq(s.decisions.userId, a.id), eq(s.decisions.kind, "week_targets")));
    expect(await recomputeWeekTargets(db, a, today, clock)).toEqual({ kcal: "2778" });
  });

  it("a page's targets for a day: its missing week made, none for a day ahead, the goals read once (PRD-31)", async () => {
    const asked = vi.spyOn(client, "query");
    const visit = async (owner: Owner, day: string, now: string) => {
      asked.mockClear();
      const targets = await readTargetsFor(db, owner, day, now, clock);
      const goalReads = asked.mock.calls.filter(([q]) => q.includes('from "goals"'));
      expect(goalReads, day).toHaveLength(1);
      return targets;
    };
    // the 19th's week is there, said by hand (the test above); the next one waits for its Monday
    expect(await visit(a, today, today)).toMatchObject({
      since: "2026-10-19",
      kcal: 2778,
    });
    expect(await visit(a, "2026-10-28", today)).toBeNull();
    expect(await weekRows(a)).toHaveLength(1);
    // the week before has none yet: the visit, on the day itself, makes it and answers by it
    const made = await visit(a, "2026-10-14", "2026-10-14");
    const stored = (await weekRows(a)).map((r) => r.payload as Record<string, unknown>);
    expect(stored).toHaveLength(2);
    const week = stored.find((p) => p["source"] === "auto")!;
    expect(week).toMatchObject({ from: "2026-08-17", to: "2026-10-11" });
    expect(made).toMatchObject({
      since: "2026-10-12",
      basis: { expenditureKcal: week["expenditureKcal"] },
    });
    // too little to go on: no week, no targets
    expect(await visit(b, today, today)).toBeNull();
    expect(await weekRows(b)).toEqual([]);
  });
});
