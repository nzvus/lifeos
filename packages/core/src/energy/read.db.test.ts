/**
 * What E4 reads of a range of days, by hand: two days of one person with every part once, beside
 * the rows that must stay out (planned, trashed, another person's, the days around); and a
 * session's sets and exercises in the session's own order (Q-609 (a)).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { counting, createTestDb, createTestUser } from "../db/test-db";
import { sessionCost } from "../engines/expenditure";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { weekCostsReader } from "./costs";
import { priceSession } from "./day";
import { readEnergyRows, readSessions, type EnergyRows } from "./read";

const [BEFORE, FROM, TO, NIGHT, AFTER] = [
  "2026-11-09", // a Monday
  "2026-11-10",
  "2026-11-11",
  "2026-11-12", // the night after `to` is filed here
  "2026-11-13",
] as const;
const at = (day: string, time: string) => new Date(`${day}T${time}:00Z`);

let db: Db;
let sent: ReturnType<typeof counting>;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;

type Values = Record<string, number | string | boolean>;
type Put = Partial<typeof s.entries.$inferInsert> & {
  values?: Values;
  /** Grams, then what 100 g hold. */
  lines?: [number, Record<string, number>][];
  sets?: Partial<typeof s.trainingSets.$inferInsert>[];
};
/** A done voce of `a` on `FROM` unless said otherwise, with what hangs from it. */
async function put(
  kind: string,
  { values = {}, lines = [], sets = [], ...more }: Put = {},
) {
  const userId = more.userId ?? a.id;
  const [e] = await db
    .insert(s.entries)
    .values({ kind, day: FROM, status: "done", ...more, userId })
    .returning({ id: s.entries.id });
  const entryId = e!.id;
  for (const [field, v] of Object.entries(values))
    await db.insert(s.entryValues).values({
      ...{ userId, entryId, field },
      ...(typeof v === "number"
        ? { num: String(v) }
        : typeof v === "string"
          ? { text: v }
          : { bool: v }),
    });
  for (const [position, [grams, per100]] of lines.entries()) {
    const [l] = await db
      .insert(s.entryLines)
      .values({
        ...{ userId, entryId, position, name: "riga" },
        ...{ quantity: String(grams), unit: "g" },
      })
      .returning({ id: s.entryLines.id });
    for (const [field, v] of Object.entries(per100))
      await db
        .insert(s.entryLineValues)
        .values({ userId, lineId: l!.id, field, num: String(v) });
  }
  for (const [position, x] of sets.entries())
    await db
      .insert(s.trainingSets)
      .values({ userId, entryId, position, done: true, ...x });
  return entryId;
}
/** The same voce where it must not be read: planned, in the trash, `b`'s, the days around. */
async function decoys(kind: string, what: Put, after: string = NIGHT) {
  for (const out of [
    { status: "planned" as const },
    { deletedAt: new Date() },
    { userId: b.id },
    { day: BEFORE },
    { day: after },
  ])
    await put(kind, { ...what, ...out });
}
const exercise = async (name: string, words: Record<string, string>) => {
  const [item] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog: "exercise", name })
    .returning({ id: s.catalogItems.id });
  for (const [field, text] of Object.entries(words))
    await db
      .insert(s.catalogValues)
      .values({ userId: a.id, itemId: item!.id, field, text });
  return item!.id;
};

beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  db = t.db as never as Db;
  close = t.close;
  sent = counting(t.client);
  // b first: a read that forgets whose the row is meets theirs before
  b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
}, 120_000);
afterAll(() => close());

