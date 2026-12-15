import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { ENTRY_KIND_VERBS } from "./all";
import { run, type Verb } from "./door";
import { ownerTables, seeded, strayId, type Seeded } from "./property";
import { revert } from "./writer";

// PAT-24, PAT-21 on a voce's other storages (task 5b of change 2026-12-15-write-door): a
// session and its exercises, an activity, a trip, money, the pantry. Every verb on 60 seeded
// inputs over a person's rows earlier runs left (a session in progress with sets on one
// exercise, a session done with its minutes, one dropped exercise, a movement, a purchase), ids
// of the other person's and of nothing among them: do then `revert` = every `V2_TABLES` table
// as before; refused or thrown = nothing written; the command parsed again from its JSON is the
// same input; the other person untouched.

const TODAY = "2026-12-15";
const DAYS = ["2026-12-14", TODAY, "2026-12-16"];
const T0 = Date.parse("2026-12-15T10:00:00Z");
const at = (r: Seeded) => new Date(T0 + r.int(-600, 600) * 60_000);
const iso = (r: Seeded) => at(r).toISOString();

/** What the inputs pick from: the owner's rows now, and ids that are not his. */
type Pool = {
  entries: { id: string; kind: string; parentId: string | null; live: boolean }[];
  exercises: string[];
  foods: string[];
  categories: string[];
  route: string;
  stranger: { session: string; exercise: string; movement: string };
};
/** An entry id: mostly one of `kind`, now and then any of his, another person's or nothing. */
const anEntry = (r: Seeded, p: Pool, kind: string, theirs: string) => {
  if (r.next() < 0.08) return theirs;
  if (r.next() < 0.05) return strayId(r);
  const of = p.entries.filter((e) => e.kind === kind);
  return r.pick(of.length && r.next() < 0.85 ? of : p.entries).id;
};
const aSession = (r: Seeded, p: Pool) => anEntry(r, p, "session", p.stranger.session);
const anExerciseEntry = (r: Seeded, p: Pool) =>
  anEntry(r, p, "session_exercise", p.stranger.exercise);
/** A catalog id: his exercise, his food, or nothing (a key the database may refuse). */
const anItem = (r: Seeded, xs: string[]) => (r.next() < 0.08 ? strayId(r) : r.pick(xs));
const aMovement = (r: Seeded) => ({
  startAt: r.pick([null, iso(r)]),
  cents: r.pick([-1250, -300, 4200, 2.5]),
  shop: r.pick(["", "Lidl"]),
  method: r.pick([null, "card"]),
  note: r.pick(["", "Èé note"]),
});

const INPUTS: Record<string, (r: Seeded, p: Pool) => unknown> = {
  startSession: (r, p) => ({
    day: r.next() < 0.05 ? "2026-12-1" : r.pick(DAYS),
    startAt: r.pick([null, iso(r)]),
    routineId: null,
    exerciseIds: [anItem(r, p.exercises), anItem(r, p.exercises)].slice(0, r.int(0, 2)),
  }),
  addExercise: (r, p) => ({
    sessionId: aSession(r, p),
    exerciseId: anItem(r, p.exercises),
  }),
  setExerciseSets: (r, p) => ({
    exerciseEntryId: anExerciseEntry(r, p),
    value: r.pick([null, 1, 4, 10, 11, 0, 2.5]),
  }),
  setReadiness: (r, p) => ({
    sessionId: aSession(r, p),
    value: r.pick([null, 1, 3, 5, 6, 0]),
  }),
  finishSession: (r, p) => ({ sessionId: aSession(r, p), endAt: iso(r) }),
  reopenSession: (r, p) => ({ sessionId: aSession(r, p) }),
  reorderExercises: (r, p) => {
    const sessionId = aSession(r, p);
    // the session's live children reversed; now and then a dropped one, one short or a stray
    const kids = p.entries.filter((e) => e.parentId === sessionId);
    const ids = kids.filter((e) => e.live || r.next() < 0.1).map((e) => e.id);
    ids.reverse();
    const odd = r.next();
    return {
      sessionId,
      entryIds: odd < 0.1 ? [...ids, strayId(r)] : odd < 0.2 ? ids.slice(1) : ids,
    };
  },
  substituteExercise: (r, p) => ({
    entryId: anExerciseEntry(r, p),
    exerciseId: r.next() < 0.2 ? r.pick(p.foods) : anItem(r, p.exercises),
  }),
  dropExercise: (r, p) => ({
    entryId: anExerciseEntry(r, p),
    drop: r.next() < 0.6,
    at: iso(r),
  }),
  logActivity: (r, p) => ({
    day: r.pick(DAYS),
    exerciseId: anItem(r, p.exercises),
    label: r.pick(["Corsa", "Bici"]),
    end: iso(r),
    activity: {
      minutes: r.pick([30, 1, 600, 45]),
      km: r.pick([null, 5.2, 0, 21.1]),
      rpe: r.pick([null, 0, 7]),
    },
    ...(r.next() < 0.4 ? { routeId: p.route } : {}),
    ...(r.next() < 0.5 ? { status: r.pick(["done", "planned"] as const) } : {}),
  }),
  logTrip: (r, p) => ({
    route: {
      id: r.next() < 0.08 ? strayId(r) : p.route,
      mode: r.pick(["walk", "bus", "bike", "boat"]),
      distanceKm: r.pick([null, 2.4]),
      walkingM: r.pick([null, 800]),
    },
    day: r.pick(DAYS),
    end: iso(r),
    minutes: r.pick([15, 40]),
    status: r.pick(["done", "planned"] as const),
  }),
  createMovement: (r, p) => ({
    ...aMovement(r),
    day: r.pick(DAYS),
    categoryId: r.pick([null, ...p.categories]),
  }),
  updateMovement: (r, p) => ({
    ...aMovement(r),
    id: anEntry(r, p, "movement", p.stranger.movement),
    categoryId: r.pick([null, ...p.categories]),
  }),
  logPurchase: (r, p) => ({
    itemId: r.next() < 0.1 ? strayId(r) : r.pick(p.foods),
    day: r.pick(DAYS),
    at: iso(r),
    vals: r.pick([
      [{ field: "quantity", num: "500" }],
      [
        { field: "quantity", num: "1000" },
        { field: "priceCents", num: "199" },
        { field: "shop", text: "Lidl" },
      ],
    ]),
  }),
  logCount: (r, p) => ({
    itemId: r.next() < 0.1 ? strayId(r) : r.pick(p.foods),
    day: r.pick(DAYS),
    at: iso(r),
    vals: [{ field: "quantity", num: r.pick(["0", "250"]) }],
  }),
};

