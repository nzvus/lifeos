import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import {
  checkSet,
  finishSession,
  readExercises,
  readTrainingHistory,
  saveExerciseSettings,
  changeSet,
  saveSet,
  setExerciseSets,
  setReadiness,
  startSession,
} from "./index";

const set = (reps: string, kg: string) => {
  const c = checkSet({ reps, loadKg: kg, rir: "", durationS: "", warmup: false });
  if (!c.ok) throw new Error(c.error);
  return c.set;
};

describe("timing, readiness and an exercise's own settings", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let bench: string;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    bench = (
      await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "exercise", name: "Panca piana" })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  });
  afterAll(() => close());

  it("ACT-13, TR-06: a past serie changed keeps its times; another user's is not touched", async () => {
    const t0 = new Date("2026-10-21T07:00:00Z");
    const sid = await startSession(db, a, {
      day: "2026-10-21",
      startAt: t0,
      routineId: null,
      exerciseIds: [bench],
    });
    const ex = (await readEntry(db, a, sid))!.children[0]!.id;
    const at = (sec: number) => new Date(t0.getTime() + sec * 1000);
    await saveSet(db, a, ex, 0, set("10", "60"), at(40), { startedAt: at(0) });
    expect(await changeSet(db, b, ex, 0, set("1", "1"))).toBe(false);
    expect(await changeSet(db, a, ex, 5, set("9", "62.5"))).toBe(false);
    expect(await changeSet(db, a, ex, 0, set("9", "62.5"))).toBe(true);
    const row = (await readEntry(db, a, sid))!.children[0]!.sets[0]!;
    expect([row.reps, Number(row.loadKg), row.done]).toEqual([9, 62.5, true]);
    expect([row.startedAt?.toISOString(), row.endedAt?.toISOString()]).toEqual([
      at(0).toISOString(),
      at(40).toISOString(),
    ]);
  });

  it("keeps a set's start only when it is before the end; a ticked set is done", async () => {
    const t = new Date("2026-10-20T07:00:00Z");
    const sid = await startSession(db, a, {
      day: "2026-10-20",
      startAt: t,
      routineId: null,
      exerciseIds: [bench],
    });
    const ex = (await readEntry(db, a, sid))!.children[0]!.id;
    const at = (sec: number) => new Date(t.getTime() + sec * 1000);
    expect(
      await saveSet(db, a, ex, 0, set("10", "60"), at(40), { startedAt: at(0) }),
    ).toBe(true);
    // A start after the end is not kept.
    expect(
      await saveSet(db, a, ex, 1, set("9", "60"), at(160), {
        startedAt: at(200),
      }),
    ).toBe(true);
    const rows = (await readEntry(db, a, sid))!.children[0]!.sets;
    expect(rows.map((r) => [r.startedAt?.toISOString() ?? null, r.done])).toEqual([
      [at(0).toISOString(), true],
      [null, true],
    ]);
    await finishSession(db, a, sid, at(600));
    // History reads done sets only: a set left not done (an imported plan's) is out.
    await db.insert(s.trainingSets).values({
      userId: a.id,
      entryId: ex,
      position: 2,
      reps: 8,
      loadKg: "60",
      done: false,
    });
    const h2 = await readTrainingHistory(
      db,
      a,
      [bench],
      "00000000-0000-0000-0000-000000000000",
      "2026-10-21",
    );
    expect(h2.byExercise.get(bench)![0]!.sets.map((x) => x.reps)).toEqual([10, 9]);
    expect(h2.sessions[0]![0]![0]!.startedAt).toBe(at(0).getTime());
  });

  it("stores readiness 1–5 on the session, the owner's only", async () => {
    const sid = await startSession(db, a, {
      day: "2026-10-22",
      startAt: new Date("2026-10-22T07:00:00Z"),
      routineId: null,
      exerciseIds: [],
    });
    expect(await setReadiness(db, b, sid, 3)).toBe(false);
    expect(await setReadiness(db, a, sid, 6)).toBe(false);
    expect(await setReadiness(db, a, sid, 2)).toBe(true);
    expect(Number((await readEntry(db, a, sid))!.values["readiness"])).toBe(2);
    expect(await setReadiness(db, a, sid, null)).toBe(true);
    expect((await readEntry(db, a, sid))!.values["readiness"]).toBeUndefined();
  });

  it("Q-379 (a): the serie set for today are kept on the session's exercise; bounds and owner checked", async () => {
    const sid = await startSession(db, a, {
      day: "2026-10-22",
      startAt: new Date("2026-10-22T07:00:00Z"),
      routineId: null,
      exerciseIds: [bench],
    });
    const ex = (await readEntry(db, a, sid))!.children[0]!.id;
    const sets = async () => (await readEntry(db, a, sid))!.children[0]!.values["sets"];
    expect(await setExerciseSets(db, b, ex, 4)).toBe(false);
    expect(await setExerciseSets(db, a, ex, 11)).toBe(false);
    expect(await setExerciseSets(db, a, sid, 4)).toBe(false);
    expect(await setExerciseSets(db, a, ex, 4)).toBe(true);
    expect(Number(await sets())).toBe(4);
    expect(await setExerciseSets(db, a, ex, null)).toBe(true);
    expect(await sets()).toBeUndefined();
  });

  it("an exercise's own rest and setup: set, read back, cleared; bounds and owner checked", async () => {
    expect(await saveExerciseSettings(db, b, bench, { restS: 90, setupS: 5 })).toBe(
      false,
    );
    expect(await saveExerciseSettings(db, a, bench, { restS: 900, setupS: 5 })).toBe(
      false,
    );
    expect(await saveExerciseSettings(db, a, bench, { restS: 90, setupS: 8 })).toBe(true);
    expect((await readExercises(db, a))[0]).toMatchObject({ restS: 90, setupS: 8 });
    expect(await saveExerciseSettings(db, a, bench, { restS: null, setupS: 8 })).toBe(
      true,
    );
    expect((await readExercises(db, a))[0]).toMatchObject({ restS: null, setupS: 8 });
    // TR-07: the gym changes the rest alone — the setup is not touched
    expect(await saveExerciseSettings(db, a, bench, { restS: 105 })).toBe(true);
    expect((await readExercises(db, a))[0]).toMatchObject({ restS: 105, setupS: 8 });
  });

  it("TR-01, TR-20, Q-638 (a): the second exercise done first keeps its stored position; its place is the clock's", async () => {
    const add = async (name: string) => {
      const [x] = await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "exercise", name })
        .returning({ id: s.catalogItems.id });
      await db.insert(s.catalogValues).values({
        userId: a.id,
        itemId: x!.id,
        field: "muscleGroups",
        text: "triceps",
      });
      return x!.id;
    };
    const ids = [await add("Pushdown"), await add("Overhead")];
    const t0 = new Date("2026-10-19T07:00:00Z");
    const sid = await startSession(db, a, {
      day: "2026-10-19",
      startAt: t0,
      routineId: null,
      exerciseIds: ids,
    });
    const at = (sec: number) => new Date(t0.getTime() + sec * 1000);
    const [first, second] = (await readEntry(db, a, sid))!.children.map((c) => c.id);
    // the gym opens any exercise with a tap on its chip: no write but the set
    await saveSet(db, a, second!, 0, set("10", "20"), at(40), { startedAt: at(0) });
    await saveSet(db, a, first!, 0, set("10", "20"), at(400), { startedAt: at(360) });
    await finishSession(db, a, sid, at(600));
    expect(
      (await readEntry(db, a, sid))!.children.map((c) => [
        c.id,
        Number(c.values["position"]),
      ]),
    ).toEqual([
      [first, 0],
      [second, 1],
    ]);
    const h = await readTrainingHistory(db, a, ids, null, "2026-10-20");
    expect(ids.map((id) => h.byExercise.get(id)![0]!.place)).toEqual([1, 0]);
  });
});
