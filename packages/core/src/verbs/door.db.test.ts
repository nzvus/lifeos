import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import {
  DAY_VERBS,
  ENTRY_VERBS,
  SET_VERBS,
  SETTING_VERBS,
  VERBS,
  ENTRY_KIND_VERBS,
  CATALOG_VERBS,
  THING_VERBS,
  LIBRARY_VERBS,
  PLAN_VERBS,
  MEASURE_VERBS,
  DEVICE_VERBS,
  ACT_VERBS,
} from "./all";
import { readEntry } from "../entries/read";
import { saveSet, startSession } from "../training/write";
import { createEntryVerb } from "../entries/write";
import { setEntryChoiceVerb } from "../entries/values";
import { defineVerb, run, type Verb } from "./door";
import { revert } from "./writer";
import * as z from "zod";
import { ownerTables, seeded, strayId as uuid, type Seeded as R } from "./property";
import { expectTaken, takenIn } from "./test-deletes";

/** A random input per verb, both inside and at the edges of what it takes. */
const INPUTS: Record<string, (r: R) => unknown> = {
  addNotTwins: (r) => ({ a: uuid(r), b: uuid(r) }),
  saveDock: (r) =>
    r.pick([
      null,
      {
        pins: [uuid(r), "water", "steps", uuid(r)],
        off: [uuid(r)],
        step: { steps: 700, water: 500 },
      },
      { pins: "x", step: { steps: r.int(-5, 9000), water: r.pick([250, 500, 3]) } },
    ]),
  savePlace: (r) =>
    r.pick([
      null,
      { name: r.word(), latitude: r.next() * 90, longitude: r.next() * 180 },
    ]),
  savePref: (r) => ({
    key: r.pick(["a", "rack", "deep"]),
    value: r.pick([1, "x", null, [1, 2], { k: r.word() }]),
  }),
  saveRack: (r) =>
    r.pick(["", "  ", "1 2 5 10", "20", "nope", `${r.int(1, 30)} ${r.int(1, 30)}`]),
  saveSettings: (r) => ({
    sex: r.pick(["male", "female", null] as const),
    birthYear: r.pick([null, r.int(1940, 2010)]),
    heightCm: r.pick([null, "178.5", "160"]),
    timeZone: r.pick(["Europe/Rome", "UTC"]),
    boundaryMin: r.int(0, 1439),
  }),
  saveTiming: (r) => r.pick([null, { a: 1 }, {}]),
  saveUseRule: (r) => r.pick([null, { top: r.int(0, 9) }, {}]),
  saveWeights: (r) => ({
    model: r.pick(["food", "sleep"]),
    w: r.pick([
      null,
      { model: "food", version: 1, since: "2026-12-01", values: { kcal: r.next() } },
    ]),
  }),
};

const WEIGHTS = (model: string) => ({
  model,
  version: 1,
  since: "2026-11-01",
  values: { kcal: 0.5 },
});

/** A serie's inputs, on the exercise `ex` (and a stranger's id now and then). */
let ex = "";
const T0 = Date.parse("2026-12-15T17:00:00Z");
const aSet = (r: R) => ({
  reps: r.pick([null, r.int(1, 20)]),
  loadKg: r.pick([null, "60", "62.5"]),
  loadEntry: r.pick(["total", "per_dumbbell"] as const),
  rir: r.pick([null, r.int(0, 5)]),
  durationS: r.pick([null, r.int(10, 90)]),
  warmup: r.next() < 0.2,
});
const target = (r: R) => (r.next() < 0.1 ? uuid(r) : ex);
const SET_INPUTS: Record<string, (r: R) => unknown> = {
  saveSet: (r) => {
    const at = T0 + r.int(60, 600) * 1000;
    return {
      exerciseEntryId: target(r),
      position: r.int(-1, 6),
      set: aSet(r),
      // as a phone sends it: times as text (ADR-0070)
      at: new Date(at).toISOString(),
      opts: r.pick([
        {},
        { startedAt: new Date(T0).toISOString() },
        {
          startedAt: new Date(T0).toISOString(),
          sides: {
            leftEnd: new Date(at - 40_000).toISOString(),
            rightStart: new Date(at - 30_000).toISOString(),
            left: r.pick([null, r.int(1, 12)]),
            right: r.int(1, 12),
          },
        },
      ]),
    };
  },
  changeSet: (r) => ({ exerciseEntryId: target(r), position: r.int(0, 6), set: aSet(r) }),
  changeSide: (r) => ({
    exerciseEntryId: target(r),
    position: r.int(0, 6),
    side: r.pick(["left", "right"] as const),
    count: r.pick([0, r.int(1, 30), 1000, 2.5]),
  }),
  removeSet: (r) => ({ exerciseEntryId: target(r), position: r.int(0, 6) }),
};