const asVerb = (v: (typeof ENTRY_KIND_VERBS)[number]) => v as Verb<unknown, unknown>;
const verbNamed = (name: string) =>
  asVerb(ENTRY_KIND_VERBS.find((v) => v.name === name)!);

describe("a voce's other storages through the door (PAT-24, ADR-0070)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let pool: Pool;

  const tables = (o: Owner) => ownerTables(db, o);

  async function refresh() {
    pool.entries = (
      await db
        .select({
          id: s.entries.id,
          kind: s.entries.kind,
          parentId: s.entries.parentId,
          deletedAt: s.entries.deletedAt,
        })
        .from(s.entries)
        .where(eq(s.entries.userId, a.id))
    ).map(({ deletedAt, ...e }) => ({ ...e, live: deletedAt === null }));
  }

  /** A person's gym, money and pantry, written as rows. */
  async function seed(o: Owner) {
    const item = async (catalog: string, name: string) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({ userId: o.id, catalog, name })
        .returning({ id: s.catalogItems.id });
      return row!.id;
    };
    const exercises = [await item("exercise", "Panca"), await item("exercise", "Squat")];
    const foods = [await item("food", "Riso"), await item("food", "Latte")];
    const categories = [await item("money_category", "Spesa")];
    const route = await item("route", "Casa–lavoro");
    const entry = async (
      e: Omit<typeof s.entries.$inferInsert, "userId">,
      values: Omit<typeof s.entryValues.$inferInsert, "userId" | "entryId">[] = [],
    ) => {
      const [row] = await db
        .insert(s.entries)
        .values({ userId: o.id, source: "typed", ...e })
        .returning({ id: s.entries.id });
      if (values.length)
        await db
          .insert(s.entryValues)
          .values(values.map((v) => ({ userId: o.id, entryId: row!.id, ...v })));
      return row!.id;
    };
    const t = (min: number) => new Date(T0 + min * 60_000);
    const session = async (status: "planned" | "done", start: number, end?: number) => {
      const id = await entry(
        {
          kind: "session",
          day: TODAY,
          status,
          startAt: t(start),
          endAt: end === undefined ? null : t(end),
        },
        end === undefined ? [] : [{ field: "durationMin", num: String(end - start) }],
      );
      const kids: string[] = [];
      for (const [i, ex] of exercises.entries())
        kids.push(
          await entry(
            {
              kind: "session_exercise",
              day: TODAY,
              status,
              parentId: id,
              itemId: ex,
            },
            [{ field: "position", num: String(i) }],
          ),
        );
      return { id, kids };
    };
    const live = await session("planned", -30);
    await db.insert(s.trainingSets).values({
      userId: o.id,
      entryId: live.kids[0]!,
      position: 0,
      reps: 8,
      loadKg: "60",
      endedAt: t(-20),
      done: true,
    });
    const done = await session("done", -1440, -1380);
    await db
      .update(s.entries)
      .set({ deletedAt: t(-1400) })
      .where(and(eq(s.entries.id, done.kids[1]!)));
    const movement = await entry({ kind: "movement", day: TODAY, status: "done" });
    await db.insert(s.moneyMovements).values({
      userId: o.id,
      entryId: movement,
      amountCents: -500,
      categoryId: categories[0]!,
      shop: "Bar",
    });
    await entry({ kind: "purchase", day: TODAY, status: "done", itemId: foods[0]! }, [
      { field: "quantity", num: "1000" },
    ]);
    return {
      exercises,
      foods,
      categories,
      route,
      stranger: { session: live.id, exercise: live.kids[1]!, movement },
    };
  }

  /** The owner's rows from the start again (each verb from the same day). */
  async function reseed() {
    await db.delete(s.entries).where(eq(s.entries.userId, a.id));
    await db.delete(s.catalogItems).where(eq(s.catalogItems.userId, a.id));
    const mine = await seed(a);
    Object.assign(pool, { ...mine, stranger: pool.stranger });
    await refresh();
  }

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const theirs = await seed(b);
    const mine = await seed(a);
    pool = { entries: [], ...mine, stranger: theirs.stranger };
    await refresh();
  });
  afterAll(() => close());

  it("every voce verb has random inputs here", () => {
    for (const v of ENTRY_KIND_VERBS) expect(INPUTS[v.name], v.name).toBeDefined();
    expect(new Set(ENTRY_KIND_VERBS.map((v) => v.name)).size).toBe(
      ENTRY_KIND_VERBS.length,
    );
  });

  it.each(ENTRY_KIND_VERBS.map((v) => [v.name, v] as const))(
    "%s: a bad input is refused and writes nothing",
    async (_name, verb) => {
      const before = await tables(a);
      const r = await run(db, a, asVerb(verb), 42);
      expect(r.ok).toBe(false);
      expect(await tables(a)).toEqual(before);
    },
  );

  /** Runs that wrote, by verb: printed once, the floor's «enough runs really wrote». */
  const wrote: Record<string, number> = {};
  afterAll(() =>
    console.log("voce verbs, runs that wrote of 60:", JSON.stringify(wrote)),
  );

  it.each(ENTRY_KIND_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      await reseed();
      const r = seeded(verb.name.length * 7919 + verb.name.charCodeAt(2));
      const others = await tables(b);
      let moved = 0;
      for (let i = 0; i < 60; i++) {
        // a state to act on: now and then a random voce verb kept (not undone)
        if (i % 6 === 5) {
          const kept = r.pick(ENTRY_KIND_VERBS);
          await run(db, a, asVerb(kept), INPUTS[kept.name]!(r, pool)).catch(() => null);
          await refresh();
        }
        const before = await tables(a);
        const input = INPUTS[verb.name]!(r, pool);
        const done = await run(db, a, asVerb(verb), input).catch(() => null);
        // refused, or a write the database refuses (a key, a check): nothing written
        if (!done?.ok) {
          expect(await tables(a), `${verb.name} ${JSON.stringify(input)}`).toEqual(
            before,
          );
          continue;
        }
        // the command, sent as JSON, is the same input once parsed (ADR-0070)
        expect([done.command.verb, done.command.id]).toEqual([verb.name, null]);
        expect(verb.input.parse(JSON.parse(JSON.stringify(done.command.input)))).toEqual(
          done.command.input,
        );
        if (JSON.stringify(await tables(a)) !== JSON.stringify(before)) moved++;
        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await tables(a), `${verb.name} ${JSON.stringify(input)}`).toEqual(before);
      }
      wrote[verb.name] = moved;
      expect(moved, "runs that wrote").toBeGreaterThan(5);
      expect(await tables(b)).toEqual(others);
    },
  );

  it("finishSession: the exercise with a set is done, the one without skipped", async () => {
    await reseed();
    const [live] = pool.entries.filter((e) => e.kind === "session");
    const done = await run(db, a, verbNamed("finishSession"), {
      sessionId: live!.id,
      endAt: new Date(T0).toISOString(),
    });
    expect(done.ok && done.value).toBe(true);
    const kids = await db
      .select({ status: s.entries.status })
      .from(s.entries)
      .where(eq(s.entries.parentId, live!.id));
    expect(kids.map((k) => k.status).sort()).toEqual(["done", "skipped"]);
    if (done.ok) expect(await revert(db, a, done.changes)).toEqual({ ok: true });
  });
});
