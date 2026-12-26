/**
 * Q-609 (a) of change 2026-12-19-read-door (PAT-114, MOD-56, DT-30; floors.md 5): a session's
 * cost counts its sets in the session's own order — sets by their place, exercises by their
 * stored place, else the order added — and `readSessions` reads through the door. The answer
 * moves on purpose, so the proof is not «equal to old»: the old body is pasted whole below
 * (`oldReadSessions`, as held in slice 3c), and with `inPlace` its two reads only are put in
 * the session's order (the lines marked `// Q-609`, the order written in SQL, not with the
 * code's `placed`); on random sessions of two people, their rows rewritten so the heap's order
 * is not the place's, 60 random argument sets give the same answer, unsorted, never more
 * statements than the old. A hand case: sets stored out of place get the rests of their place
 * order. These copies live for this step only (the change's step 5).
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogValues,
  entries,
  entryValues,
  trainingSets,
} from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { priceSession } from "../energy/day";
import { readSessions, type EnergyRows } from "../energy/read";
import { CARDIO_MET, sessionCost } from "../engines/expenditure";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, type Seeded } from "../verbs/property";
import { entryRows } from "./rows";
import { FIRST, SPAN, seedTraining } from "./seed";

const n = (v: string | null | undefined) => (v == null ? null : Number(v));

async function oldDoneWithValues(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
) {
  const { entries: rows } = await entryRows(db, owner, {
    types: typeof kind === "string" ? [kind] : kind,
    frame: { from, to },
    fields,
    plain: fields,
    only: { status: ["done"] },
    columns: ["id", "kind", "day", "startAt", "endAt", "confidence", "values", "plain"],
  });
  return rows.map(({ values, plain, ...r }) => {
    const m = new Map<string, Value>();
    for (const [field, num] of Object.entries(values))
      m.set(field, { entryId: r.id, field, num, text: null, bool: null });
    for (const [field, v] of Object.entries(plain))
      m.set(field, {
        entryId: r.id,
        field,
        num: null,
        text: typeof v === "string" ? v : null,
        bool: typeof v === "boolean" ? v : null,
      });
    return { ...r, values: m };
  });
}
type Value = {
  entryId: string;
  field: string;
  num: string | null;
  text: string | null;
  bool: boolean | null;
};

async function oldReadSessions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  inPlace = false,
): Promise<EnergyRows["sessions"]> {
  const sessions = await oldDoneWithValues(
    db,
    owner,
    "session",
    ["durationMin"],
    from,
    to,
  );
  if (sessions.length === 0) return [];
  const childQuery = db
    .select({ id: entries.id, parentId: entries.parentId, itemId: entries.itemId })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        inArray(
          entries.parentId,
          sessions.map((s) => s.id),
        ),
      ),
    );
  // Q-609: by the stored place, else the order added (after the placed; ties by id)
  const children = inPlace
    ? await childQuery.orderBy(
        sql`coalesce((select v.num from entry_values v where v.entry_id = "entries"."id"
          and v.user_id = "entries"."user_id" and v.field = 'position'),
          1000 + row_number() over (order by "entries"."created_at", "entries"."id"))`,
        entries.createdAt,
        entries.id,
      )
    : await childQuery;
  const itemIds = [...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : [])))];
  const setQuery = db
    .select({
      entryId: trainingSets.entryId,
      reps: trainingSets.reps,
      loadKg: trainingSets.loadKg,
      rir: trainingSets.rir,
      warmup: trainingSets.warmup,
      durationS: trainingSets.durationS,
      distanceM: trainingSets.distanceM,
      inclinePct: trainingSets.inclinePct,
      startedAt: trainingSets.startedAt,
      endedAt: trainingSets.endedAt,
    })
    .from(trainingSets)
    .where(
      and(
        ownedBy(trainingSets, owner),
        inArray(
          trainingSets.entryId,
          children.map((c) => c.id),
        ),
      ),
    );
  const [sets, patterns] = await Promise.all([
    children.length
      ? // Q-609: by their place
        inPlace
        ? setQuery.orderBy(trainingSets.position)
        : setQuery
      : [],
    itemIds.length
      ? db
          .select({
            itemId: catalogValues.itemId,
            field: catalogValues.field,
            text: catalogValues.text,
          })
          .from(catalogValues)
          .where(
            and(
              ownedBy(catalogValues, owner),
              inArray(catalogValues.field, ["pattern", "kind"]),
              inArray(catalogValues.itemId, itemIds),
            ),
          )
      : [],
  ]);
  const valueOf = (field: string) =>
    new Map(patterns.filter((p) => p.field === field).map((p) => [p.itemId, p.text]));
  const patternOf = valueOf("pattern");
  const kindOf = valueOf("kind");
  return sessions.map((s) => {
    const span =
      s.startAt && s.endAt ? (s.endAt.getTime() - s.startAt.getTime()) / 60_000 : null;
    return {
      id: s.id,
      day: s.day,
      minutes: n(s.values.get("durationMin")?.num) ?? span,
      start: s.startAt,
      end: s.endAt,
      exercises: children
        .filter((c) => c.parentId === s.id)
        .map((c) => {
          const pattern = (c.itemId && patternOf.get(c.itemId)) || null;
          const timed = sets
            .filter((x) => x.entryId === c.id && !x.warmup)
            .reduce((a, x) => a + (x.durationS ?? 0), 0);
          const own = sets.filter((x) => x.entryId === c.id && !x.warmup);
          const metres = own.reduce((a, x) => a + (n(x.distanceM) ?? 0), 0);
          const incline = own.map((x) => n(x.inclinePct)).find((x) => x != null);
          return {
            pattern,
            cardio:
              (c.itemId !== null && kindOf.get(c.itemId) === "cardio") ||
              (pattern !== null && pattern in CARDIO_MET),
            cardioMin: timed > 0 ? timed / 60 : null,
            cardioM: metres > 0 ? metres : null,
            inclinePct: incline ?? null,
            sets: sets
              .filter((x) => x.entryId === c.id && !x.warmup && (x.reps ?? 0) > 0)
              .map((x) => ({
                reps: x.reps!,
                kg: Number(x.loadKg ?? 0),
                rir: x.rir,
                start: x.startedAt?.getTime() ?? null,
                end: x.endedAt?.getTime() ?? null,
              })),
          };
        }),
    };
  });
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

describe("Q-609 (a): a session's sets in the session's own order, through the door (PAT-114, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: { owner: Owner; ids: Set<string> }[] = [];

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
      ["a@example.invalid", 44],
      ["b@example.invalid", 9],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const { ids } = await seedTraining(db, owner, seeded(k), 200);
      people.push({ owner, ids });
    }
    // a rewritten row goes to the heap's end: about half the sets and exercises, so the
    // database's own order is not their place (as on his data, 4 Dec)
    await db.execute(sql`update training_sets set reps = reps where md5(id::text) < '8'`);
    await db.execute(
      sql`update entries set kind = kind where kind = 'session_exercise' and md5(id::text) < '8'`,
    );
  }, 300_000);
  afterAll(() => close());

  const frame = (r: Seeded) => {
    const from = addDays(FIRST, r.int(-5, SPAN));
    return { from, to: addDays(from, r.int(0, 30)) };
  };

  it("equals the old body with its sets and exercises put in place, unsorted", async () => {
    const r = seeded(5);
    let answered = 0;
    let heapApart = 0;
    for (let i = 0; i < 60; i++) {
      const { from, to } = frame(r);
      for (const [p, { owner, ids: mine }] of people.entries()) {
        statements = 0;
        const now = await readSessions(db, owner, from, to);
        const nowCount = statements;
        statements = 0;
        const heap = await oldReadSessions(db, owner, from, to);
        expect(nowCount, "statements never up").toBeLessThanOrEqual(statements);
        expect(now).toEqual(await oldReadSessions(db, owner, from, to, true));
        const other = people[1 - p]!.ids;
        expect(now.every((s) => mine.has(s.id) && !other.has(s.id))).toBe(true);
        if (now.some((s) => s.exercises.some((e) => e.sets.length > 1))) answered += 1;
        if (JSON.stringify(now) !== JSON.stringify(heap)) heapApart += 1;
      }
    }
    expect(answered).toBeGreaterThan(60);
    // the heap's order is really another: the case the answer moves for
    expect(heapApart).toBeGreaterThan(20);
  });

  it("a hand case: sets stored out of place get the rests of their place order", async () => {
    const owner = people[1]!.owner;
    const day: IsoDate = "2027-02-01";
    const t0 = Date.parse(`${day}T10:00:00Z`);
    const at = (s: number) => new Date(t0 + s * 1000);
    const [bench] = await db
      .insert(catalogItems)
      .values({ userId: owner.id, catalog: "exercise", name: "Panca Q-609" })
      .returning({ id: catalogItems.id });
    await db.insert(catalogValues).values({
      userId: owner.id,
      itemId: bench!.id,
      field: "pattern",
      text: "horizontal_push",
    });
    const [session] = await db
      .insert(entries)
      .values({ userId: owner.id, kind: "session", day, status: "done" })
      .returning({ id: entries.id });
    const exercise = async (position: number, createdAt: Date) => {
      const [e] = await db
        .insert(entries)
        .values({
          userId: owner.id,
          kind: "session_exercise",
          day,
          status: "done",
          parentId: session!.id,
          itemId: bench!.id,
          createdAt,
        })
        .returning({ id: entries.id });
      await db.insert(entryValues).values({
        userId: owner.id,
        entryId: e!.id,
        field: "position",
        num: String(position),
      });
      return e!.id;
    };
    // A is added first but placed second; B's sets are stored 2, 0, 1
    const a = await exercise(1, at(-60));
    const b = await exercise(0, at(-30));
    const set = (entryId: string, position: number, from: number) =>
      db.insert(trainingSets).values({
        userId: owner.id,
        entryId,
        position,
        done: true,
        reps: 10,
        loadKg: "60",
        startedAt: at(from),
        endedAt: at(from + 60),
      });
    await set(a, 0, 540);
    await set(b, 2, 360);
    await set(b, 0, 0);
    await set(b, 1, 180);

    const [now] = await readSessions(db, owner, day, day);
    // the heap's order as his data had it, made by hand: with no ORDER BY the database
    // promises none, and this test was red by luck (W-250)
    const [inB, inA] = now!.exercises;
    const [b0, b1, b2] = inB!.sets;
    const heap = { ...now!, exercises: [inA!, { ...inB!, sets: [b2!, b0!, b1!] }] };
    // in place: B 0–60, 180–240, 360–420 s, then A 540–600 s
    expect(
      now!.exercises.flatMap((e) => e.sets.map((x) => (x.start! - t0) / 1000)),
    ).toEqual([0, 180, 360, 540]);
    const rests = (s: EnergyRows["sessions"][number]) =>
      sessionCost({
        sets: s.exercises.flatMap((e) =>
          e.sets.map((x) => ({
            exercise: "horizontal_push",
            cls: "upperCompound" as const,
            reps: x.reps,
            kg: x.kg,
            start: x.start!,
            end: x.end!,
          })),
        ),
        bodyKg: 80,
        bmr: 1800,
        novelty: 0,
      }).restMin;
    // three rests of 2 min in place; the heap's A, B2, B0, B1 has one (60 → 180 s)
    expect(rests(now!)).toBe(6);
    expect(rests(heap)).toBe(2);
    // and the cost moves with them
    const body = { kg: 80, bmr: 1800 };
    expect(priceSession(now!, body).prior.low).toBeGreaterThan(
      priceSession(heap, body).prior.low,
    );
  });
});