/** A day's decision: a few days and Mondays, so runs meet rows earlier runs kept. */
const DAYS = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-14"];
const MONDAYS = ["2026-11-30", "2026-12-07", "2026-12-14"];
const aWeek = (r: R) =>
  r.pick([
    {
      source: "auto",
      expenditureKcal: r.int(1800, 3200),
      priors: { bmr: r.int(1500, 1900) },
    },
    { source: "auto", deficitKcal: null, ratePctWeek: r.next() },
  ]);
/** The ciclo a day's step is changed on (made with the first day's verb). */
let cycle = "";
const ofCycle = (r: R) => (r.next() < 0.1 ? uuid(r) : cycle);
const DAY_INPUTS: Record<string, (r: R) => unknown> = {
  setCycleSkip: (r) => ({
    day: r.pick(DAYS),
    cycleId: ofCycle(r),
    skipped: r.next() < 0.5,
  }),
  setCycleOverride: (r) => ({
    day: r.pick(DAYS),
    cycleId: ofCycle(r),
    ...r.pick([{}, { position: null }, { position: r.int(0, 3) }]),
  }),
  setCycleTime: (r) => ({
    day: r.pick(DAYS),
    cycleId: ofCycle(r),
    line: "step",
    atMin: r.pick([null, r.int(0, 2879)]),
  }),
  setClosure: (r) => ({
    day: r.next() < 0.05 ? "2026-12-1" : r.pick(DAYS),
    state: r.pick(["complete", "partial", null] as const),
  }),
  setRough: (r) => ({
    day: r.pick(DAYS),
    rough: r.pick([
      null,
      { low: r.int(3000, 4000), high: r.int(3900, 6000) },
      { low: 5000, high: 5000 },
    ]),
  }),
  sayDay: (r) => ({
    day: r.pick(DAYS),
    said: r.pick(["whole", null, { low: null, high: r.int(1, 9000) }] as const),
    ...(r.next() < 0.5 ? { asked: { id: uuid(r), lost: [] } } : {}),
  }),
  ensureWeekTargets: (r) => ({ monday: r.pick(MONDAYS), week: aWeek(r) }),
  recomputeWeekTargets: (r) => ({
    monday: r.pick(MONDAYS),
    week: r.pick([null, aWeek(r), aWeek(r)]),
  }),
  // a week made, a v1 check-in, one there is not
  fillValueRefs: (r) => ({
    rows: [
      {
        kind: "week_targets",
        day: r.pick(MONDAYS),
        refs: Array.from({ length: 7 }, () => 1 + r.next()),
      },
      { kind: "day_targets", day: r.pick(DAYS), refs: [1 + r.next()] },
    ],
  }),
};
/** A row an earlier day left: a day closed, a week made by E4, or a v1 check-in (never replaced). */
const keptDecision = (r: R, userId: string, verb?: string) =>
  r.pick([
    {
      userId,
      // the day's own verb meets a row of its own kind
      kind:
        verb === "setRough" || verb === "sayDay"
          ? ("day_rough" as const)
          : ("day_closed" as const),
      day: r.pick(DAYS),
      payload: { state: r.pick(["complete", "partial"]) },
    },
    { userId, kind: "week_targets" as const, day: r.pick(MONDAYS), payload: aWeek(r) },
    {
      userId,
      kind: "week_targets" as const,
      day: r.pick(MONDAYS),
      payload: { kcal: String(r.int(1800, 3000)) },
    },
  ]);
