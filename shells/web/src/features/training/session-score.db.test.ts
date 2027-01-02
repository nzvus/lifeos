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

  type Lift = {
    status?: "done" | "planned" | "skipped";
    rir?: number;
    restS?: number;
    /** Sets of 5 × 20 kg before the working ones. */
    warmups?: number;
    /** Its place in the session, each 20 minutes after the one before. */
    place?: number;
  };
  /** One person's gym: `train` writes a session and its first exercise, `lift` one exercise of a
   * session: at 60 kg where nothing is said, 6 s a rep, `restS` apart. */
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
    const number = (entryId: string, field: string, num: string) =>
      db.insert(t.entryValues).values({ ...mine, entryId, field, num });
    const lift = async (
      parentId: string,
      day: IsoDate,
      itemId: string,
      reps: readonly (number | [number, string])[],
      { status = "done", rir = 2, restS = 120, warmups = 0, place = 0 }: Lift = {},
    ) => {
      const [c] = await db
        .insert(t.entries)
        .values({ ...mine, day, status, kind: "session_exercise", itemId, parentId })
        .returning();
      await number(c!.id, "position", String(place));
      let clock = Date.parse(day + "T09:00:00Z") + place * 1_200_000;
      const all = [...Array<[number, string]>(warmups).fill([5, "20"]), ...reps];
      for (const [position, x] of all.entries()) {
        const [n, loadKg] = typeof x === "number" ? [x, "60"] : x;
        const [startedAt, endedAt] = [new Date(clock), new Date(clock + n * 6_000)];
        clock += (n * 6 + restS) * 1000;
        const set = { position, reps: n, loadKg, rir, startedAt, endedAt };
        await db.insert(t.trainingSets).values({
          ...mine,
          entryId: c!.id,
          done: true,
          warmup: position < warmups,
          ...set,
        });
      }
      return c!.id;
    };
    const train = async (
      day: IsoDate,
      [routine, exercise]: readonly [string, string],
      reps: readonly (number | [number, string])[],
      more: Lift & { status?: "done" | "planned"; readiness?: string } = {},
    ) => {
      const { status = "done", readiness } = more;
      const at = new Date(day + "T09:00:00Z");
      const startAt = reps.length > 0 ? at : null;
      const endAt = status === "done" ? new Date(at.getTime() + 3_600_000) : null;
      const [s] = await db
        .insert(t.entries)
        .values({
          ...mine,
          day,
          status,
          kind: "session",
          itemId: routine,
          startAt,
          endAt,
        })
        .returning();
      if (readiness) await number(s!.id, "readiness", readiness);
      await lift(s!.id, day, exercise, reps, more);
      return s!.id;
    };
    return { who, item, train, lift };
  }
  const view = async (who: Owner, day: IsoDate, id: string, weights: WeightBook = {}) => {
    const [d] = await loadDays(db, who, day, day);
    const items = [...d!.timed, ...d!.untimed].map((i) => ({ ...i, day }));
    const { rack } = await readClock(db, who);
    return (await readSessionViews(db, who, items, { weights, rack })).get(id)!;
  };

  /** His weights with no recuperi. */
  const noRests: WeightBook = {
    session: { model: "session", version: 2, since: "2026-12-01", values: { rests: 0 } },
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
    const light = await view(who, "2026-12-08", done, noRests);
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
    expect(lift!.trend!.forza).toEqual([76, 78]);
    expect(lift).toMatchObject({
      of: { pattern: "horizontal_press", equipment: "barbell" },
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

    // never done, its muscle is: chest in 2 weeks of 4, 0,5 × 10 of costanza lost
    const dips = [push[0], await item("exercise", "Dips", press)] as const;
    const fresh = await train("2026-12-30", dips, [8, 8, 8]);
    expect((await view(who, "2026-12-30", fresh)).score?.value).toBe(95);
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
    const part = async (day: IsoDate, id: string, key = "progression") =>
      (await view(who, day, id)).score!.parts.find((p) => p.key === key)!;
    expect((await part("2026-11-24", fourth)).refBand).toBeUndefined();
    expect((await part("2026-12-01", fifth)).refBand).toEqual([0.33, 1]);
    // no muscle known: its costanza is his rhythm alone, from its days before
    expect((await part("2026-12-01", fifth, "constancy")).score).toBe(1);
    // his loads 50 · 55 · 60 say the step, not the usual 2,5 (TR-02)
    await train("2026-12-08", pull, [
      [8, "50"],
      [8, "55"],
    ]);
    const sixth = await view(who, "2026-12-15", await train("2026-12-15", pull, [8]));
    expect(Object.values(sixth.serie)[0]!.stepKg).toBe(5);
  });

  it("an exercise's own advice, place and sets, one skipped, warm-ups and another day's left out", async () => {
    const { who, item, train, lift } = await gym("c@example.test");
    const of = (name: string, pattern: string, equipment: string, muscleGroups: string) =>
      item("exercise", name, { pattern, equipment, muscleGroups });
    const bench = await of("Bench", "horizontal_press", "barbell", "chest");
    const fly = await of("Fly", "fly", "cable", "chest");
    const row = await of("Row", "horizontal_pull", "machine", "upper_back");
    const upper = [await item("routine", "Upper", {}), bench] as const;
    const first = await train("2026-11-02", upper, [8, 8], { warmups: 3, restS: 80 });
    await lift(first, "2026-11-02", fly, [10], { warmups: 2, restS: 80, place: 1 });
    // the fly first in its session: not like today's (TR-20)
    await train("2026-11-05", [await item("routine", "Other", {}), fly], [14]);
    const done = await train("2026-11-09", upper, [9, 8], { warmups: 1 });
    await lift(done, "2026-11-09", fly, [11], { place: 1 });
    const skipped = { status: "skipped", place: 2 } as const;
    const left = await lift(done, "2026-11-09", row, [], skipped);
    await lift(done, "2026-11-08", bench, [12]);

    const v = await view(who, "2026-11-09", done);
    // asked 9 · 8, 11 and 3 × 8: volume (3 of 6) 0,2 × 25, the rest full but costanza, not
    // known: 70 of 90; the first: 3 of the 5 of a start, 0,4 × 25: 75 of 90
    expect(v.trend).toEqual({
      days: ["2026-11-02", "2026-11-09"],
      volume: [3, 3],
      voto: [83, 78],
    });
    // 5,56 points of volume by each exercise's sets (MOD-61)
    const split = v.score!.parts.find((p) => p.key === "volume")!.split!;
    expect(Object.values(split).map((x) => Math.round(x * 100))).toEqual([370, 185, 0]);
    // its own exercise of the day before is no «last time»; the fly's is the one at its place
    expect(v.cube.parts.map((p) => p.lastDay)).toEqual([
      "2026-11-02",
      "2026-11-02",
      undefined,
    ]);
    const parts = Object.values(v.serie);
    expect(parts.map((p) => p.restS)).toEqual([90, 60, 90]);
    expect(parts.map((p) => p.skipped)).toEqual([false, false, true]);
    expect(parts.map((p) => p.stepKg)).toEqual([2.5, 2.5, 1]);
    expect(parts[2]!.entryId).toBe(left);
    expect(parts.map((p) => p.sets.map((x) => x.reps))).toEqual([[5, 9, 8], [11], []]);
    expect(parts[1]!.trend!.days).toEqual(["2026-11-02", "2026-11-05", "2026-11-09"]);
    // the bench's working sets in the 7 days to each
    expect(parts[0]!.trend!.volume).toEqual([2, 3, 3]);
    // five warm-ups before it, 80 s after each; the change not learnt
    expect(v.pauses).toEqual({ warmupRestS: 80, transitionS: 90 });
    // no recuperi: 65 and 60 of 80; the bench alone in the first, 68,3 of 80
    const light = await view(who, "2026-11-09", done, noRests);
    expect(light.trend!.voto).toEqual([81, 75]);
    expect(Object.values(light.serie)[0]!.trend!.voto[0]).toBe(85);

    // two on a day a month later. In corso, not tired: 1 of the 2 asked, 0,2 × 25; costanza, its
    // own week of 4, 0,25 × 10: 52,5 of 80
    const going = { status: "planned", readiness: "3" } as const;
    const begun = await train("2026-12-10", upper, [9], going);
    // a tired day's: one set of 9 reps for the bench, 54 s; the fly skipped
    const tired = { status: "planned", readiness: "2" } as const;
    const planned = await train("2026-12-10", upper, [], tired);
    await lift(planned, "2026-12-10", fly, [], { status: "skipped", place: 1 });
    expect((await view(who, "2026-12-10", begun)).score?.value).toBe(66);
    expect((await view(who, "2026-12-10", planned)).minutes).toBe(1);
  });
});
