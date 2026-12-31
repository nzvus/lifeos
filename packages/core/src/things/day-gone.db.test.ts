// A percorso and a scheda put as done on a day gone (W-219 (5), PRD-22, BD-43, TRAIN-37): no hour is
// made up, one «Annulla» puts every row back, the day's steps stay the count's, and a session with no
// serie said is judged by nothing and moves no advice. An esercizio is its serie: refused.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { daySteps, readEnergyRows } from "../energy";
import { instantAt, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createRoute } from "../movement/routes";
import { readSessionKeys } from "../plans/read";
import { clock, NOW, on, repeatBed, TODAY } from "../plans/test-repeat";
import {
  finishSession,
  readExercises,
  readHistory,
  readRoutines,
  readRoutineSession,
  saveSet,
  startSession,
} from "../training";
import { readMuscleDays, readTrainingHistory } from "../training/history";
import { readExerciseLog, recordsOf } from "../training/log";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { logThing } from "./log";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let statements = 0;
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `gone${(n += 1)}@example.test`),
  );
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  db = t.db as unknown as Db;
  close = t.close;
  const query = t.client.query.bind(t.client);
  t.client.query = ((...args: Parameters<typeof query>) => {
    statements += 1;
    return query(...args);
  }) as typeof t.client.query;
});
afterAll(() => close());
beforeEach(async () => {
  a = await user();
});

const { item, routine } = repeatBed(() => ({ db, a, food: "" }));
const GONE = on(-3);
const log = (id: string, day: IsoDate, minute: number | null, owner = a, made?: string) =>
  logThing(
    db,
    owner,
    { key: "item:" + id, day, minute },
    { clock, now: NOW, today: TODAY, choices: [], ...(made ? { id: made } : {}) },
  );
const top = (day: IsoDate) =>
  db
    .select()
    .from(s.entries)
    .where(
      and(eq(s.entries.userId, a.id), eq(s.entries.day, day), isNull(s.entries.parentId)),
    );
/** A percorso of 3 km in 25 minutes; one run has its esercizio. */
const route = async (mode: "walk" | "run") => {
  if (mode === "run") {
    const itemId = await item("exercise", "Corsa");
    const says = { userId: a.id, itemId, field: "pattern", text: "run" };
    await db.insert(s.catalogValues).values(says);
  }
  return createRoute(db, a, {
    ...{ name: "Al parco", mode, distanceKm: 3, durationMin: 25 },
    ...{ walkingM: mode === "walk" ? 3000 : null, mapsUrl: null },
  });
};
const took = async (what: () => Promise<unknown>) => {
  const was = statements;
  await what();
  return statements - was;
};

describe.each(["walk", "run"] as const)(
  "a percorso put done on a day gone: %s",
  (mode) => {
    it("has no hour; asked twice it is stored once; one «Annulla» puts every row back", async () => {
      const id = await route(mode);
      const before = await ownerTables(db, a);
      const tap = crypto.randomUUID();
      const r = await log(id, GONE, null, a, tap);
      expect(await log(id, GONE, null, a, tap)).toMatchObject({ ok: true, id: tap });
      expect(await top(GONE)).toMatchObject([
        {
          ...{ id: tap, status: "done", startAt: null, endAt: null },
          ...(mode === "run" ? { kind: "session" } : { kind: "trip", itemId: id }),
        },
      ]);
      const sets = await db
        .select()
        .from(s.trainingSets)
        .where(eq(s.trainingSets.userId, a.id));
      // a run is its minutes and its km, at no hour
      expect(sets).toMatchObject(
        mode === "run"
          ? [{ durationS: 1500, distanceM: "3000.0", startedAt: null, endedAt: null }]
          : [],
      );
      if (!r.ok) throw new Error(r.refused);
      expect(await undo(db, a, r.undo)).toMatchObject({ ok: true });
      expect(await ownerTables(db, a)).toEqual(before);
    });

    it("its steps are never added to the day's count (BD-43)", async () => {
      const id = await route(mode);
      await logThing(
        db,
        a,
        { key: "kind:steps", day: GONE, minute: 1300, amount: 9000 },
        { clock, now: NOW, today: TODAY, choices: [] },
      );
      const count = async () =>
        daySteps(await readEnergyRows(db, a, GONE, GONE), GONE, {
          kg: 70,
          heightCm: 175,
        });
      expect((await count()).total).toBe(9000);
      expect(await log(id, GONE, null)).toMatchObject({ ok: true });
      const after = await count();
      expect([after.total, after.spans.length]).toEqual([9000, 1]);
    });

    it("no statement more than at an hour of that day; another user's is refused", async () => {
      const id = await route(mode);
      const [none, hour] = [
        await took(() => log(id, GONE, null)),
        await took(() => log(id, on(-4), 600)),
      ];
      expect(none).toBeLessThanOrEqual(hour);
      expect(await log(id, GONE, null, await user())).toEqual({
        ...{ ok: false, refused: "not_yet" },
      });
    });

    it("today and on a day to come it is as before", async () => {
      const id = await route(mode);
      await log(id, TODAY, null);
      expect(await top(TODAY)).toMatchObject([{ status: "done", endAt: NOW }]);
      await log(id, on(2), 600);
      expect(await top(on(2))).toMatchObject([
        { status: "planned", startAt: instantAt(on(2), 600, clock) },
      ]);
      // at an hour of a day gone, said by the spot
      await log(id, GONE, 600);
      expect(await top(GONE)).toMatchObject([
        { status: "done", startAt: instantAt(GONE, 600, clock) },
      ]);
    });
  },
);