/** What a ciclo's step holds before the runs: a day skipped, a step chosen, a time moved. */
const keptSteps = (userId: string) => [
  { userId, kind: "cycle_skip" as const, day: DAYS[0]!, key: cycle },
  {
    userId,
    kind: "cycle_override" as const,
    day: DAYS[0]!,
    key: cycle,
    payload: { position: 1 },
  },
  {
    userId,
    kind: "cycle_override" as const,
    day: DAYS[1]!,
    key: cycle,
    payload: { at: { step: 600 } },
  },
];

describe("the write door (PAT-24, ADR-0070)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;

  const tables = (o: Owner) => ownerTables(db, o);

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    await db.insert(s.settings).values({ userId: b.id, prefs: { rack: [5] } });
  });
  afterAll(() => close());

  it("every verb's name is its own, and each has random inputs here", () => {
    const all = [...SETTING_VERBS, ...SET_VERBS, ...DAY_VERBS];
    // the entries' own inputs: verbs/entries.db.test.ts; a voce's others: verbs/entry-kinds.db.test.ts;
    // a device's: band/write.db.test.ts; «Ripeti»'s and the Piano's: plans/repeat.db.test.ts
    expect(VERBS.size).toBe(
      all.length +
        ENTRY_VERBS.length +
        ENTRY_KIND_VERBS.length +
        CATALOG_VERBS.length +
        THING_VERBS.length +
        LIBRARY_VERBS.length +
        PLAN_VERBS.length +
        MEASURE_VERBS.length +
        DEVICE_VERBS.length +
        ACT_VERBS.length,
    );
    for (const v of all)
      expect(
        INPUTS[v.name] ?? SET_INPUTS[v.name] ?? DAY_INPUTS[v.name],
        v.name,
      ).toBeDefined();
  });

  it("a bad input is refused and writes nothing", async () => {
    const before = await tables(a);
    const r = await run(
      db,
      a,
      SETTING_VERBS.find((v) => v.name === "saveRack")! as unknown as Verb<
        unknown,
        unknown
      >,
      42,
    );
    expect(r.ok).toBe(false);
    expect(await tables(a)).toEqual(before);
  });

  // PAT-24, PAT-21: do then undo = before, for every verb, on 40 seeded inputs each — with no
  // settings row yet and with one; the other person's rows untouched
  it.each(SETTING_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      const r = seeded(verb.name.length * 7919);
      const others = await tables(b);
      let moved = 0;
      const taken = new Set<string>();
      // eslint-disable-next-line lifeos/no-own-undo-loop -- its own: a throw fails it, 40 runs, the settings row made at the 20th
      for (let i = 0; i < 40; i++) {
        if (i === 20)
          // a stored value of each kind the verbs clear (W-235)
          await db.insert(s.settings).values({
            userId: a.id,
            sex: "male",
            birthYear: 1990,
            heightCm: "178",
            prefs: {
              keep: i,
              a: 1,
              deep: { k: "x" },
              rack: [1, 2],
              dock: ["water"],
              dockOff: ["steps"],
              place: { name: "Casa", latitude: 1, longitude: 2 },
              weights: Object.fromEntries(["food", "sleep"].map((m) => [m, WEIGHTS(m)])),
            },
          });
        const before = await tables(a);
        const input = INPUTS[verb.name]!(r);
        const done = await run(db, a, verb as unknown as Verb<unknown, unknown>, input);
        if (!done.ok) continue; // refused: nothing written (the test above)
        expect([done.command.verb, done.command.id]).toEqual([verb.name, null]);
        expect(JSON.parse(JSON.stringify(done.command))).toEqual(done.command);
        if (JSON.stringify(await tables(a)) !== JSON.stringify(before)) moved++;
        for (const t of takenIn(done.changes)) taken.add(t);
        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await tables(a), `${verb.name} ${JSON.stringify(input)}`).toEqual(before);
      }
      expect(moved, "runs that wrote").toBeGreaterThan(10);
      expectTaken(verb.name, taken);
      await db.delete(s.settings).where(eq(s.settings.userId, a.id));
      expect(await tables(b)).toEqual(others);
    },
  );

  // PAT-24, PAT-21 on a serie (TR-06, TR-13): do then undo = before on 60 seeded inputs a verb,
  // over a session whose sets the earlier runs left (single and paired, kept between runs)
  it.each(SET_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      if (!ex) {
        const [bench] = await db
          .insert(s.catalogItems)
          .values({ userId: a.id, catalog: "exercise", name: "Panca piana" })
          .returning({ id: s.catalogItems.id });
        const session = await startSession(db, a, {
          day: "2026-12-15",
          startAt: new Date(T0),
          routineId: null,
          exerciseIds: [bench!.id],
        });
        ex = (await readEntry(db, a, session))!.children[0]!.id;
      }
      const r = seeded(verb.name.length * 104729);
      const others = await tables(b);
      let moved = 0;
      const taken = new Set<string>();
      // eslint-disable-next-line lifeos/no-own-undo-loop -- its own: a throw fails it, and the kept state is a serie, before every sixth run
      for (let i = 0; i < 60; i++) {
        // a state to act on: some sets saved and kept (not undone)
        if (i % 6 === 0) {
          let seed = SET_INPUTS["saveSet"]!(r) as {
            set: never;
            at: string;
            opts: { sides?: unknown };
          };
          while (verb.name === "changeSide" && !seed.opts.sides)
            seed = SET_INPUTS["saveSet"]!(r) as typeof seed;
          await saveSet(
            db,
            a,
            ex,
            r.int(0, 5),
            seed.set,
            new Date(seed.at),
            seed.opts as never,
          );
        }
        const before = await tables(a);
        const input = SET_INPUTS[verb.name]!(r);
        const done = await run(db, a, verb as unknown as Verb<unknown, unknown>, input);
        if (!done.ok) continue;
        if (JSON.stringify(await tables(a)) !== JSON.stringify(before)) moved++;
        for (const t of takenIn(done.changes)) taken.add(t);
        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await tables(a), `${verb.name} ${JSON.stringify(input)}`).toEqual(before);
      }
      expect(moved, "runs that wrote").toBeGreaterThan(5);
      expectTaken(verb.name, taken);
      expect(await tables(b)).toEqual(others);
    },
  );

  // PAT-24, PAT-21 on a day's decision (S-T28, dossiers/targets.md §9): do then undo = before on
  // 60 seeded inputs a verb, over decisions earlier runs kept (days closed, automatic weeks,
  // v1 check-ins); the other person holds rows on the same days and Mondays, untouched
  it.each(DAY_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      cycle ||= (
        await db
          .insert(s.catalogItems)
          .values({ userId: a.id, catalog: "cycle", name: "AB" })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
      const r = seeded(verb.name.length * 7907);
      const v1Weeks = async () =>
        (await tables(a))
          ["decisions"]!.filter(
            (x) => x.includes('"week_targets"') && !x.includes('"source":"auto"'),
            // «valore»'s reference is given to a check-in too, beside its numbers (W-286)
          )
          .map((x) => x.replace(/,?"valueRef":\[[^\]]*\]/, ""));
      for (let k = 0; k < 8; k++)
        await db.insert(s.decisions).values(keptDecision(r, b.id)).onConflictDoNothing();
      for (const day of MONDAYS)
        await db
          .insert(s.decisions)
          .values({ userId: b.id, kind: "week_targets", day, payload: aWeek(r) })
          .onConflictDoNothing();
      const others = await tables(b);
      // the first Monday holds a v1 check-in from the start: inputs on it meet one
      await db.insert(s.decisions).values({
        userId: a.id,
        kind: "week_targets",
        day: MONDAYS[0]!,
        payload: { kcal: "2400" },
      });
      if (verb.name.startsWith("setCycle"))
        await db.insert(s.decisions).values(keptSteps(a.id));
      let moved = 0;
      const taken = new Set<string>();
      // eslint-disable-next-line lifeos/no-own-undo-loop -- its own: a throw fails it, and no run may drop a v1 check-in
      for (let i = 0; i < 60; i++) {
        if (i % 5 === 0)
          await db
            .insert(s.decisions)
            .values(keptDecision(r, a.id, verb.name))
            .onConflictDoNothing();
        const before = await tables(a);
        const input = DAY_INPUTS[verb.name]!(r);
        const checkIns = await v1Weeks();
        const done = await run(db, a, verb as unknown as Verb<unknown, unknown>, input);
        if (!done.ok) continue;
        // a v1 check-in is never dropped nor replaced (dossiers/targets.md §9)
        expect(await v1Weeks()).toEqual(checkIns);
        expect(JSON.parse(JSON.stringify(done.command))).toEqual(done.command);
        if (JSON.stringify(await tables(a)) !== JSON.stringify(before)) moved++;
        for (const t of takenIn(done.changes)) taken.add(t);
        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await tables(a), `${verb.name} ${JSON.stringify(input)}`).toEqual(before);
      }
      expect(moved, "runs that wrote").toBeGreaterThan(5);
      expectTaken(verb.name, taken);
      await db.delete(s.decisions).where(eq(s.decisions.userId, a.id));
      expect(await tables(b)).toEqual(others);
    },
  );

  // the Writer's add, change and drop, and a revert refused once a later write changed the row
  it("add, change and drop are undone exactly; a row changed since is not overwritten", async () => {
    const make = defineVerb({
      name: "test.make",
      input: z.string(),
      write: async (w, name) => {
        const [x] = await w.add(s.catalogItems, [{ catalog: "food", name }]);
        await w.change(s.catalogItems, eq(s.catalogItems.id, x!.id), {
          name: name + "!",
        });
        return x!.id;
      },
    });
    const start = await tables(a);
    const made = await run(db, a, make, "Riso");
    if (!made.ok) throw new Error("refused");
    const drop = defineVerb({
      name: "test.drop",
      input: z.string(),
      write: (w, id) => w.drop(s.catalogItems, eq(s.catalogItems.id, id)),
    });
    const before = await tables(a);
    const dropped = await run(db, a, drop, made.value);
    if (!dropped.ok) throw new Error("refused");
    expect(dropped.value).toBe(1);
    expect(await revert(db, a, dropped.changes)).toEqual({ ok: true });
    expect(await tables(a)).toEqual(before);
    // b cannot drop a's row: the Writer is scoped by its owner
    const other = await run(db, b, drop, made.value);
    expect(other.ok && other.value).toBe(0);
    // a later write: the undo of «make» refuses, nothing moves
    await db
      .update(s.catalogItems)
      .set({ name: "Riso rosso" })
      .where(eq(s.catalogItems.id, made.value));
    const later = await tables(a);
    expect(await revert(db, a, made.changes)).toEqual({ ok: false, refused: "changed" });
    expect(await tables(a)).toEqual(later);
    await db.delete(s.catalogItems).where(eq(s.catalogItems.id, made.value));
    expect(await tables(a)).toEqual(start);
  });

  it("undo of a row taken away, its place taken since: refused «changed», nothing moves", async () => {
    const [food] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Orzo" })
      .returning();
    const kcal = { itemId: food!.id, field: "kcal" };
    const at = eq(s.catalogValues.itemId, food!.id);
    const put = defineVerb({
      name: "test.put",
      input: z.string(),
      write: (w, num) => w.add(s.catalogValues, [{ ...kcal, num }]),
    });
    const away = defineVerb({
      name: "test.away",
      input: z.null(),
      write: (w) => w.drop(s.catalogValues, at),
    });
    await run(db, a, put, "100");
    const gone = await run(db, a, away, null);
    if (!gone.ok) throw new Error("refused");
    await run(db, a, put, "200");
    const later = await tables(a);
    expect(await revert(db, a, gone.changes)).toEqual({ ok: false, refused: "changed" });
    expect(await tables(a)).toEqual(later);
    await db.delete(s.catalogItems).where(eq(s.catalogItems.id, food!.id));
  });

  it("put never sets a row of another owner (ADR-0057; the review of 17 Dec, finding 1)", async () => {
    const pref = defineVerb({
      name: "test.put",
      input: z.string(),
      // a verb with no guard of its own: the key is the other owner's
      write: (w, userId) =>
        w.put(s.settings, { userId, prefs: { rack: [1] } } as never, {
          prefs: { rack: [1] },
        }),
    });
    const weigh = await db
      .insert(s.entries)
      .values({ userId: b.id, kind: "weigh_in", day: "2026-12-15", status: "done" })
      .returning();
    await db
      .insert(s.entryValues)
      .values({ userId: b.id, entryId: weigh[0]!.id, field: "weightKg", num: "77" });
    const value = defineVerb({
      name: "test.putValue",
      input: z.string(),
      write: (w, entryId) =>
        w.put(s.entryValues, { entryId, field: "weightKg", num: "1" }, { num: "1" }),
    });
    const before = await tables(b);
    const mine = await tables(a);
    await expect(run(db, a, value, weigh[0]!.id)).rejects.toThrow(/another owner/);
    expect(await tables(b)).toEqual(before);
    expect(await tables(a)).toEqual(mine);
    // its own row is still put, twice
    const one = await run(db, a, pref, a.id);
    const two = await run(db, a, pref, a.id);
    expect(one.ok && two.ok).toBe(true);
    expect(await tables(b)).toEqual(before);
    if (two.ok) await revert(db, a, two.changes);
    if (one.ok) await revert(db, a, one.changes);
    expect(await tables(a)).toEqual(mine);
  });

  // Q-572 (a), the review of 17 Dec, finding 2 (probe B): the undo of a create is refused when a
  // later write put a row under it, never deleting that row by the foreign key's cascade
  it("the undo of a create is refused when a later write added a row under it", async () => {
    const weighIn = {
      kind: "weigh_in",
      day: "2026-12-15",
      status: "done" as const,
      startAt: new Date("2026-12-15T07:00:00Z"),
      endAt: null,
      note: "",
      values: [{ field: "weightKg", num: "76.5" }],
    };
    const start = await tables(a);
    const made = await run(db, a, createEntryVerb, weighIn);
    if (!made.ok) throw new Error("refused");
    const later = await run(db, a, setEntryChoiceVerb, {
      id: made.value,
      field: "fasted",
      value: true,
    });
    expect(later.ok).toBe(true);
    const now = await tables(a);
    expect(await revert(db, a, made.changes)).toEqual({ ok: false, refused: "changed" });
    expect(await tables(a)).toEqual(now);
    // the later write undone first, the create's undo goes through
    if (later.ok) expect(await revert(db, a, later.changes)).toEqual({ ok: true });
    expect(await revert(db, a, made.changes)).toEqual({ ok: true });
    expect(await tables(a)).toEqual(start);
  });

  // Q-577 (a): a verb that writes one statement runs bare (one statement is atomic alone); a
  // second write is refused before it runs, so a `once` put on the wrong verb cannot half-write
  it("a verb that writes once runs with no transaction, and its second write is refused", async () => {
    const once = (twice: boolean) =>
      defineVerb({
        name: "test.once",
        input: z.string(),
        once: true,
        write: async (w, name) => {
          const [x] = await w.add(s.catalogItems, [{ catalog: "food", name }]);
          if (twice) await w.add(s.catalogItems, [{ catalog: "food", name: name + "2" }]);
          return x!.id;
        },
      });
    const start = await tables(a);
    const opened: unknown[] = [];
    const spy = new Proxy(db, {
      get: (t, k) =>
        k === "transaction"
          ? (...x: unknown[]) => (
              opened.push(x),
              (t.transaction as never as (...y: unknown[]) => unknown)(...x)
            )
          : Reflect.get(t, k),
    }) as Db;
    const made = await run(spy, a, once(false), "Farro");
    expect(made.ok).toBe(true);
    expect(opened).toHaveLength(0);
    if (made.ok) expect(await revert(db, a, made.changes)).toEqual({ ok: true });
    expect(await tables(a)).toEqual(start);
    await expect(run(db, a, once(true), "Orzo")).rejects.toThrow(/wrote twice/);
    const left = await tables(a);
    // the first add stands (no transaction), the second never ran
    expect(JSON.stringify(left)).toContain("Orzo");
    expect(JSON.stringify(left)).not.toContain("Orzo2");
    await db.delete(s.catalogItems).where(eq(s.catalogItems.name, "Orzo"));
    expect(await tables(a)).toEqual(start);
    // the verbs marked so (setClosure, setRough, ensureWeekTargets) and no other
    expect(
      [...VERBS.values()]
        .filter((v) => v.once)
        .map((v) => v.name)
        .sort(),
    ).toEqual(["ensureWeekTargets", "setClosure", "setRough"]);
  });
});