describe("two days' energy rows, each part by hand (PAT-114, DT-30)", () => {
  let rows: EnergyRows;
  const id: Record<string, string> = {};

  beforeAll(async () => {
    // each part's later voce is written first: the answer is by day, then hour (Q-608 (a))
    await put("intake", { day: TO, confidence: "0.6", lines: [[200, { kcal: 2 }]] });
    await put("meal", {
      startAt: at(FROM, "12:30"),
      values: { servings: 1.5 },
      lines: [
        [200, { kcal: 350, protein: 7, carbs: 78 }],
        [50, { kcal: 400, protein: 80 }],
      ],
    });
    await put("meal", { startAt: at(FROM, "08:00") });
    await decoys("meal", { lines: [[100, { kcal: 999 }]] });

    await put("weigh_in", {
      startAt: at(FROM, "20:00"),
      values: { weightKg: 76.4, afterTraining: true },
    });
    await put("weigh_in", {
      startAt: at(FROM, "07:00"),
      values: { weightKg: 75.9, fasted: true, afterToilet: false },
    });
    await put("weigh_in", { values: { fasted: true } }); // no weight: none
    await decoys("weigh_in", { values: { weightKg: 99 } });

    await put("steps", { day: TO, values: { level: "high", onFeetH: 6.5 } });
    await put("steps", { startAt: at(FROM, "18:00"), values: { steps: 8000 } });
    await put("steps", { startAt: at(FROM, "09:00"), values: { steps: 2500 } });
    await decoys("steps", { values: { steps: 999 } });

    id["bus"] = await put("trip", { day: TO, startAt: at(TO, "17:00") });
    id["mixed"] = await put("trip", {
      ...{ startAt: at(FROM, "08:10"), endAt: at(FROM, "08:40") },
      values: { mode: "mixed", walkingM: 850 },
    });
    await decoys("trip", { startAt: at(FROM, "10:00") });

    const night = { startAt: at(TO, "22:30"), endAt: at(NIGHT, "06:00") };
    await put("sleep", { day: NIGHT, ...night });
    await put("nap", { startAt: at(FROM, "14:00") });
    await put("sleep", { startAt: at(BEFORE, "23:00"), endAt: at(FROM, "06:30") });
    await decoys("sleep", night, AFTER);
    await put("sleep", { day: NIGHT, status: "planned", ...night });

    for (const [owner, day, state] of [
      [a, FROM, "complete"],
      [a, TO, "partial"],
      [a, BEFORE, "complete"],
      [a, NIGHT, "partial"],
      [b, TO, "complete"],
    ] as const)
      await db
        .insert(s.decisions)
        .values({ userId: owner.id, kind: "day_closed", day, payload: { state } });
    await db.insert(s.settings).values([
      { userId: b.id, sex: "female", birthYear: 1990, heightCm: "165" },
      { userId: a.id, sex: "male", birthYear: 2003, heightCm: "183.5" },
    ]);

    const squat = await exercise("Squat", { pattern: "squat", kind: "strength" });
    const run = await exercise("Corsa", { kind: "cardio" });
    const treadmill = await exercise("Tapis roulant", { pattern: "treadmill" });
    id["long"] = await put("session", {
      ...{ day: TO, startAt: at(TO, "10:00"), endAt: at(TO, "10:40") },
    });
    id["typed"] = await put("session", {
      ...{ startAt: at(FROM, "17:00"), endAt: at(FROM, "18:00") },
      values: { durationMin: 50 },
    });
    await decoys("session", { values: { durationMin: 999 } });
    const inside = (session: string, itemId: string | null, more: Put) =>
      put("session_exercise", { parentId: id[session]!, itemId, ...more });
    // with no place: after the placed one, though added before it; its own day and state aside
    await inside("typed", null, { day: NIGHT, status: "planned" });
    await inside("typed", squat, {
      values: { position: 0 },
      sets: [
        { warmup: true, reps: 12, loadKg: "40", durationS: 30 },
        {
          ...{ reps: 8, loadKg: "82.5", rir: 2 },
          ...{ startedAt: at(FROM, "17:10"), endedAt: at(FROM, "17:11") },
        },
        { reps: 0, loadKg: "90" },
        { reps: 15 },
      ],
    });
    await inside("typed", squat, { deletedAt: new Date(), sets: [{ reps: 5 }] });
    await inside("long", run, {
      values: { position: 0 },
      sets: [
        { warmup: true, durationS: 300, distanceM: "700", inclinePct: "9" },
        { durationS: 600, distanceM: "2000" },
        { durationS: 900, distanceM: "3000.5", inclinePct: "1.5" },
      ],
    });
    await inside("long", treadmill, { values: { position: 1 } });

    sent.n = 0;
    rows = await readEnergyRows(db, a, FROM, TO);
  });

  it("in four statements: the meals, every other voce, the closures, the body (Q-602 (a))", () => {
    expect(sent.n).toBe(4);
  });

  it("a meal is its lines × grams × servings; an «assunzione» counts, an estimate says so", () => {
    const none = { protein: null, carbs: null, fat: null };
    expect(rows.meals).toEqual([
      { day: FROM, at: at(FROM, "08:00"), kcal: 0, estimated: false, ...none },
      {
        ...{ day: FROM, at: at(FROM, "12:30"), kcal: 1350, estimated: false },
        ...{ protein: 81, carbs: 234, fat: null },
      },
      { day: TO, at: null, kcal: 4, estimated: true, ...none },
    ]);
  });

  it("a weigh-in with what was said about it, null where nothing was; none with no weight", () => {
    expect(rows.weighIns).toEqual([
      {
        ...{ day: FROM, at: at(FROM, "07:00"), kg: 75.9 },
        ...{ fasted: true, afterToilet: false, afterTraining: null },
      },
      {
        ...{ day: FROM, at: at(FROM, "20:00"), kg: 76.4 },
        ...{ fasted: null, afterToilet: null, afterTraining: true },
      },
    ]);
  });

  it("each reading of the steps (BD-40), its level and the hours on feet", () => {
    const count = { day: FROM, level: null, onFeetH: null };
    expect(rows.steps).toEqual([
      { ...count, steps: 2500, at: at(FROM, "09:00") },
      { ...count, steps: 8000, at: at(FROM, "18:00") },
      { day: TO, steps: null, level: "high", onFeetH: 6.5, at: null },
    ]);
  });

  it("a trip's span, its mode and its metres on foot (BD-43)", () => {
    expect(rows.trips).toEqual([
      {
        ...{ id: id["mixed"], day: FROM, mode: "mixed", walkingM: 850 },
        ...{ start: at(FROM, "08:10"), end: at(FROM, "08:40") },
      },
      {
        ...{ id: id["bus"], day: TO, mode: null, walkingM: null },
        ...{ start: at(TO, "17:00"), end: null },
      },
    ]);
  });

  it("the nights and naps, the night after the last day too (Q-190)", () => {
    expect(rows.sleeps).toEqual([
      { day: FROM, start: at(BEFORE, "23:00"), end: at(FROM, "06:30") },
      { day: FROM, start: at(FROM, "14:00"), end: null },
      { day: NIGHT, start: at(TO, "22:30"), end: at(NIGHT, "06:00") },
    ]);
  });

  it("the range's closed days, whole and partial, and the person's own body", () => {
    expect([rows.closed, rows.partial]).toEqual([[FROM], [TO]]);
    expect(rows.profile).toEqual({ sex: "male", birthYear: 2003, heightCm: 183.5 });
  });

  it("a session's minutes typed, else its span; its working sets, its cardio; no warm-up", async () => {
    const still = { cardio: false, cardioMin: null, cardioM: null, inclinePct: null };
    expect(rows.sessions).toEqual([
      {
        ...{ id: id["typed"], day: FROM, minutes: 50 },
        ...{ start: at(FROM, "17:00"), end: at(FROM, "18:00") },
        exercises: [
          {
            ...{ pattern: "squat", ...still },
            sets: [
              {
                ...{ reps: 8, kg: 82.5, rir: 2 },
                start: at(FROM, "17:10").getTime(),
                end: at(FROM, "17:11").getTime(),
              },
              { reps: 15, kg: 0, rir: null, start: null, end: null },
            ],
          },
          { pattern: null, ...still, sets: [] },
        ],
      },
      {
        ...{ id: id["long"], day: TO, minutes: 40 },
        ...{ start: at(TO, "10:00"), end: at(TO, "10:40") },
        exercises: [
          {
            ...{ pattern: null, cardio: true, sets: [] },
            ...{ cardioMin: 25, cardioM: 5000.5, inclinePct: 1.5 },
          },
          { ...still, pattern: "treadmill", cardio: true, sets: [] },
        ],
      },
    ]);
    // read alone, in one statement, they are the same
    sent.n = 0;
    expect(await readSessions(db, a, FROM, TO)).toEqual(rows.sessions);
    expect(sent.n).toBe(1);
  });
});

