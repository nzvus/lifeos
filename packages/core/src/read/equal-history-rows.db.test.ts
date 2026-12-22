/**
 * Change 2026-12-19-read-door, the floors' row `readHistoryRows` (PAT-114, DT-30, Q-617 (a);
 * floors.md 5): the rows of the exercises' histories from one statement equal to the old six,
 * their body pasted below as before the cut (26f65730). On the random sessions of two people
 * (`seedTraining`, and the edges: an exercise on another day than its session, several added at
 * one instant with no place, a place stored with no number, a use with no session, two sessions
 * on one day, clocks to the microsecond), 60 argument sets: every list holds the same rows — the
 * old statements wrote no order but the sets', so the rest are compared by id — and `historyOf`
 * gives the same history, `byExercise` and `past` in order, unsorted; `sessions` in the order of
 * their days (`learnTiming`, its one reader, takes medians). One statement, none with no
 * exercise, his rows only. A difference is reported, never tolerated.
 */
import { and, eq, gte, inArray, isNull, lt, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { catalogValues, entries, entryValues, trainingSets } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { historyOf, readHistoryRows, type HistoryRows } from "../training/history";
import { seeded } from "../verbs/property";
import { FIRST, SPAN, seedTraining } from "./seed";

// ── the old body, whole, as before the cut ──────────────────────────────────────────────────
async function oldReadHistoryRows(
  db: Db,
  owner: Owner,
  exerciseIds: readonly string[],
  from: IsoDate,
  before: IsoDate,
) {
  const none = {
    uses: [] as { parentId: string | null; day: string }[],
    children: [] as {
      id: string;
      parentId: string | null;
      itemId: string | null;
      day: string;
      createdAt: Date;
    }[],
    positions: [] as { entryId: string; num: string | null }[],
    sets: [] as {
      entryId: string;
      position: number;
      reps: number | null;
      loadKg: string | null;
      rir: number | null;
      warmup: boolean;
      side: "left" | "right" | null;
      durationS: number | null;
      startedAt: Date | null;
      endedAt: Date | null;
    }[],
    groups: [] as { itemId: string; text: string | null; cardio: boolean }[],
    parents: [] as { id: string; itemId: string | null }[],
  };
  if (exerciseIds.length === 0) return none;
  const uses = await db
    .select({ parentId: entries.parentId, day: entries.day })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        inArray(entries.itemId, [...new Set(exerciseIds)]),
        gte(entries.day, from),
        lt(entries.day, before),
      ),
    );
  const sessionIds = [...new Set(uses.flatMap((m) => (m.parentId ? [m.parentId] : [])))];
  if (sessionIds.length === 0) return { ...none, uses };
  const children = await db
    .select({
      id: entries.id,
      parentId: entries.parentId,
      itemId: entries.itemId,
      day: entries.day,
      createdAt: entries.createdAt,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        inArray(entries.parentId, sessionIds),
      ),
    );
  const childIds = children.map((c) => c.id);
  const [positions, sets, values, parents] = await Promise.all([
    db
      .select({ entryId: entryValues.entryId, num: entryValues.num })
      .from(entryValues)
      .where(
        and(
          ownedBy(entryValues, owner),
          inArray(entryValues.entryId, childIds),
          eq(entryValues.field, "position"),
        ),
      ),
    // only what a HistorySet holds: a row's ids and the other columns were half the bytes (W-183)
    db
      .select({
        entryId: trainingSets.entryId,
        position: trainingSets.position,
        reps: trainingSets.reps,
        loadKg: trainingSets.loadKg,
        rir: trainingSets.rir,
        warmup: trainingSets.warmup,
        side: trainingSets.side,
        durationS: trainingSets.durationS,
        startedAt: trainingSets.startedAt,
        endedAt: trainingSets.endedAt,
      })
      .from(trainingSets)
      .where(
        and(
          ownedBy(trainingSets, owner),
          inArray(trainingSets.entryId, childIds),
          eq(trainingSets.done, true),
        ),
      )
      .orderBy(trainingSets.position),
    db
      // its kind too: a cardio takes no place (TR-20, Q-638 (a))
      .select({
        itemId: catalogValues.itemId,
        field: catalogValues.field,
        text: catalogValues.text,
      })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, [
            ...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : []))),
          ]),
          inArray(catalogValues.field, ["muscleGroups", "kind"]),
        ),
      ),
    // each session's routine (its time chart, Q-182 (a))
    db
      .select({ id: entries.id, itemId: entries.itemId })
      .from(entries)
      .where(and(ownedBy(entries, owner), inArray(entries.id, sessionIds))),
  ]);
  const cardio = new Set(
    values.flatMap((v) => (v.field === "kind" && v.text === "cardio" ? [v.itemId] : [])),
  );
  const groups = values.flatMap(({ itemId, field, text }) =>
    field === "muscleGroups" ? [{ itemId, text, cardio: cardio.has(itemId) }] : [],
  );
  return { uses, children, positions, sets, groups, parents };
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────
type Person = { owner: Owner; ids: Set<string>; exercises: string[] };

