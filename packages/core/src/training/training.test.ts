import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDay } from "../day";
import { readEntry, restoreEntry, trashEntry, trashPlanned } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import {
  addExercise,
  checkSet,
  createExercise,
  finishSession,
  reopenSession,
  reorderExercises,
  substituteExercise,
  dropExercise,
  saveRoutineFromSession,
  setRoutineExercises,
  changeRoutineExercise,
  withExercise,
  readExercises,
  readRoutines,
  readTrainingHistory,
  readWeekWork,
  changeSet,
  changeSide,
  readExerciseLog,
  removeSet,
  saveSet,
  startSession,
} from "./index";

const typed = (reps: string, loadKg = "", rir = "", durationS = "") => ({
  reps,
  loadKg,
  rir,
  durationS,
  warmup: false,
});

describe("a scheda's exercises after one change (W-42)", () => {
  const all = new Set(["a", "b", "c", "x"]);
  it("adds at the end once, moves to a place, takes off", () => {
    expect(withExercise([], all, "a", "end")).toEqual(["a"]);
    expect(withExercise(["a", "b"], all, "a", "end")).toEqual(["a", "b"]);
    expect(withExercise(["a", "b", "c"], all, "c", 1)).toEqual(["c", "a", "b"]);
    expect(withExercise(["a", "b", "c"], all, "a", 2)).toEqual(["b", "a", "c"]);
    expect(withExercise(["a", "b", "c"], all, "a", 9)).toEqual(["b", "c", "a"]);
    expect(withExercise(["a", "b"], all, "a", null)).toEqual(["b"]);
    expect(withExercise(["a"], all, "b", 1)).toBeNull();
  });
  it("an archived one stays in it, and the places are the ones he sees", () => {
    const shown = new Set(["a", "b", "c"]);
    expect(withExercise(["x", "a", "b", "c"], shown, "c", 2)).toEqual([
      "x",
      "a",
      "c",
      "b",
    ]);
  });
});

describe("a set typed in the gym", () => {
  it("keeps the load exact with a comma, and needs reps or a time", () => {
    expect(checkSet(typed("8", "62,5", "2"))).toEqual({
      ok: true,
      set: {
        reps: 8,
        loadKg: "62.5",
        loadEntry: "total",
        rir: 2,
        durationS: null,
        warmup: false,
      },
    });
    expect(checkSet({ ...typed("10", "12,5"), perDumbbell: true })).toMatchObject({
      ok: true,
      set: { loadKg: "25", loadEntry: "per_dumbbell" },
    });
    expect(checkSet(typed("", "", "", "45"))).toMatchObject({
      ok: true,
      set: { durationS: 45 },
    });
    expect(checkSet(typed(""))).toEqual({ ok: false, error: "empty" });
    expect(checkSet(typed("8,5"))).toEqual({ ok: false, error: "reps" });
    expect(checkSet(typed("8", "2000"))).toEqual({ ok: false, error: "loadKg" });
    expect(checkSet(typed("8", "60", "11"))).toEqual({ ok: false, error: "rir" });
  });
});