it("a week's planned sessions are counted from today on, never a done or a binned one (BD-16)", async () => {
  const monday = "2027-01-04";
  const today = "2027-01-06";
  const of = { day: today, startAt: at(today, "17:00"), endAt: at(today, "18:00") };
  const week = [{ day: monday, payload: { trendKg: 80, bmr: 1800 } }];
  const costs = async () => (await weekCostsReader(db, a, today)(week))[0]!.costs;
  const trained = await put("session", of);
  await put("session_exercise", { day: today, parentId: trained, sets: [{ reps: 10 }] });
  const done = await costs();
  expect(done.map((c) => c > 0)).toEqual([
    false,
    false,
    true,
    false,
    false,
    false,
    false,
  ]);
  await put("session", { ...of, status: "planned", deletedAt: new Date() });
  await put("session", { ...of, status: "skipped" });
  await put("session", { ...of, status: "planned", userId: b.id });
  await put("session", { ...of, status: "planned", day: monday });
  expect(await costs()).toEqual(done);
  await put("session", { ...of, status: "planned" });
  await put("session", { ...of, status: "planned", day: "2027-01-10" });
  sent.n = 0;
  const both = await costs();
  expect(sent.n).toBe(2);
  expect(both.map((c, i) => c > done[i]!)).toEqual([
    ...[false, false, true, false, false, false, true],
  ]);
});

