/**
 * Slice 5e of change 2026-12-19-read-door (PAT-114, MOD-56, PRD-31; Q-614 (a); floors.md 5): the
 * reads a page repeats of its own rows, read once.
 * - The settings ride in `readClock`'s one row: his body (sex, birth year, height) for
 *   `readMicroTargets` and E5's `readEnergyRows` (through `ensureWeekTargets`, `readTargetsFor`,
 *   `readPricedDay`), his city (`placeOf`, was `readPlace`) and his dock (`dockOf`, was
 *   `readDock`); `readFoodChoices` takes the clock row the page read.
 * - His kinds: Oggi reads them once; its week (`readWaterWeek`'s `kinds`, into `readDaysAnd`) and
 *   the add (`addContext`) take them.
 * - The day's closure: on Oggi, from the priced day's closures (`closureIn`), its 15 days ending
 *   on the day; its own read (`readClosure`) only when there is no priced day.
 * - The Elenco's doubles are counted from the rows its list reads: his exercises and his foods
 *   read once a page (`readLibrary`'s `given`).
 *
 * The old bodies are pasted whole below as they were before the slice (cf09ecf1):
 * `readMicroTargets`, `readPlace`, `readDock`, `addContext`, the shelf's doubles. Where the slice
 * only made a read optional (`readEnergyRows`, `ensureWeekTargets`, `readTargetsFor`,
 * `readPricedDay`, `readFoodChoices`, `readLibrary`), the old body is the same function called
 * without the new argument — the plain path, line for line the old code (floors.md 5: the cut and
 * the plain path compared). On random voci of two people (`seedEntries`, `seedTraining`, his
 * closures, kinds, twin foods and exercises added), 60 random argument sets (his settings changed
 * before each: sex, birth year, height, city, dock) give equal answers **unsorted** (each list in
 * the order its read gives), never more statements than the old (fewer where the old read the
 * settings, kinds, foods or exercises again), his rows only (counted from the tables). Callers
 * that take by order, compared whole: `kindRegistry(rows).all` (the add's kinds in their order),
 * `exerciseTwins`' `.find` and `twinPairs`' first-seen pairs (the lists whole, not their length
 * alone). A difference is reported, never tolerated. This copy lives for this step only.
 */
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const state = vi.hoisted(() => ({
  db: null as unknown,
  owner: null as unknown,
  memo: new Map<unknown, unknown>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  cache: (fn: (...a: unknown[]) => unknown) => () => {
    if (!state.memo.has(fn)) state.memo.set(fn, fn());
    return state.memo.get(fn);
  },
}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}));