describe("a session in gym mode", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let bench: string;
  let curl: string;
  let push: string;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const item = async (catalog: string, name: string) =>
      (
        await db
          .insert(s.catalogItems)
          .values({ userId: a.id, catalog, name })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
    bench = await item("exercise", "Panca piana");
    curl = await item("exercise", "Curl con manubri");
    push = await item("routine", "Push");
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: bench, field: "pattern", text: "horizontal_press" },
      { userId: a.id, itemId: curl, field: "equipment", text: "manubri" },
    ]);
    await db.insert(s.catalogParts).values([
      { userId: a.id, itemId: push, position: 0, partItemId: bench },
      { userId: a.id, itemId: push, position: 1, partItemId: curl },
    ]);
  });
  afterAll(() => close());

  it("reads the routines with their exercises, and the exercises with their pattern", async () => {
    const exercises = await readExercises(db, a);
    expect(exercises.map((e) => [e.name, e.pattern, e.equipment])).toEqual([
      ["Curl con manubri", null, "dumbbell"], // «manubri» saved in Italian, read as its key
      ["Panca piana", "horizontal_press", null],
    ]);
    expect(await readRoutines(db, a, "2026-10-17", exercises)).toEqual([
      {
        id: push,
        name: "Push",
        uses: 0,
        // its life rides on the same read (MOD-20): never trained, made today
        life: { uses: 0, last: null, made: expect.any(String) },
        exercises: [
          { exerciseId: bench, name: "Panca piana" },
          { exerciseId: curl, name: "Curl con manubri" },
        ],
      },
    ]);
    expect(await readExercises(db, b)).toEqual([]);
  });

  it("starts, saves each set as ticked, adds an exercise, and finishes with its minutes", async () => {
    const start = new Date("2026-10-16T16:00:00Z");
    const id = await startSession(db, a, {
      day: "2026-10-16",
      startAt: start,
      routineId: push,
      exerciseIds: [bench],
    });
    const x = (await readEntry(db, a, id))!.children[0]!;
    const first = checkSet(typed("8", "60", "2"));
    if (!first.ok) throw new Error("expected a valid set");
    expect(await saveSet(db, a, x.id, 0, first.set, start)).toBe(true);
    // ticked again with a correction: the same position is replaced
    expect(
      await saveSet(
        db,
        a,
        x.id,
        0,
        {
          reps: 9,
          loadKg: "60",
          rir: 1,
          durationS: null,
          warmup: false,
          loadEntry: "total",
        },
        start,
      ),
    ).toBe(true);
    await saveSet(
      db,
      a,
      x.id,
      1,
      {
        reps: 8,
        loadKg: "60",
        rir: 1,
        durationS: null,
        warmup: false,
        loadEntry: "total",
      },
      start,
    );
    expect(await removeSet(db, a, x.id, 1)).toBe(true);
    expect(await addExercise(db, a, id, curl)).not.toBeNull();
    expect(
      await saveSet(
        db,
        b,
        x.id,
        2,
        {
          reps: 1,
          loadKg: null,
          rir: null,
          durationS: null,
          warmup: false,
          loadEntry: "total",
        },
        start,
      ),
    ).toBe(false);
    expect(await finishSession(db, b, id, new Date("2026-10-16T17:00:00Z"))).toBe(false);
    expect(await finishSession(db, a, id, new Date("2026-10-16T16:52:00Z"))).toBe(true);

    const done = (await readEntry(db, a, id))!;
    expect(done).toMatchObject({ status: "done", values: { durationMin: "52.0000" } });
    expect(done.item?.name).toBe("Push");
    expect(
      done.children.map((c) => [
        c.item?.name,
        c.status,
        c.sets.map((t) => [t.reps, t.loadKg, t.rir]),
      ]),
    ).toEqual([
      ["Panca piana", "done", [[9, "60.00", 1]]],
      ["Curl con manubri", "skipped", []],
    ]);
  });

  it("reopens a finished session: in progress again, no end, no minutes", async () => {
    const id = await startSession(db, a, {
      day: "2099-10-17",
      startAt: new Date("2099-10-17T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench],
    });
    expect(await reopenSession(db, a, id)).toBe(false); // not finished yet
    await finishSession(db, a, id, new Date("2099-10-17T16:30:00Z"));
    expect(await reopenSession(db, b, id)).toBe(false);
    expect(await reopenSession(db, a, id)).toBe(true);
    const open = (await readEntry(db, a, id))!;
    expect(open.status).toBe("planned");
    const [row] = await db.select().from(s.entries).where(eq(s.entries.id, id));
    expect(row!.endAt).toBeNull();
    expect(open.values.durationMin).toBeUndefined();
    expect(open.children.map((c) => c.status)).toEqual(["planned"]);
  });

  it("an exercise added after one was taken off comes last, never beside another", async () => {
    const id = await startSession(db, a, {
      day: "2026-10-21",
      startAt: new Date("2026-10-21T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    const kids = async () =>
      (await readEntry(db, a, id))!.children.map((c) => [
        c.item?.name,
        Number(c.values.position),
      ]);
    const [x, y] = (await readEntry(db, a, id))!.children.map((c) => c.id);
    await dropExercise(db, a, x!, true);
    await addExercise(db, a, id, bench);
    expect(await kids()).toEqual([
      ["Curl con manubri", 1],
      ["Panca piana", 2],
    ]);
    // the last one off, another added, the first back: each has its own place
    await dropExercise(db, a, y!, true);
    await addExercise(db, a, id, curl);
    await dropExercise(db, a, y!, false);
    expect(new Set((await kids()).map(([, at]) => at)).size).toBe(3);
  });

  it("«Fai dopo» reorders a live session's exercises, all or nothing (session.md §5.2)", async () => {
    const id = await startSession(db, a, {
      day: "2026-10-20",
      startAt: new Date("2026-10-20T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    const kids = async () =>
      (await readEntry(db, a, id))!.children.map((c) => [
        c.item?.name,
        Number(c.values.position),
      ]);
    const [x, y] = (await readEntry(db, a, id))!.children.map((c) => c.id);
    expect(await reorderExercises(db, a, id, [y!, x!])).toBe(true);
    expect(await kids()).toEqual([
      ["Curl con manubri", 0],
      ["Panca piana", 1],
    ]);
    expect(await reorderExercises(db, a, id, [y!])).toBe(false); // one missing
    expect(await reorderExercises(db, a, id, [x!, x!])).toBe(false); // one twice
    expect(await reorderExercises(db, b, id, [x!, y!])).toBe(false); // not theirs
  });

  it("«Cambia» swaps an exercise not begun, never one with sets (session.md §5.2)", async () => {
    const id = await startSession(db, a, {
      day: "2026-10-21",
      startAt: new Date("2026-10-21T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    const [x, y] = (await readEntry(db, a, id))!.children.map((c) => c.id);
    expect(await substituteExercise(db, a, x!, curl)).toBe(bench);
    expect((await readEntry(db, a, id))!.children[0]!.item?.name).toBe(
      "Curl con manubri",
    );
    await saveSet(
      db,
      a,
      y!,
      0,
      {
        reps: 10,
        loadKg: "12",
        loadEntry: "total",
        rir: 2,
        durationS: null,
        warmup: false,
      },
      new Date("2026-10-21T16:05:00Z"),
    );
    expect(await substituteExercise(db, a, y!, bench)).toBeNull();
    expect(await substituteExercise(db, b, x!, bench)).toBeNull();
  });

  it("«Togli» takes an esercizio off its sessione with its serie, and puts it back whole (Q-417 (a), W-129 (17))", async () => {
    const id = await startSession(db, a, {
      day: "2026-09-01",
      startAt: new Date("2026-09-01T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    const [x] = (await readEntry(db, a, id))!.children.map((c) => c.id);
    await saveSet(
      db,
      a,
      x!,
      0,
      {
        reps: 10,
        loadKg: "60",
        loadEntry: "total",
        rir: 1,
        durationS: null,
        warmup: false,
      },
      new Date("2026-09-01T16:05:00Z"),
    );
    const names = async () =>
      (await readEntry(db, a, id))!.children.map((c) => [c.item?.name, c.sets.length]);
    // not theirs; then gone from the session, its set still stored
    expect(await dropExercise(db, b, x!, true)).toBe(false);
    expect(await dropExercise(db, a, x!, true)).toBe(true);
    expect(await names()).toEqual([["Curl con manubri", 0]]);
    expect(
      await db.select().from(s.trainingSets).where(eq(s.trainingSets.entryId, x!)),
    ).toHaveLength(1);
    expect(await dropExercise(db, a, x!, true)).toBe(false);
    // back, with its set
    expect(await dropExercise(db, a, x!, false)).toBe(true);
    expect(await names()).toEqual([
      ["Panca piana", 1],
      ["Curl con manubri", 0],
    ]);
    // never a session itself
    expect(await dropExercise(db, a, id, true)).toBe(false);
  });

  it("takes a session's exercises to the trash with it, and brings them back", async () => {
    const id = await startSession(db, a, {
      day: "2026-10-19",
      startAt: new Date("2026-10-19T16:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    const live = async () =>
      (
        await db
          .select({ id: s.entries.id })
          .from(s.entries)
          .where(eq(s.entries.parentId, id))
      ).length;
    const trashed = async () =>
      (
        await db
          .select({ d: s.entries.deletedAt })
          .from(s.entries)
          .where(eq(s.entries.parentId, id))
      ).filter((r) => r.d !== null).length;
    expect(await live()).toBe(2);
    expect(await trashEntry(db, a, id)).toBe(true);
    expect(await trashed()).toBe(2);
    expect(await restoreEntry(db, a, id)).toBe(true);
    expect(await trashed()).toBe(0);
    // A planned session removed by «Togli i previsti» takes its exercises too.
    expect(await trashPlanned(db, a, [id])).toEqual([id]);
    expect(await trashed()).toBe(2);
    // Orphans left by the old trash (parent gone, children live) are not on the day.
    await db.update(s.entries).set({ deletedAt: null }).where(eq(s.entries.parentId, id));
    const day = await loadDay(db, a, "2026-10-19");
    expect([...day.timed, ...day.untimed].map((i) => i.kind.key)).not.toContain(
      "session_exercise",
    );
  });

  it("counts the week's working sets per exercise, for «cosa aggiungere»", async () => {
    const week = await readWeekWork(db, a, "2026-10-19");
    expect(week.find((w) => w.exerciseId === bench)?.sets).toBe(1);
    // A week later the bench is still known (28 days), with no sets this week.
    expect(
      (await readWeekWork(db, a, "2026-10-26")).find((w) => w.exerciseId === bench),
    ).toEqual({
      exerciseId: bench,
      sets: 0,
    });
    expect(await readWeekWork(db, b, "2026-10-19")).toEqual([]);
  });

  it("the week's sets: done ones with no warm-up, 7 days; an exercise of 28 days stays at 0 (session.md §5.4)", async () => {
    const [now, old, never] = (
      await db
        .insert(s.catalogItems)
        .values(
          ["Now", "Old", "Never"].map((name) => ({
            ...{ userId: b.id, catalog: "exercise", name },
          })),
        )
        .returning({ id: s.catalogItems.id })
    ).map((x) => x.id);
    const [done, undone, warmup] = [{ done: true }, {}, { done: true, warmup: true }];
    for (const [itemId, day, sets, deletedAt] of [
      [now, "2027-03-28", [done, warmup, undone, done]],
      [now, "2027-03-22", [done]], // the first of the 7 days
      [now, "2027-03-21", [done]],
      [old, "2027-03-01", [done]], // the first of the 28
      [never, "2027-02-28", [done]],
      [never, "2027-03-29", [done]],
      [never, "2027-03-28", [warmup, undone]],
      [never, "2027-03-28", [done], new Date()],
    ] as const) {
      const [e] = await db
        .insert(s.entries)
        .values({
          ...{ userId: b.id, kind: "session_exercise", status: "done" },
          ...{ itemId: itemId!, day, deletedAt: deletedAt ?? null },
        })
        .returning({ id: s.entries.id });
      await db
        .insert(s.trainingSets)
        .values(
          sets.map((x, position) => ({ userId: b.id, entryId: e!.id, position, ...x })),
        );
    }
    expect(await readWeekWork(db, b, "2027-03-28")).toEqual([
      { exerciseId: old, sets: 0 },
      { exerciseId: now, sets: 3 },
    ]);
  });

  it("«Salva nella routine»: today's exercises, in today's order, become the routine's", async () => {
    const order = async () =>
      (await readRoutines(db, a, "2026-10-20", await readExercises(db, a)))
        .find((r) => r.id === push)!
        .exercises.map((e) => e.exerciseId);
    const today = await startSession(db, a, {
      day: "2026-10-20",
      startAt: new Date("2026-10-20T16:00:00Z"),
      routineId: push,
      exerciseIds: [curl, bench],
    });
    expect(await saveRoutineFromSession(db, b, today)).toBe(false);
    expect(await saveRoutineFromSession(db, a, today)).toBe(true);
    expect(await order()).toEqual([curl, bench]);
    // Back as it was, for the tests after this one.
    const again = await startSession(db, a, {
      day: "2026-10-20",
      startAt: new Date("2026-10-20T18:00:00Z"),
      routineId: push,
      exerciseIds: [bench, curl],
    });
    await saveRoutineFromSession(db, a, again);
    expect(await order()).toEqual([bench, curl]);
    await trashEntry(db, a, today);
    await trashEntry(db, a, again);
  });

  it("PAT-62 a scheda composed: his live exercises in his order, each once; another's is refused", async () => {
    const order = async () =>
      (await readRoutines(db, a, "2026-10-20", await readExercises(db, a)))
        .find((r) => r.id === push)!
        .exercises.map((e) => e.exerciseId);
    expect(await setRoutineExercises(db, b, push, [curl])).toBe("gone");
    expect(await setRoutineExercises(db, a, push, [])).toBe("empty");
    expect(await setRoutineExercises(db, a, push, [push])).toBe("empty"); // not an exercise
    expect(await setRoutineExercises(db, a, push, [curl, bench, curl])).toBe("ok");
    expect(await order()).toEqual([curl, bench]);
    expect(await setRoutineExercises(db, a, push, [bench, curl])).toBe("ok");
    expect(await order()).toEqual([bench, curl]);
  });

  it("W-42 one exercise of a scheda added, moved, taken off; another's is refused; sessions stay", async () => {
    const list = async (owner = a) =>
      readRoutines(db, owner, "2026-10-20", await readExercises(db, owner), {
        empty: true,
      });
    const order = async () =>
      (await list()).find((r) => r.id === push)!.exercises.map((e) => e.exerciseId);
    const change = (exerciseId: string, to: number | "end" | null, owner = a) =>
      changeRoutineExercise(db, owner, { routineId: push, exerciseId, to });
    const sessions = () =>
      db.select().from(s.entries).where(eq(s.entries.userId, a.id)).orderBy(s.entries.id);
    const before = await sessions();

    expect(await order()).toEqual([bench, curl]);
    expect(await change(curl, 1)).toBe("ok");
    expect(await order()).toEqual([curl, bench]);
    expect(await change(curl, 99)).toBe("ok"); // past the last: the last
    expect(await order()).toEqual([bench, curl]);
    // another person's: refused, whole, on his scheda and with her exercise
    expect(await change(curl, null, b)).toBe("gone");
    expect(await change(push, "end")).toBe("gone"); // not an exercise
    const hers = (await createExercise(db, b, "Suo", {
      pattern: null,
      equipment: null,
      sides: "both",
    })) as { id: string };
    expect(await change(hers.id, "end")).toBe("gone");
    expect(await order()).toEqual([bench, curl]);

    // taken off one by one: the empty scheda stays, only where it is filled
    expect(await change(bench, null)).toBe("ok");
    expect(await change(bench, null)).toBe("gone"); // no longer in it
    expect(await change(bench, 1)).toBe("gone"); // nor put back by a move
    expect(await change(curl, null)).toBe("ok");
    expect(await order()).toEqual([]);
    expect(
      (await readRoutines(db, a, "2026-10-20", await readExercises(db, a))).some(
        (r) => r.id === push,
      ),
    ).toBe(false);
    expect((await list(b)).some((r) => r.id === push)).toBe(false);

    // two at once: both are there; asked twice, once
    await Promise.all([change(bench, "end"), change(curl, "end"), change(curl, "end")]);
    expect((await order()).sort()).toEqual([bench, curl].sort());
    await change(bench, 1);
    expect(await order()).toEqual([bench, curl]);
    expect(await sessions()).toEqual(before);
  });

  it("gives each exercise its sessions before the day, leaving out the one being judged", async () => {
    const of = async (owner: Owner, except: string | null) =>
      (await readTrainingHistory(db, owner, [bench, curl], except, "2026-10-18"))
        .byExercise;
    const h = await of(a, null);
    expect(h.get(bench)).toMatchObject([
      {
        day: "2026-10-16",
        sets: [{ reps: 9, loadKg: "60.00", durationS: null, warmup: false, rir: 1 }],
      },
    ]);
    expect((await of(a, h.get(bench)![0]!.sessionId)).size).toBe(0);
    expect((await of(b, null)).size).toBe(0);
  });

  it("creates an exercise gym mode can read, unless the name is taken", async () => {
    const made = await createExercise(db, a, "Alzate laterali ai cavi", {
      pattern: "lateral_raise",
      equipment: "cable",
      sides: "one_at_a_time",
    });
    expect(made).not.toBe("taken");
    expect(
      await createExercise(db, a, "alzate laterali ai cavi", {
        pattern: null,
        equipment: null,
        sides: "both",
      }),
    ).toBe("taken");
    expect(
      (await readExercises(db, a)).find((e) => e.name === "Alzate laterali ai cavi"),
    ).toMatchObject({
      pattern: "lateral_raise",
      equipment: "cable",
      sides: "one_at_a_time",
      unilateral: true,
    });
  });
});

describe("TR-13 one side at a time, on the database", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let raise: string;
  let sessionId: string;
  let entryId: string;
  const t = (s: number) => new Date(Date.parse("2026-12-05T11:00:00Z") + s * 1000);
  const set = (reps: number, rir: number | null = null) => ({
    reps,
    loadKg: "10",
    loadEntry: "total" as const,
    rir,
    durationS: null,
    warmup: false,
  });
  const rows = () =>
    db
      .select()
      .from(s.trainingSets)
      .where(eq(s.trainingSets.entryId, entryId))
      .orderBy(s.trainingSets.position);

  beforeAll(async () => {
    const made = await createTestDb();
    db = made.db as unknown as Db;
    close = made.close;
    a = ownerFromVerifiedSession(await createTestUser(made.db, "a@example.test"));
    raise = (
      await db
        .insert(s.catalogItems)
        .values({ userId: a.id, catalog: "exercise", name: "Cable lateral raise" })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
    sessionId = await startSession(db, a, {
      day: "2026-12-05",
      startAt: t(0),
      routineId: null,
      exerciseIds: [raise],
    });
    entryId = (await readEntry(db, a, sessionId))!.children[0]!.id;
  });
  afterAll(() => close());

  it("a serie is saved as two rows, sx then dx, each its own clock", async () => {
    expect(
      await saveSet(db, a, entryId, 0, set(12), t(90), {
        startedAt: t(0),
        sides: { leftEnd: t(40), rightStart: t(50) },
      }),
    ).toBe(true);
    await saveSet(db, a, entryId, 2, set(11), t(262), {
      startedAt: t(180),
      sides: { leftEnd: t(215), rightStart: t(225) },
    });
    expect(
      (await rows()).map((r) => [
        r.position,
        r.side,
        r.reps,
        r.startedAt?.getTime(),
        r.endedAt?.getTime(),
      ]),
    ).toEqual([
      [0, "left", 12, t(0).getTime(), t(40).getTime()],
      [1, "right", 12, t(50).getTime(), t(90).getTime()],
      [2, "left", 11, t(180).getTime(), t(215).getTime()],
      [3, "right", 11, t(225).getTime(), t(262).getTime()],
    ]);
  });

  it("times out of order save one row, as a serie of both sides", async () => {
    await saveSet(db, a, entryId, 4, set(10), t(400), {
      startedAt: t(350),
      sides: { leftEnd: t(380), rightStart: t(410) },
    });
    expect((await rows()).filter((r) => r.position >= 4).map((r) => r.side)).toEqual([
      null,
    ]);
    expect(await removeSet(db, a, entryId, 4)).toBe(true);
  });

  it("the day, the week's count and the log read each pair as one serie", async () => {
    const day = await loadDay(db, a, "2026-12-05");
    const read = [...day.timed, ...day.untimed]
      .flatMap((i) => i.children)
      .find((c) => c.id === entryId)!;
    expect(read.sets.map((x) => [x.position, x.reps, x.side])).toEqual([
      [0, 12, null],
      [2, 11, null],
    ]);
    expect(read.sets[0]!.endedAt?.getTime()).toBe(t(90).getTime());
    expect(await readWeekWork(db, a, "2026-12-05")).toEqual([
      { exerciseId: raise, sets: 2 },
    ]);
    await finishSession(db, a, sessionId, t(600));
    const log = (await readExerciseLog(db, a, raise)).get(raise)!;
    expect(log[0]!.sets).toEqual([
      { reps: 12, loadKg: "10.00", rir: null },
      { reps: 11, loadKg: "10.00", rir: null },
    ]);
    const { byExercise } = await readTrainingHistory(db, a, [raise], null, "2026-12-07");
    expect(byExercise.get(raise)!.at(-1)!.sets).toHaveLength(2);
  });

  it("a change and a «Togli» reach both rows of the pair", async () => {
    expect(await changeSet(db, a, entryId, 2, set(10, 1))).toBe(true);
    expect((await rows()).map((r) => [r.position, r.reps, r.rir])).toEqual([
      [0, 12, null],
      [1, 12, null],
      [2, 10, 1],
      [3, 10, 1],
    ]);
    // its times stay as measured (TR-06)
    expect((await rows())[3]!.startedAt?.getTime()).toBe(t(225).getTime());
    expect(await removeSet(db, a, entryId, 0)).toBe(true);
    expect((await rows()).map((r) => r.position)).toEqual([2, 3]);
  });

  it("saved again as one row, a pair leaves no dx behind", async () => {
    await saveSet(db, a, entryId, 2, set(9), t(300), { startedAt: t(280) });
    expect((await rows()).map((r) => [r.position, r.side, r.reps])).toEqual([
      [2, null, 9],
    ]);
  });

  it("each side's own reps are kept when they differ: sx its count, dx the other (Q-419's next round)", async () => {
    await saveSet(db, a, entryId, 10, set(9), t(900), {
      startedAt: t(800),
      sides: { leftEnd: t(840), rightStart: t(850), left: 11 },
    });
    const two = (await rows()).filter((r) => r.position >= 10);
    expect(two.map((r) => [r.side, r.reps])).toEqual([
      ["left", 11],
      ["right", 9],
    ]);
    // read as one set: what both sides reached
    const read = (await readEntry(db, a, sessionId))!.children[0]!.sets.at(-1)!;
    expect(read.reps).toBe(9);
    expect(read.sides?.map((x) => x.reps)).toEqual([11, 9]);
    // its RIR said after the pair: each side keeps its own reps
    await changeSet(db, a, entryId, 10, set(9, 1));
    expect(
      (await rows()).filter((r) => r.position >= 10).map((r) => [r.reps, r.rir]),
    ).toEqual([
      [11, 1],
      [9, 1],
    ]);
    // a count that is no whole number of 1–999 is not written
    await saveSet(db, a, entryId, 12, set(8), t(1100), {
      startedAt: t(1000),
      sides: { leftEnd: t(1040), rightStart: t(1050), left: 0, right: 2.5 },
    });
    expect((await rows()).filter((r) => r.position >= 12).map((r) => r.reps)).toEqual([
      8, 8,
    ]);
  });

  it("one side of a done pair is changed by itself, the other and the times untouched (TR-13)", async () => {
    const before = (await rows()).filter((r) => r.position === 10 || r.position === 11);
    expect(await changeSide(db, a, entryId, 10, "right", 10)).toBe(true);
    expect(await changeSide(db, a, entryId, 10, "left", 12)).toBe(true);
    const after = (await rows()).filter((r) => r.position === 10 || r.position === 11);
    expect(after.map((r) => r.reps)).toEqual([12, 10]);
    expect(after.map((r) => r.endedAt)).toEqual(before.map((r) => r.endedAt));
    // no pair there, a count out of 1–999, another owner's: refused
    expect(await changeSide(db, a, entryId, 11, "left", 9)).toBe(false);
    expect(await changeSide(db, a, entryId, 10, "left", 0)).toBe(false);
    const other = ownerFromVerifiedSession(
      await createTestUser(db as never, "b@example.test"),
    );
    expect(await changeSide(db, other, entryId, 10, "left", 9)).toBe(false);
  });
});