describe("a scheda put done on a day gone", () => {
  /** Push, with three sessions of three serie before the day gone; its last, and its esercizio. */
  const trained = async () => {
    const push = await routine();
    const [part] = await db
      .select({ id: s.catalogParts.partItemId })
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, push));
    const lift = part!.id;
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: lift, field: "muscleGroups", text: "petto" });
    let last = "";
    for (const day of [on(-20), on(-15), on(-10)]) {
      const startAt = instantAt(day, 1080, clock);
      const at = (min: number) => new Date(startAt.getTime() + min * 60_000);
      const of = { day, startAt, routineId: push, exerciseIds: [lift] };
      last = await startSession(db, a, of);
      const [x] = await db
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(eq(s.entries.parentId, last));
      const set = { reps: 8, loadKg: "40", rir: 2, durationS: null, warmup: false };
      for (const k of [0, 1, 2])
        await saveSet(db, a, x!.id, k, { ...set, loadEntry: "total" }, at(3 * k + 3));
      await finishSession(db, a, last, at(30));
    }
    return { push, lift, last };
  };

  it("has no hour and no serie; asked twice it is stored once; one «Annulla» puts every row back", async () => {
    const { push, lift } = await trained();
    const before = await ownerTables(db, a);
    const tap = crypto.randomUUID();
    const r = await log(push, GONE, null, a, tap);
    expect(await log(push, GONE, null, a, tap)).toMatchObject({ ok: true, id: tap });
    const none = { startAt: null, endAt: null };
    expect(await top(GONE)).toMatchObject([
      { id: tap, kind: "session", itemId: push, status: "done", ...none },
    ]);
    const kids = await db.select().from(s.entries).where(eq(s.entries.parentId, tap));
    // as «Finisci» leaves an esercizio with no serie
    expect(kids).toMatchObject([{ itemId: lift, status: "skipped", ...none }]);
    if (!r.ok) throw new Error(r.refused);
    expect(await undo(db, a, r.undo)).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("no advice, history, record or muscle's day moves; it counts as one more of the scheda", async () => {
    const { push, lift, last } = await trained();
    const judged = async () => {
      const exercises = await readExercises(db, a, TODAY);
      const history = await readTrainingHistory(db, a, [lift], null, TODAY);
      const logged = (await readExerciseLog(db, a, lift)).get(lift) ?? [];
      return {
        exercises,
        history,
        ...{ logged, records: recordsOf(logged) },
        lastTime: await readHistory(db, a, [lift], crypto.randomUUID()),
        muscle: (await readMuscleDays(db, a, TODAY, exercises))(lift),
      };
    };
    const uses = async () =>
      (await readRoutines(db, a, TODAY, await readExercises(db, a)))[0]!.uses;
    const [was, times] = [await judged(), await uses()];
    expect(was.records).not.toBeNull();
    const r = await log(push, GONE, null);
    if (!r.ok) throw new Error(r.refused);
    expect(await judged()).toEqual(was);
    expect(await uses()).toBe(times + 1);
    // a ciclo's turn: done with that scheda
    const turns = await readSessionKeys(db, a, GONE);
    expect(turns).toEqual([{ day: GONE, keys: [push, lift] }]);
    // the box still opens on the last one with something to draw; asked for, this one
    expect(await readRoutineSession(db, a, push)).toBe(last);
    expect(await readRoutineSession(db, a, push, r.id)).toBe(r.id);
  });

  it("no statement more than planned on a day to come, a percorso there too", async () => {
    const { push } = await trained();
    await route("walk");
    const [gone, coming] = [
      await took(() => log(push, GONE, null)),
      await took(() => log(push, on(3), 1080)),
    ];
    expect(gone).toBeLessThanOrEqual(coming);
  });

  it("one in the Cestino, or with no esercizio: refused", async () => {
    const { push, lift } = await trained();
    const bin = (id: string, deletedAt: Date | null) =>
      db.update(s.catalogItems).set({ deletedAt }).where(eq(s.catalogItems.id, id));
    for (const id of [push, lift]) {
      await bin(id, NOW);
      expect(await log(push, GONE, null)).toEqual({ ok: false, refused: "not_yet" });
      await bin(id, null);
    }
    expect(await log(push, GONE, null)).toMatchObject({ ok: true });
  });

  it("at an hour, another user's, or an esercizio alone: refused, nothing written", async () => {
    const { push, lift } = await trained();
    const before = await ownerTables(db, a);
    const refused = { ok: false, refused: "not_yet" };
    expect(await log(push, GONE, 600)).toEqual(refused);
    expect(await log(push, GONE, null, await user())).toEqual(refused);
    expect(await log(lift, GONE, null)).toEqual(refused);
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("a serie saved in it later counts: its esercizio is done again", async () => {
    const { push } = await trained();
    const r = await log(push, GONE, null);
    if (!r.ok) throw new Error(r.refused);
    const child = eq(s.entries.parentId, r.id);
    const [x] = await db.select().from(s.entries).where(child);
    const set = { reps: 8, loadKg: "40", rir: 2, durationS: null, warmup: false };
    await saveSet(db, a, x!.id, 0, { ...set, loadEntry: "total" }, NOW);
    await finishSession(db, a, r.id, NOW);
    expect(await db.select().from(s.entries).where(child)).toMatchObject([
      { status: "done" },
    ]);
  });
});