it("Q-609 (a): sets stored out of place get the rests of their place order", async () => {
  const day = "2027-02-01";
  const t0 = at(day, "10:00").getTime();
  const after = (sec: number) => new Date(t0 + sec * 1000);
  const itemId = await exercise("Panca", { pattern: "horizontal_push" });
  const parentId = await put("session", { day });
  const set = (position: number, from: number) => ({
    ...{ position, reps: 10, loadKg: "60" },
    ...{ startedAt: after(from), endedAt: after(from + 60) },
  });
  // A is added first but placed second; B's sets are stored 2, 0, 1
  const inside = (position: number, added: number, sets: Put["sets"]) =>
    put("session_exercise", {
      ...{ day, parentId, itemId, createdAt: after(added) },
      ...{ values: { position }, sets: sets! },
    });
  await inside(1, -60, [set(0, 540)]);
  await inside(0, -30, [set(2, 360), set(0, 0), set(1, 180)]);

  const [now] = await readSessions(db, a, day, day);
  // the heap's order as the user's data had it, made by hand: with no ORDER BY the database
  // promises none, and this test was red by luck (W-250)
  const [inB, inA] = now!.exercises;
  const [b0, b1, b2] = inB!.sets;
  const heap = { ...now!, exercises: [inA!, { ...inB!, sets: [b2!, b0!, b1!] }] };
  // in place: B 0–60, 180–240, 360–420 s, then A 540–600 s
  expect(
    now!.exercises.flatMap((e) => e.sets.map((x) => (x.start! - t0) / 1000)),
  ).toEqual([0, 180, 360, 540]);
  const rests = (x: EnergyRows["sessions"][number]) =>
    sessionCost({
      sets: x.exercises.flatMap((e) =>
        e.sets.map(({ reps, kg, start, end }) => ({
          ...{ exercise: "horizontal_push", cls: "upperCompound" as const },
          ...{ reps, kg, start: start!, end: end! },
        })),
      ),
      ...{ bodyKg: 80, bmr: 1800, novelty: 0 },
    }).restMin;
  // three rests of 2 min in place; the heap's A, B2, B0, B1 has one (60 → 180 s)
  expect([rests(now!), rests(heap)]).toEqual([6, 2]);
  // and the cost moves with them
  const body = { kg: 80, bmr: 1800 };
  expect(priceSession(now!, body).prior.low).toBeGreaterThan(
    priceSession(heap, body).prior.low,
  );
});