import { eq } from "drizzle-orm";
import { cleanPins, cleanStep, type Dock } from "@lifeos/core/account/dock";
import type { Place } from "@lifeos/core/account/place";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import {
  closureIn,
  readClock,
  readClosure,
  readMicroTargets,
  readUserKinds,
} from "@lifeos/core/day";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import {
  ensureWeekTargets,
  mondayOf,
  readEnergyRows,
  readTargetsFor,
} from "@lifeos/core/energy";
import { offered } from "@lifeos/core/entries";
import { microTargets, type MicroTarget } from "@lifeos/core/engines/targets";
import { addDays, logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { FIRST, SPAN, seedEntries, seedTraining } from "@lifeos/core/read/seed";
import { readExercises } from "@lifeos/core/training";
import { seeded } from "@lifeos/core/verbs/property";
import { ownerClock } from "@/app/_server/clock";
import { addContext } from "@/app/(app)/aggiungi/kinds";
import { readLibrary } from "@/app/(app)/oggi/elenco/library-data";
import { LIBRARY_USE_DAYS } from "@/features/library/library";
import { exerciseTwins, twinPairs } from "@/features/library/twins";
import { readPricedDay } from "@/features/day/priced";

// ── the old bodies, whole, as before slice 5e (cf09ecf1) ────────────────────────────────────
async function oldReadMicroTargets(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<MicroTarget[] | null> {
  const [s_] = await db
    .select({ sex: s.settings.sex, birthYear: s.settings.birthYear })
    .from(s.settings)
    .where(ownedBy(s.settings, owner));
  if (!s_?.sex || !s_.birthYear) return null;
  const age = Number(day.slice(0, 4)) - s_.birthYear;
  return age >= 18 ? microTargets({ sex: s_.sex, age }) : null;
}
const isPlace = (p: unknown): p is Place =>
  !!p &&
  typeof (p as Place).name === "string" &&
  typeof (p as Place).latitude === "number" &&
  typeof (p as Place).longitude === "number";
async function oldReadPlace(db: Db, owner: Owner): Promise<Place | null> {
  const [row] = await db
    .select({ prefs: s.settings.prefs })
    .from(s.settings)
    .where(ownedBy(s.settings, owner));
  const p = (row?.prefs ?? {})["place"];
  return isPlace(p) ? p : null;
}
const prefsOf = (row: { prefs: unknown } | undefined) =>
  (row?.prefs ?? {}) as Record<string, unknown>;
async function oldReadDock(db: Db, owner: Owner): Promise<Dock> {
  const [row] = await db
    .select({ prefs: s.settings.prefs })
    .from(s.settings)
    .where(eq(s.settings.userId, owner.id));
  const p = prefsOf(row);
  return {
    pins: cleanPins(p["dock"]),
    off: cleanPins(p["dockOff"]),
    step: cleanStep(p["dockStep"]),
  };
}
const ISO = /^\d{4}-\d{2}-\d{2}$/;
async function oldAddContext(db: Db, owner: Owner, dayParam: string | undefined) {
  const [{ clock, roleBounds, timing, use, rack }, rows] = await Promise.all([
    ownerClock(),
    readUserKinds(db, owner),
  ]);
  const archived = new Set(rows.filter((r) => r.archivedAt).map((r) => r.key));
  const all = kindRegistry(rows).all;
  const kinds = all.filter((k) => offered(k) && !archived.has(k.key));
  const away = new Set(all.filter((k) => k.away).map((k) => k.key));
  const today = logicalDay(new Date(), clock);
  const day = typeof dayParam === "string" && ISO.test(dayParam) ? dayParam : today;
  return { kinds, away, clock, roleBounds, timing, use, rack, today, day };
}
/** The shelf's doubles as `AreaShelves` counted them (cf09ecf1): their own reads. */
async function oldTwins(db: Db, owner: Owner, today: IsoDate, notTwins: Set<string>) {
  return {
    exercises: exerciseTwins(await readExercises(db, owner), notTwins),
    foods: twinPairs(await readFoodChoices(db, owner, today), notTwins),
  };
}
// ── end of the old bodies ───────────────────────────────────────────────────────────────────

const UUIDS = [
  "4b0f7c2e-1d3a-4e5f-8a9b-0c1d2e3f4a5b",
  "5c1a8d3f-2e4b-4f6a-9b0c-1d2e3f4a5b6c",
  "6d2b9e4a-3f5c-4a7b-8c1d-2e3f4a5b6c7d",
];

describe("slice 5e: a page's own rows read once, the answers as before (PAT-114, PRD-31)", () => {
  let db: Db;
  let statements = 0;
  let raw: (text: string, params: unknown[]) => Promise<{ rows: unknown[] }>;
  let close: () => Promise<void>;
  const people: Owner[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    state.db = db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    raw = (text, params) => query(text, params) as never;
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n] of [
      ["a@example.invalid", 61],
      ["b@example.invalid", 62],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await db.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
      await seedEntries(db, owner, seeded(n), 240);
      await seedTraining(db, owner, seeded(n + 1), 70);
      const r = seeded(n + 2);
      // his closures: complete, partial, an old payload with no state or another, none
      for (let i = 0; i < 30; i++)
        await db
          .insert(s.decisions)
          .values({
            userId: owner.id,
            kind: "day_closed",
            day: addDays(FIRST, r.int(-5, SPAN + 5)),
            key: "",
            payload: r.pick([
              { state: "partial" },
              { state: "complete" },
              {},
              { state: 1 },
            ]),
          } as never)
          .onConflictDoNothing();
      // his own kinds, some put away or archived (each person's keys his own)
      for (let i = 0; i < 4; i++)
        await db.insert(s.kinds).values({
          userId: owner.id,
          key: `${email[0]}_kind_${i}`,
          name: `Tipo ${email[0]} ${i}`,
          domain: r.pick(["body", "food", "mind", "money"]),
          shape: r.pick(["instant", "interval"] as const),
          definition: { fields: [], ...(i === 1 ? { away: true } : {}) },
          archivedAt: i === 3 ? new Date() : null,
        });
      // twin foods and exercises, so the doubles are counted on something
      for (const name of [
        "Burro d'arachidi",
        "Burro di arachidi",
        "Arachidi, burro di",
        "Yogurt greco (Fage)",
        "Yogurt greco",
      ])
        await db
          .insert(s.catalogItems)
          .values({ userId: owner.id, catalog: "food", name });
      for (const name of ["Run", "Panca piana", "Piana panca"])
        await db
          .insert(s.catalogItems)
          .values({ userId: owner.id, catalog: "exercise", name });
      people.push(owner);
    }
  }, 300_000);
  afterAll(() => close());

  /** His settings changed at random: sex, birth year, height, city, dock (60 sets). */
  const shuffle = async (o: Owner, r: ReturnType<typeof seeded>) => {
    const prefs: Record<string, unknown> = {};
    if (r.next() < 0.6)
      prefs["place"] = r.pick([
        { name: "Roma", latitude: 41.9, longitude: 12.5 },
        { name: "Milano", latitude: "45" },
        "Torino",
      ]);
    if (r.next() < 0.7)
      prefs["dock"] = [r.pick(UUIDS), r.pick(["steps", "water", "x", 3]), r.pick(UUIDS)];
    if (r.next() < 0.4) prefs["dockOff"] = [r.pick(UUIDS)];
    if (r.next() < 0.4) prefs["dockStep"] = { steps: r.pick([300, 7, 1000]), water: 500 };
    if (r.next() < 0.3) prefs["notTwins"] = [];
    await db
      .update(s.settings)
      .set({
        sex: r.pick(["male", "female", null] as const),
        birthYear: r.pick([null, 1960, 1990, 2001, 2012]),
        heightCm: r.pick([null, "178.0", "160.5"]),
        prefs: r.next() < 0.15 ? {} : prefs,
      })
      .where(eq(s.settings.userId, o.id));
  };
  /** Statements one call sends, and its answer. */
  const counted = async <T>(f: () => Promise<T>): Promise<[T, number]> => {
    const before = statements;
    const a = await f();
    return [a, statements - before];
  };

  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(40));

  it("the settings ride in readClock's row: micros, body, city, dock equal, no read of their own", async () => {
    const r = seeded(63);
    const seen = { micros: 0, profile: 0, place: 0, pins: 0 };
    for (let i = 0; i < 60; i++) {
      for (const o of people) {
        await shuffle(o, r);
        const known = await readClock(db, o);
        const day = addDays(FIRST, r.int(0, SPAN));
        const [was, wasN] = await counted(() => oldReadMicroTargets(db, o, day));
        const [now, nowN] = await counted(() => readMicroTargets(db, o, day, known.body));
        expect(now).toEqual(was);
        expect([wasN, nowN]).toEqual([1, 0]);
        expect(known.place).toEqual(await oldReadPlace(db, o));
        expect(known.dock).toEqual(await oldReadDock(db, o));
        // E5's rows: the profile from the clock's row, one statement less
        const from = addDays(day, -r.int(0, 56));
        const [rowsWas, rWas] = await counted(() => readEnergyRows(db, o, from, day));
        const [rowsNow, rNow] = await counted(() =>
          readEnergyRows(db, o, from, day, known.body),
        );
        expect(rowsNow).toEqual(rowsWas);
        expect(rNow).toBe(rWas - 1);
        // the priced day (Oggi): equal, one statement less when it reads
        const kg = r.pick([null, 72.5, 80]);
        const today = addDays(day, r.int(-2, 5));
        const [pWas, pwN] = await counted(() => readPricedDay(db, o, day, today, kg));
        const [pNow, pnN] = await counted(() =>
          readPricedDay(db, o, day, today, kg, known.body),
        );
        expect(pNow).toEqual(pWas);
        expect(pnN).toBe(pWas === null && (day > today || kg === null) ? pwN : pwN - 1);
        if (now) seen.micros += 1;
        if (rowsNow.profile) seen.profile += 1;
        if (known.place) seen.place += 1;
        if (known.dock.pins.length) seen.pins += 1;
        answered += 1;
      }
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(10);
  }, 300_000);

  it("a week made with the clock's body: the stored week and the targets equal, one statement less", async () => {
    const r = seeded(64);
    let made = 0;
    for (let i = 0; i < 60; i++) {
      for (const o of people) {
        await shuffle(o, r);
        const known = await readClock(db, o);
        const day = addDays(FIRST, r.int(0, SPAN + 10));
        const today = addDays(day, r.int(-3, 4));
        const monday = mondayOf(day);
        const drop = () =>
          raw(
            `delete from decisions where user_id = $1 and kind = 'week_targets' and day = $2
               and payload->>'source' = 'auto'`,
            [o.id, monday],
          );
        const stored = async () =>
          (
            await raw(
              `select payload from decisions where user_id = $1 and kind = 'week_targets' and day = $2`,
              [o.id, monday],
            )
          ).rows;
        await drop();
        const [wWas, wwN] = await counted(() =>
          ensureWeekTargets(db, o, day, known.clock),
        );
        const keptWas = await stored();
        await drop();
        const [wNow, wnN] = await counted(() =>
          ensureWeekTargets(db, o, day, known.clock, undefined, known.body),
        );
        expect(wNow).toEqual(wWas);
        expect(await stored()).toEqual(keptWas);
        // made (no week stored before): the settings read no more; found: the same
        const found = wwN <= 1;
        expect(wnN).toBe(found ? wwN : wwN - 1);
        if (!found) made += 1;
        await drop();
        const [tWas, twN] = await counted(() =>
          readTargetsFor(db, o, day, today, known.clock),
        );
        await drop();
        const [tNow, tnN] = await counted(() =>
          readTargetsFor(db, o, day, today, known.clock, known.body),
        );
        expect(tNow).toEqual(tWas);
        // a week made on the way (the day not ahead of today): the settings read no more
        expect(tnN).toBe(day <= today && !found ? twN - 1 : twN);
        answered += 1;
      }
    }
    expect(made).toBeGreaterThan(40);
  }, 300_000);

  it("Oggi's closure from the priced day's closures equals readClosure, his rows only", async () => {
    const r = seeded(65);
    const seen = { partial: 0, complete: 0, none: 0 };
    for (let i = 0; i < 60; i++) {
      for (const o of people) {
        const day = addDays(FIRST, r.int(-3, SPAN + 6));
        const rows = await readEnergyRows(db, o, addDays(day, -15), day);
        const now = closureIn(rows, day);
        expect(now).toEqual(await readClosure(db, o, day));
        // his rows only: the closure of that day in his table
        const { rows: his } = await raw(
          `select payload from decisions where user_id = $1 and kind = 'day_closed' and day = $2`,
          [o.id, day],
        );
        expect(now === null).toBe(his.length === 0);
        seen[now ?? "none"] += 1;
        answered += 1;
      }
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(5);
  });

  it("his kinds read once, for Oggi's week and the add: equal, in order, his only", async () => {
    const r = seeded(66);
    let only = 0;
    for (let i = 0; i < 60; i++) {
      for (const o of people) {
        state.owner = o;
        state.memo.clear();
        const known = await readClock(db, o);
        const day = addDays(FIRST, r.int(0, SPAN));
        // the page reads his kinds once (`day-page.tsx`), the week and the add take them
        const [userRows, kN] = await counted(() => readUserKinds(db, o));
        expect(kN).toBe(1);
        // the device's `only` too: the types read from his kinds first
        const narrow =
          r.next() < 0.3 ? { only: () => ["water", "session", "sleep"] } : {};
        if (narrow.only) only += 1;
        const [wWas, wwN] = await counted(() =>
          readWaterWeek(db, o, day, { known, ...narrow }),
        );
        const [wNow, wnN] = await counted(() =>
          readWaterWeek(db, o, day, {
            known,
            ...narrow,
            kinds: Promise.resolve(userRows),
          }),
        );
        expect(wNow).toEqual(wWas);
        expect(wnN).toBe(wwN - 1);
        // his rows only: his own keys, every one of them
        const { rows } = await raw(`select key from kinds where user_id = $1`, [o.id]);
        expect(userRows.map((k) => k.key).sort()).toEqual(
          (rows as { key: string }[]).map((k) => k.key).sort(),
        );
        const param = r.pick([day, undefined, "junk"]);
        await ownerClock();
        const [was, wasN] = await counted(() => oldAddContext(db, o, param));
        const [now, nowN] = await counted(() => addContext(db, o, param, userRows));
        expect(now).toEqual(was);
        // `kindRegistry(rows).all`'s order: the add's kinds as before
        expect(now.kinds.map((k) => k.key)).toEqual(was.kinds.map((k) => k.key));
        expect([wasN, nowN]).toEqual([1, 0]);
        answered += 1;
      }
    }
    expect(only).toBeGreaterThan(20);
  });

  it("the Elenco's doubles and lists from one read of his foods and exercises", async () => {
    const r = seeded(67);
    const seen = { foodTwins: 0, exerciseTwins: 0 };
    for (let i = 0; i < 60; i++) {
      for (const o of people) {
        await shuffle(o, r);
        state.owner = o;
        state.memo.clear();
        const known = await readClock(db, o);
        const today = addDays(FIRST, r.int(0, SPAN + 10));
        const was = await oldTwins(db, o, today, known.notTwins);
        const [exercises, eN] = await counted(() => readExercises(db, o, today));
        const [foods, fN] = await counted(() =>
          readFoodChoices(db, o, today, LIBRARY_USE_DAYS, known),
        );
        // the lists whole, in order (`.find`, first seen): not only their length
        expect(exerciseTwins(exercises, known.notTwins)).toEqual(was.exercises);
        expect(twinPairs(foods, known.notTwins)).toEqual(was.foods);
        // the foods' clock from the page's row: one statement less than their own read
        const [, fWasN] = await counted(() =>
          readFoodChoices(db, o, today, LIBRARY_USE_DAYS),
        );
        expect(fN).toBe(fWasN - 1);
        // his rows only
        const { rows: items } = await raw(
          `select id from catalog_items where user_id = $1`,
          [o.id],
        );
        const mine = new Set((items as { id: string }[]).map((x) => x.id));
        expect(exercises.every((e) => mine.has(e.id))).toBe(true);
        expect(foods.every((f) => mine.has(f.foodId ?? f.productId ?? ""))).toBe(true);
        // the list handed the rows it would read: equal, fewer statements
        const view = r.pick(["foods", "exercises", "meals"] as const);
        const score = r.next() < 0.5;
        const args = [
          db,
          o,
          today,
          known.clock,
          known.weights,
          score,
          view === "meals",
          view === "exercises",
          view,
          undefined,
          known.use,
          known.rack,
        ] as const;
        // each run makes its week when missing (the judge's targets): dropped before each
        const monday = mondayOf(today);
        const drop = () =>
          raw(
            `delete from decisions where user_id = $1 and kind = 'week_targets' and day = $2
               and payload->>'source' = 'auto'`,
            [o.id, monday],
          );
        await drop();
        const { rows: weeks } = await raw(
          `select 1 from decisions where user_id = $1 and kind = 'week_targets' and day = $2`,
          [o.id, monday],
        );
        const [libWas, lwN] = await counted(() => readLibrary(...args));
        await drop();
        const given = view === "exercises" ? { exercises } : { foods };
        const [libNow, lnN] = await counted(() =>
          readLibrary(...args, { known, ...given }),
        );
        expect(libNow).toEqual(libWas);
        // exactly what the page already read: the list's rows (and the foods' clock), and when
        // the list is judged, the micros' settings and, for a week made, E5's
        const judged = score || view === "meals";
        expect(lnN).toBe(
          lwN -
            (view === "exercises" ? eN : fN + 1) -
            (judged ? 1 + (weeks.length ? 0 : 1) : 0),
        );
        if (was.foods.length) seen.foodTwins += 1;
        if (was.exercises.length) seen.exerciseTwins += 1;
        answered += 1;
      }
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(40);
  }, 600_000);
});