/** What `seedTraining` never writes: see the head. */
async function seedEdges(db: Db, p: Person, routine: string) {
  const who = { userId: p.owner.id };
  const add = async (v: Partial<typeof entries.$inferInsert> & { day: IsoDate }) => {
    const [row] = await db
      .insert(entries)
      .values({ ...who, kind: "session_exercise", status: "done", ...v })
      .returning({ id: entries.id });
    p.ids.add(row!.id);
    return row!.id;
  };
  const day = addDays(FIRST, 20);
  const [bench, squat] = p.exercises as [string, string];
  for (const at of [day, day]) {
    const s = await add({ day: at, kind: "session", itemId: routine });
    const createdAt = new Date(`${at}T10:00:00Z`);
    for (const [itemId, on] of [
      [bench, at],
      [squat, at],
      [squat, addDays(at, -9)],
      [bench, addDays(at, 9)],
    ] as const) {
      const id = await add({ day: on, itemId, parentId: s, createdAt });
      await db.insert(trainingSets).values(
        [2, 0, 1].map((position) => ({
          ...who,
          entryId: id,
          position,
          done: true,
          reps: 8,
          startedAt: sql`${`${at}T10:0${position}:00.999Z`}::timestamptz + interval '999 microseconds'`,
        })) as never,
      );
      if (on !== at)
        await db
          .insert(entryValues)
          .values({ ...who, entryId: id, field: "position", text: "?" });
    }
  }
  await add({ day, itemId: bench });
}

const by =
  <T>(key: (x: T) => string) =>
  (a: T, b: T) =>
    key(a) < key(b) ? -1 : 1;
/** The lists by id, each row its own keys; a use with no session makes no history. */
const plain = (r: HistoryRows) => ({
  uses: r.uses
    .filter((u) => u.parentId)
    .map((u) => `${u.parentId} ${u.day}`)
    .sort(),
  children: r.children
    .map((c) => [c.id, c.parentId, c.itemId, c.day, c.createdAt.getTime()])
    .sort(by((c) => String(c[0]))),
  positions: r.positions.map((p) => `${p.entryId} ${Number(p.num ?? 0)}`).sort(),
  // the one order the old statements wrote: an exercise's sets by position
  sets: [...r.sets].sort(by((s) => s.entryId)),
  groups: [...r.groups].sort(by((g) => g.itemId)),
  parents: [...r.parents].sort(by((x) => x.id)),
});

describe("the histories' rows in one statement (PAT-114, DT-30)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let statements = 0;
  const people: Person[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, k] of [
      ["a@example.invalid", 22],
      ["b@example.invalid", 12],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const { ids, exercises, routines } = await seedTraining(db, owner, seeded(k), 140);
      const p = { owner, ids, exercises };
      await seedEdges(db, p, routines[0]!);
      people.push(p);
    }
  }, 600_000);
  afterAll(() => close());

  it("equals the old six statements, one statement, his rows only", async () => {
    const r = seeded(1222);
    const met = { rows: 0, sets: 0, none: 0, empty: 0, sessions: 0 };
    for (let i = 0; i < 60; i++)
      for (const [k, p] of people.entries()) {
        const other = people[1 - k]!;
        const some = p.exercises.filter(() => r.next() < 0.6);
        const ids = r.pick([
          p.exercises,
          some,
          some,
          [],
          [...some, ...some],
          [...some, r.pick(other.exercises)],
          other.exercises,
        ]);
        const from = addDays(FIRST, r.int(-5, SPAN));
        const before = addDays(from, r.int(0, SPAN));
        const where = `set ${i}, person ${k}, ${from}…${before}, ${ids.length} ids`;
        statements = 0;
        const now = await readHistoryRows(db, p.owner, ids, from, before);
        expect(statements, where).toBe(ids.length ? 1 : 0);
        const old = await oldReadHistoryRows(db, p.owner, ids, from, before);
        expect(plain(now), where).toEqual(plain(old));
        const except = r.pick([null, now.parents[0]?.id ?? null]);
        const day = r.pick([before, addDays(before, -1)]);
        const a = historyOf(now, ids, except, day);
        const b = historyOf(old, ids, except, day);
        expect([...a.byExercise], where).toEqual([...b.byExercise]);
        expect([...a.past], where).toEqual([...b.past]);
        const texts = (x: typeof a) => x.sessions.map((s) => JSON.stringify(s)).sort();
        expect(texts(a), where).toEqual(texts(b));
        for (const c of now.children) {
          expect(p.ids.has(c.id), where).toBe(true);
          expect(other.ids.has(c.id), where).toBe(false);
        }
        if (now.children.length) met.rows += 1;
        else if (ids.length) met.none += 1;
        else met.empty += 1;
        if (now.sets.length) met.sets += 1;
        if (a.byExercise.size) met.sessions += 1;
      }
    expect(met.rows).toBeGreaterThan(50);
    expect(met.sets).toBeGreaterThan(50);
    expect(met.sessions).toBeGreaterThan(40);
    expect(met.none).toBeGreaterThan(5);
    expect(met.empty).toBeGreaterThan(5);
  });
});
