import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { GUIDES } from "../engines/training";
import { THING_VERBS } from "./all";
import { run, type Verb } from "./door";
import { ownerTables, seeded, strayId, type Seeded } from "./property";
import { revert } from "./writer";

// PAT-24, PAT-21 on the catalog things past the foods (task 6b of change
// 2026-12-15-write-door): a goal, a tracker of his own, a route, an exercise and its settings,
// a routine written from a session or composed. Every verb on 60 seeded inputs over a person's
// rows earlier runs left (exercises, one binned, one with its rest, a routine with its parts and
// their defaults, a session of that routine and one with none, a route, a tracker, a goal), ids
// of the other person's and of nothing among them: do then `revert` = every `V2_TABLES` table as
// before; refused or thrown = nothing written; the command parsed again from its JSON is the
// same input; the other person untouched.

const DAYS = ["2026-12-14", "2026-12-15"];
const asVerb = (v: (typeof THING_VERBS)[number]) => v as Verb<unknown, unknown>;

type Item = { id: string; catalog: string; live: boolean };
type Entry = { id: string; kind: string; itemId: string | null };
/** What the inputs pick from: the owner's rows now, and the other person's. */
type Pool = {
  items: Item[];
  entries: Entry[];
  theirs: { items: Item[]; entries: Entry[] };
};

/** An item of this catalog: mostly a live one of his, now and then any, theirs or nothing. */
const anItem = (r: Seeded, p: Pool, catalog: string) => {
  if (r.next() < 0.08)
    return r.pick(p.theirs.items.filter((i) => i.catalog === catalog)).id;
  if (r.next() < 0.05) return strayId(r);
  const of = p.items.filter((i) => i.catalog === catalog);
  const live = of.filter((i) => i.live);
  return r.pick(live.length && r.next() < 0.85 ? live : of.length ? of : p.items).id;
};
const aName = (r: Seeded, taken: string) =>
  r.next() < 0.2
    ? r.pick([taken, taken.toLowerCase()])
    : `${r.pick(["Nuovo", "Èé"])} ${r.int(1, 999)}`;

const INPUTS: Record<string, (r: Seeded, p: Pool) => unknown> = {
  createGoal: (r) => ({
    kind: r.next() < 0.05 ? "sleep" : r.pick(["weight", "steps", "study"]),
    value: r.pick(["72.5", "10000", "4", r.next() < 0.1 ? "x" : "80"]),
    by: r.pick([null, "2027-03-01", r.next() < 0.1 ? "2027-3-1" : null]),
    weekdays: r.next() < 0.5,
    today: r.pick(DAYS),
  }),
  createUserKind: (r) => ({
    key: r.next() < 0.2 ? "mal_di_testa" : `k_${r.int(1, 99_999)}`,
    name: r.pick(["Mal di testa", "Èé"]),
    domain: r.pick(["mind", "body"]),
    shape: r.next() < 0.05 ? "both" : r.pick(["instant", "interval"]),
    entryMode: "form",
    definition: r.pick([
      { family: "mind", fields: [] },
      { family: "body", fields: [{ key: "intensita", type: "scale" }] },
    ]),
  }),
  createRoute: (r) => ({
    name: aName(r, "Casa–lavoro"),
    mode: r.next() < 0.05 ? "plane" : r.pick(["walk", "bike", "train"]),
    distanceKm: r.pick([null, 2.5, 12]),
    durationMin: r.pick([null, 30]),
    walkingM: r.pick([null, 1234.6]),
    mapsUrl: r.pick([null, "https://maps.app.goo.gl/x"]),
  }),
  saveExerciseSettings: (r, p) => ({
    exerciseId: r.next() < 0.05 ? anItem(r, p, "routine") : anItem(r, p, "exercise"),
    ...r.pick([{}, { restS: r.pick([null, 0, 90, 600, 601]) }]),
    ...r.pick([{}, { setupS: r.pick([null, 5, 61, 2.5]) }]),
  }),
  createExercise: (r) => ({
    name: aName(r, "Panca"),
    pattern: r.pick([null, r.pick(Object.keys(GUIDES)), r.next() < 0.1 ? "nope" : null]),
    equipment: r.pick([null, "barbell", "cable"]),
    sides: r.pick(["both", "one_at_a_time", "per_side"]),
  }),
  saveRoutineFromSession: (r, p) => ({
    sessionId:
      r.next() < 0.08
        ? r.pick(p.theirs.entries.filter((e) => e.kind === "session")).id
        : r.next() < 0.05
          ? strayId(r)
          : r.pick(p.entries).id,
  }),
  setRoutineExercises: (r, p) => ({
    routineId: r.next() < 0.1 ? anItem(r, p, "exercise") : anItem(r, p, "routine"),
    exerciseIds: Array.from({ length: r.int(0, 4) }, () =>
      r.next() < 0.1 ? anItem(r, p, "routine") : anItem(r, p, "exercise"),
    ),
  }),
};

