/**
 * A session as its box draws it, from the database (`readSessionViews`; PAT-106, MOD-43, Q-407 (a),
 * Q-617 (a)): bench presses written by hand, every number worked out beside it.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadDays, readClock } from "@lifeos/core/day";
import type { Db } from "@lifeos/core/db/db";
import * as t from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import type { WeightBook } from "@lifeos/core/account/weights";
import { readSessionViews } from "./session-score";

describe("readSessionViews", () => {
  let db: Db;
  let close: () => Promise<void>;
  beforeAll(async () => {
    const made = await createTestDb();
    db = made.db as never as Db;
    close = made.close;
  });
  afterAll(() => close());

  /** One person's gym: `train` writes a session of one exercise at 60 kg, 6 s a rep, `restS` apart. */
  async function gym(email: string) {
    const who = ownerFromVerifiedSession(await createTestUser(db as never, email));
    const mine = { userId: who.id };
    const item = async (
      catalog: string,
      name: string,
      values: Record<string, string>,
    ) => {
      const of = { ...mine, catalog, name };
      const [made] = await db.insert(t.catalogItems).values(of).returning();
      for (const [field, text] of Object.entries(values))
        await db
          .insert(t.catalogValues)
          .values({ ...mine, itemId: made!.id, field, text });
      return made!.id;
    };
    const train = async (
      day: IsoDate,
      [routine, exercise]: readonly [string, string],
      reps: readonly number[],
      more: {
        status?: "done" | "planned";
        rir?: number;
        restS?: number;
        readiness?: string;
      } = {},
    ) => {
      const { status = "done", rir = 2, restS = 120, readiness } = more;
      let clock = Date.parse(day + "T09:00:00Z");
      const begun = reps.length > 0 ? new Date(clock) : null;
      const endAt = status === "done" ? new Date(clock + 3_600_000) : null;
      const own = { ...mine, day, status };
      const [s] = await db
        .insert(t.entries)
        .values({ ...own, kind: "session", itemId: routine, startAt: begun, endAt })
        .returning();
      if (readiness)
        await db
          .insert(t.entryValues)
          .values({ ...mine, entryId: s!.id, field: "readiness", num: readiness });
      const [c] = await db
        .insert(t.entries)
        .values({ ...own, kind: "session_exercise", itemId: exercise, parentId: s!.id })
        .returning();
      for (const [position, n] of reps.entries()) {
        const [startedAt, endedAt] = [new Date(clock), new Date(clock + n * 6_000)];
        clock += (n * 6 + restS) * 1000;
        const set = {
          position,
          reps: n,
          loadKg: "60",
          rir,
          done: true,
          startedAt,
          endedAt,
        };
        await db.insert(t.trainingSets).values({ ...mine, entryId: c!.id, ...set });
      }
      return s!.id;
    };
    return { who, item, train };
  }
  const view = async (who: Owner, day: IsoDate, id: string, weights: WeightBook = {}) => {
    const [d] = await loadDays(db, who, day, day);
    const items = [...d!.timed, ...d!.untimed].map((i) => ({ ...i, day }));
    const { rack } = await readClock(db, who);
    return (await readSessionViews(db, who, items, { weights, rack })).get(id)!;
  };

  it("done, begun and planned: each against the sessions before it, only the done one's charts with it", async () => {
    const { who, item, train } = await gym("a@example.test");
    const press = {
      pattern: "horizontal_press",
      equipment: "barbell",
      muscleGroups: "chest",
    };
    const push = [
      await item("routine", "Push", {}),
      await item("exercise", "Panca", press),
    ] as const;
    const fly = [
      await item("routine", "Altro", {}),
      await item("exercise", "Croci", press),
    ] as const;
    await train("2026-11-04", fly, [10]);
    const first = await train("2026-12-01", push, [8, 8, 8]);
    const done = await train("2026-12-08", push, [9, 8], { rir: 5, restS: 240 });
    const begun = await train("2026-12-10", push, [9], {
      status: "planned",
      readiness: "2",
    });
    const planned = await train("2026-12-15", push, [], { status: "planned" });

    const v = await view(who, "2026-12-08", done);
    // asked 9 · 8 · 8: progressione 1 × 30, volume (2 of 3) 0,533 × 25, sforzo (RIR 5) 0 × 15,
    // recuperi (240 s) 0,5 × 10, tenuta 1 × 10, costanza (chest in 2 weeks of 4) 0,5 × 10
    expect(v.score?.value).toBe(63);
    // his weights: with no recuperi, 58,3 of 90
    const book = {
      model: "session",
      version: 2,
      since: "2026-12-01",
      values: { rests: 0 },
    };
    const light = await view(who, "2026-12-08", done, { session: book });
    expect(light.score?.value).toBe(65);
    const part = v.cube.parts[0]!;
    expect(part).toMatchObject({ name: "Panca", lastDay: "2026-12-01" });
    expect(part.plan!.map((x) => x.reps)).toEqual([9, 8, 8]);
    expect(part.last!.map((x) => x.reps)).toEqual([8, 8, 8]);
    // 9 × 60 = 78 of e1RM, a record on the 76 before it: itself left out
    expect(part.best).toMatchObject({ record: true, delta: 2 });
    expect(v.cube.sessions.map((x) => x.work)).toEqual([1440, 1020]);
    // the 7 days to it: the first is the eighth day back
    expect(v.cube.groups.map((g) => g.sets)).toEqual([2]);
    const scores = { days: ["2026-12-01", "2026-12-08"], voto: [100, 63] };
    expect(v.trend).toEqual({ ...scores, volume: [3, 2] });
    const [lift] = Object.values(v.serie);
    expect(lift!.trend).toMatchObject(scores);
    expect(lift).toMatchObject({
      unilateral: false,
      skipped: false,
      stepKg: 2.5,
      restS: 90,
    });
    expect(lift!.sets.map((x) => x.reps)).toEqual([9, 8]);
    expect(v.minutes).toBeNull();

    // in corso on a tired day: 2 of the 3 asked, one done: 30 + 0,2 × 25 + 15 + 0,5 × 10 of 80
    const now = await view(who, "2026-12-10", begun);
    expect([now.score?.value, now.minutes]).toEqual([69, null]);
    expect(Object.values(now.serie)[0]!.trend!.days).toEqual(scores.days);

    // a scheda of the day: 3 × 9 reps at his 6 s and two pauses of 90 s, 342 s
    const next = await view(who, "2026-12-15", planned);
    expect([next.score, next.minutes]).toEqual([null, 6]);
    expect(next.trend).toEqual(v.trend);
    expect(Object.values(next.serie)[0]!.trend!.voto).toEqual([null, null]);

    // the first of all: nothing before it, no chart
    const one = await view(who, "2026-12-01", first);
    expect([one.score?.value, one.trend]).toEqual([100, null]);
  });

  it("his usual progressione from four sessions up, on its bar (MOD-43, PRD-22)", async () => {
    const { who, item, train } = await gym("b@example.test");
    const row = await item("exercise", "Rematore", { pattern: "horizontal_pull" });
    const pull = [await item("routine", "Pull", {}), row] as const;
    // asked 8 · 9 · 9 · 9: 1, 0,33, 1, 0,33
    await train("2026-11-03", pull, [8]);
    await train("2026-11-10", pull, [6]);
    await train("2026-11-17", pull, [8]);
    const fourth = await train("2026-11-24", pull, [6]);
    const fifth = await train("2026-12-01", pull, [9]);
    const band = async (day: IsoDate, id: string) =>
      (await view(who, day, id)).score!.parts.find((p) => p.key === "progression")!
        .refBand;
    expect(await band("2026-11-24", fourth)).toBeUndefined();
    expect(await band("2026-12-01", fifth)).toEqual([0.33, 1]);
  });
});