describe("the catalog things through the door (PAT-24, ADR-0070)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let pool: Pool;

  const tables = (o: Owner) => ownerTables(db, o);

  const rowsOf = async (o: Owner) => ({
    items: (
      await db
        .select({
          id: s.catalogItems.id,
          catalog: s.catalogItems.catalog,
          deletedAt: s.catalogItems.deletedAt,
        })
        .from(s.catalogItems)
        .where(eq(s.catalogItems.userId, o.id))
    ).map(({ deletedAt, ...i }) => ({ ...i, live: deletedAt === null })),
    entries: await db
      .select({ id: s.entries.id, kind: s.entries.kind, itemId: s.entries.itemId })
      .from(s.entries)
      .where(eq(s.entries.userId, o.id)),
  });

  /** A person's gym catalog, a route, a tracker and a goal, written as rows. */
  async function seed(o: Owner) {
    const item = async (catalog: string, name: string, deleted = false) => {
      const [row] = await db
        .insert(s.catalogItems)
        .values({
          userId: o.id,
          catalog,
          name,
          deletedAt: deleted ? new Date("2026-12-01T10:00:00Z") : null,
        })
        .returning({ id: s.catalogItems.id });
      return row!.id;
    };
    const bench = await item("exercise", "Panca");
    const squat = await item("exercise", "Squat");
    const curl = await item("exercise", "Curl");
    await item("exercise", "Stacco", true);
    await db.insert(s.catalogValues).values([
      { userId: o.id, itemId: bench, field: "restS", num: "120" },
      { userId: o.id, itemId: bench, field: "sides", text: "both" },
    ]);
    const push = await item("routine", "Push");
    await db.insert(s.catalogParts).values([
      {
        userId: o.id,
        itemId: push,
        position: 0,
        partItemId: bench,
        quantity: "3",
        defaults: { restS: 90 },
      },
      { userId: o.id, itemId: push, position: 1, partItemId: squat },
    ]);
    const route = await item("route", "Casa–lavoro");
    await db
      .insert(s.catalogValues)
      .values({ userId: o.id, itemId: route, field: "mode", text: "walk" });
    const session = async (routine: string | null, exercises: (string | null)[]) => {
      const [row] = await db
        .insert(s.entries)
        .values({
          userId: o.id,
          kind: "session",
          day: DAYS[1]!,
          status: "done",
          source: "typed",
          itemId: routine,
        })
        .returning({ id: s.entries.id });
      for (const [i, ex] of exercises.entries()) {
        const [kid] = await db
          .insert(s.entries)
          .values({
            userId: o.id,
            kind: "session_exercise",
            day: DAYS[1]!,
            status: "done",
            source: "typed",
            parentId: row!.id,
            itemId: ex,
          })
          .returning({ id: s.entries.id });
        await db.insert(s.entryValues).values({
          userId: o.id,
          entryId: kid!.id,
          field: "position",
          num: String(exercises.length - i),
        });
      }
    };
    await session(push, [squat, curl, bench, squat]);
    await session(push, []);
    await session(null, [curl]);
    await db.insert(s.kinds).values({
      userId: o.id,
      key: "mal_di_testa",
      name: "Mal di testa",
      domain: "mind",
      shape: "instant",
      definition: { family: "mind", fields: [] },
    });
    await db.insert(s.goals).values({
      userId: o.id,
      metric: { source: "weight" },
      target: "reach",
      value: "72",
      sinceDay: DAYS[0]!,
    });
  }

  /** The owner's rows from the start again (each verb from the same catalog). */
  async function reseed() {
    for (const t of [s.entries, s.catalogParts, s.catalogValues, s.kinds, s.goals])
      await db.delete(t).where(eq(t.userId, a.id));
    await db.delete(s.catalogItems).where(eq(s.catalogItems.userId, a.id));
    await seed(a);
    Object.assign(pool, await rowsOf(a));
  }

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    await seed(b);
    await seed(a);
    pool = { ...(await rowsOf(a)), theirs: await rowsOf(b) };
  });
  afterAll(() => close());

  it("every catalog thing verb has random inputs here", () => {
    for (const v of THING_VERBS) expect(INPUTS[v.name], v.name).toBeDefined();
    expect(new Set(THING_VERBS.map((v) => v.name)).size).toBe(THING_VERBS.length);
  });

  it.each(THING_VERBS.map((v) => [v.name, v] as const))(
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
    console.log("catalog thing verbs, runs that wrote of 60:", JSON.stringify(wrote)),
  );

  it.each(THING_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      await reseed();
      const r = seeded(verb.name.length * 7919 + verb.name.charCodeAt(2));
      const others = await tables(b);
      let moved = 0;
      for (let i = 0; i < 60; i++) {
        // a state to act on: now and then a random verb of the list kept (not undone)
        if (i % 6 === 5) {
          const kept = r.pick(THING_VERBS);
          await run(db, a, asVerb(kept), INPUTS[kept.name]!(r, pool)).catch(() => null);
          Object.assign(pool, await rowsOf(a));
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

  it("saveRoutineFromSession: the session's order, each kept exercise with its defaults", async () => {
    await reseed();
    const push = pool.items.find((i) => i.catalog === "routine")!.id;
    const session = pool.entries.find((e) => e.kind === "session" && e.itemId === push)!;
    const done = await run(
      db,
      a,
      asVerb(THING_VERBS.find((v) => v.name === "saveRoutineFromSession")!),
      { sessionId: session.id },
    );
    expect(done.ok && done.value).toBe(true);
    const parts = await db
      .select()
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, push))
      .orderBy(s.catalogParts.position);
    // positions were written last-first: bench 2, curl 3, squat 1 and 4 → squat, bench, curl
    expect(parts.map((p) => [p.position, p.quantity, p.defaults])).toEqual([
      [0, null, {}],
      [1, "3.00", { restS: 90 }],
      [2, null, {}],
    ]);
  });
});
