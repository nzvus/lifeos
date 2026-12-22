/**
 * Slice 5g of change 2026-12-19-read-door, Q-617 (a) (PAT-114, DT-63, Q-606 (a), Q-607 (a);
 * floors.md 5): a session's history before it (A) and with it (B, `judgedWith`) from one read.
 * `readHistoryRows` reads a session's rows once — its exercises from its day −120 to its day,
 * the day included when it is done (a planned one has no B) — and the pure `historyOf` makes
 * A (`except` the session, to its day) and B (none left out, to the day +1).
 *
 * The old bodies are pasted whole below as before the slice (e2566c20 = 56650b83's
 * `readTrainingHistory`, `sessionViewsOf`, `judgedWith`, `setOf`, `adviser`). On random sessions
 * of two people (`seedTraining`, plus the edges: two sessions on one day, one at the day −120 and
 * one a day before it, a child on another day than its session, a skipped exercise with sets,
 * children added at the same instant with no place), 60 argument sets give A and B equal —
 * `byExercise` and `past` in order, `sessions` as a set (its one reader, `learnTiming`, takes
 * medians) — with 12 statements → 6 for a done session whose two reads both met a session, none
 * with no exercise, his rows only (counted from the tables); `readTrainingHistory` (the add's,
 * the Library's and the gym page's) equal to its old body; and `readSessionViews` whole (kept,
 * `verify` on) equal to its old body on every day of both people. A difference is reported,
 * never tolerated. This copy lives for this step only (the change's step 7).
 */
import { and, eq, gte, inArray, isNull, lt, ne } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as sc from "@lifeos/core/db/schema";
import {
  catalogValues,
  entries,
  entryValues,
  trainingSets,
} from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { loadDays, readClock, type DayItem } from "@lifeos/core/day";
import { score, SESSION, usualBand, type Score } from "@lifeos/core/engines/judgements";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import {
  constancy,
  learnTiming,
  pairSides,
  sessionCuts,
  sessionParts,
  type Rack,
} from "@lifeos/core/engines/training";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { FIRST, SPAN, seedTraining } from "@lifeos/core/read/seed";
import {
  adviseExercise,
  HISTORY_DAYS,
  hardSetsBefore,
  historyOf,
  placed,
  readExercises,
  readHistoryRows,
  readMuscleDays,
  readTrainingHistory,
  readWeekWork,
  type HistorySession,
  type HistorySet,
  type TrainingHistory,
} from "@lifeos/core/training";
import type { ProposedSet } from "@lifeos/core/training/plan";
import { bestE1rm } from "@lifeos/core/training/log";
import type { WeightBook } from "@lifeos/core/account/weights";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { doneSetsOf, pausesOf, type SetPart } from "@/features/training/done-set";
import { exerciseTrend } from "@/features/training/exercise-trend";
import { secondsLeft } from "@/features/training/gym-control";
import { rackOf, sessionBox, stepOf } from "@/features/training/present";
import { sessionCube } from "@/features/training/session-cube";
import {
  drawnAsCube,
  drawnAsRoutine,
  exerciseScores,
  muscleNow,
  pastProgressions,
  readSessionViews,
  scoredExercise,
  sessionTrend,
  type SessionView,
} from "@/features/training/session-score";

type Row = {
  id: string;
  parentId: string;
  itemId: string;
  day: IsoDate;
  position: number;
};

// ── the old bodies, whole, as before slice 5g (e2566c20) ────────────────────────────────────
async function oldReadTrainingHistory(
  db: Db,
  owner: Owner,
  exerciseIds: readonly string[],
  /** The session left out (the one being judged); null: none (the Library's scores). */
  except: string | null,
  day: IsoDate,
): Promise<TrainingHistory> {
  const empty: TrainingHistory = { byExercise: new Map(), sessions: [], past: new Map() };
  if (exerciseIds.length === 0) return empty;
  const since = addDays(day, -HISTORY_DAYS);
  const mine = await db
    .select({ parentId: entries.parentId })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        inArray(entries.itemId, [...new Set(exerciseIds)]),
        ...(except ? [ne(entries.parentId, except)] : []),
        gte(entries.day, since),
        lt(entries.day, day),
      ),
    );
  const sessionIds = [...new Set(mine.flatMap((m) => (m.parentId ? [m.parentId] : [])))];
  if (sessionIds.length === 0) return empty;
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
  const [positions, sets, groups, parents] = await Promise.all([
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
      .select({ itemId: catalogValues.itemId, text: catalogValues.text })
      .from(catalogValues)
      .where(
        and(
          ownedBy(catalogValues, owner),
          inArray(catalogValues.itemId, [
            ...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : []))),
          ]),
          eq(catalogValues.field, "muscleGroups"),
        ),
      ),
    // each session's routine (its time chart, Q-182 (a))
    db
      .select({ id: entries.id, itemId: entries.itemId })
      .from(entries)
      .where(and(ownedBy(entries, owner), inArray(entries.id, sessionIds))),
  ]);
  const pos = new Map(positions.map((p) => [p.entryId, Number(p.num ?? 0)]));
  const rows: Row[] = placed(
    children.flatMap((c) =>
      c.parentId && c.itemId ? [{ ...c, parentId: c.parentId, itemId: c.itemId }] : [],
    ),
    (c) => pos.get(c.id),
  ).map((c) => ({
    id: c.id,
    parentId: c.parentId,
    itemId: c.itemId,
    day: c.day,
    position: c.position,
  }));
  // a pair sx · dx is one set, from sx's start to dx's end (TR-13)
  const rowsOf = new Map<string, typeof sets>();
  for (const s of sets) rowsOf.set(s.entryId, [...(rowsOf.get(s.entryId) ?? []), s]);
  const setsOf = new Map<string, HistorySet[]>();
  for (const [entryId, own] of rowsOf)
    setsOf.set(
      entryId,
      pairSides(own).map((s) => ({
        reps: s.reps,
        loadKg: s.loadKg,
        rir: s.rir,
        warmup: s.warmup,
        side: s.side ?? null,
        durationS: s.durationS,
        startedAt: s.startedAt?.getTime() ?? null,
        endedAt: s.endedAt?.getTime() ?? null,
      })),
    );
  const work = new Map(
    rows.map((r) => [r.id, (setsOf.get(r.id) ?? []).filter((s) => !s.warmup).length]),
  );
  const muscles = new Map(
    groups.map((g) => [
      g.itemId,
      (g.text ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ]),
  );
  const before = hardSetsBefore(rows, work, muscles);
  // Each exercise's place among those done (with sets) in its session.
  const place = new Map<string, number>();
  for (const sid of new Set(rows.map((r) => r.parentId)))
    rows
      .filter((r) => r.parentId === sid && (setsOf.get(r.id)?.length ?? 0) > 0)
      .sort((a, b) => a.position - b.position)
      .forEach((r, i) => place.set(r.id, i));
  const byExercise = new Map<string, HistorySession[]>();
  const wanted = new Set(exerciseIds);
  for (const r of [...rows].sort((a, b) => a.day.localeCompare(b.day))) {
    const own = setsOf.get(r.id) ?? [];
    if (!wanted.has(r.itemId) || own.length === 0) continue;
    byExercise.set(r.itemId, [
      ...(byExercise.get(r.itemId) ?? []),
      {
        day: r.day,
        sessionId: r.parentId,
        before: before.get(r.id) ?? 0,
        place: place.get(r.id) ?? 0,
        sets: own,
      },
    ]);
  }
  const sessions = sessionIds.map((sid) =>
    rows
      .filter((r) => r.parentId === sid)
      .sort((a, b) => a.position - b.position)
      .map((r) => setsOf.get(r.id) ?? []),
  );
  const routineOf = new Map(parents.map((x) => [x.id, x.itemId]));
  const past = new Map<string, { day: IsoDate; routine: string | null; work: number }>();
  for (const r of rows) {
    const was = past.get(r.parentId);
    past.set(r.parentId, {
      day: r.day as IsoDate,
      routine: routineOf.get(r.parentId) ?? null,
      work: (was?.work ?? 0) + (work.get(r.id) ?? 0),
    });
  }
  return { byExercise, sessions, past };
}

/** What the gym proposes for an exercise from its sessions before (E6), as every reader asks. */
const oldAdviser =
  (
    byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
    timing: ReturnType<typeof learnTiming>,
    rack: Rack | null,
  ) =>
  (id: string | undefined, h: readonly HistorySession[]) => {
    const e = id ? byId.get(id) : undefined;
    return adviseExercise({
      pattern: e?.pattern ?? null,
      unilateral: e?.unilateral ?? false,
      step: stepOf(e?.name ?? "", e, h, rack),
      history: h,
      timing,
      settings: { restS: e?.restS ?? undefined, setupS: e?.setupS ?? undefined },
    });
  };

async function oldSessionViewsOf(
  db: Db,
  owner: Owner,
  done: readonly (DayItem & { day: string })[],
  { weights, rack }: { weights: WeightBook; rack: Rack | null },
): Promise<Map<string, SessionView>> {
  const out = new Map<string, SessionView>();
  const catalog = await readExercises(db, owner);
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const muscles = new Map(catalog.map((e) => [e.id, e.muscles]));
  const weeks = new Map<string, Awaited<ReturnType<typeof readWeekWork>>>();
  for (const s of done) {
    const ids = s.children.flatMap((c) => (c.item ? [c.item.id] : []));
    const history = await oldReadTrainingHistory(db, owner, ids, s.id, s.day);
    const timing = learnTiming(history.sessions);
    const muscleOf = await readMuscleDays(db, owner, s.day as IsoDate, catalog);
    const readiness = Number(s.values["readiness"] ?? 0) || null;
    const tired = readiness !== null && readiness <= 2;
    // Every exercise, as the gym counts them (a skipped one lowers the volume).
    const proposed: ProposedSet[][] = [];
    const advise = oldAdviser(byId, timing, rack);
    // each exercise as the gym's clock counts it: the time a routine of the day will take
    const todo: Parameters<typeof secondsLeft>[0][number][] = [];
    const scored = s.children.map((c) => {
      const a = advise(
        c.item?.id,
        c.item ? (history.byExercise.get(c.item.id) ?? []) : [],
      );
      const made = scoredExercise(c, a, tired);
      proposed.push(a.proposed);
      todo.push({
        skipped: c.status === "skipped",
        proposed: made.proposed,
        done: c.sets,
        restS: made.scored.restS,
      });
      // Costanza (Q-176 (a)): its past days and this one.
      const days = c.item
        ? [...(history.byExercise.get(c.item.id) ?? []).map((h) => h.day), s.day]
        : [];
      return {
        ...made.scored,
        constancy: c.item ? constancy(days, s.day, muscleNow(c, s.day, muscleOf)) : null,
      };
    });
    const sc: Score = score(
      SESSION,
      sessionParts(scored),
      weights["session"],
      undefined,
      sessionCuts(scored),
    );
    const plain = sessionBox(sc, null, [], true).score;
    // His usual progressione as the bracket over its bar, from four past sessions up (PRD-22).
    const band = usualBand(pastProgressions(history.byExercise, advise));
    const box =
      plain && band
        ? {
            ...plain,
            parts: plain.parts.map((p) =>
              p.key === "progression" ? { ...p, refBand: band } : p,
            ),
          }
        : plain;
    if (!weeks.has(s.day)) weeks.set(s.day, await readWeekWork(db, owner, s.day));
    out.set(s.id, {
      score: drawnAsRoutine(s) ? null : (box ?? null),
      cube: sessionCube(s, history, muscles, weeks.get(s.day)!, s.day, proposed),
      serie: oldSetOf(
        s,
        history,
        byId,
        rack,
        advise,
        // a finished one's charts as the gym draws them: its exercises's sessions with this one,
        // each judged (`readExerciseJudged`'s way, one read of its own exercises)
        s.status === "done"
          ? await oldJudgedWith(db, owner, s, byId, rack, weights, muscleOf)
          : null,
      ),
      pauses: pausesOf(timing),
      // its routine's sessions over time, from the same read (Q-182 (a))
      minutes: drawnAsRoutine(s) ? Math.round(secondsLeft(todo, timing) / 60) : null,
      trend: sessionTrend(history, s.item?.id ?? null, advise, muscleOf, weights, {
        day: s.day,
        work: s.children.reduce((n, c) => n + c.sets.filter((t) => !t.warmup).length, 0),
        voto: box?.value ?? null,
      }),
    });
  }
  return out;
}

/** A session's exercises over time with it, each session judged: the gym card's time chart. */
async function oldJudgedWith(
  db: Db,
  owner: Owner,
  s: DayItem & { day: string },
  byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
  rack: Rack | null,
  weights: WeightBook,
  muscleOf: Awaited<ReturnType<typeof readMuscleDays>>,
) {
  const ids = s.children.flatMap((c) => (c.item ? [c.item.id] : []));
  const h = await oldReadTrainingHistory(
    db,
    owner,
    ids,
    null,
    addDays(s.day as IsoDate, 1),
  );
  return {
    history: h,
    voti: exerciseScores(
      h.byExercise,
      oldAdviser(byId, learnTiming(h.sessions), rack),
      muscleOf,
      weights,
    ),
  };
}

function oldSetOf(
  s: DayItem,
  history: TrainingHistory,
  byId: ReadonlyMap<string, Awaited<ReturnType<typeof readExercises>>[number]>,
  rack: Rack | null,
  advise: ReturnType<typeof oldAdviser>,
  judged: Awaited<ReturnType<typeof oldJudgedWith>> | null,
): Record<string, SetPart> {
  const done = doneSetsOf(s.children);
  return Object.fromEntries(
    s.children.map((c, k) => {
      const id = c.item?.id ?? "";
      const work = c.sets.filter((t) => !t.warmup && t.loadKg !== null);
      const kg = Math.max(0, ...work.map((t) => Number(t.loadKg)));
      const step =
        kg > 0
          ? stepOf(c.item?.name ?? "", byId.get(id), history.byExercise.get(id), rack)(kg)
          : 1;
      const perDb = c.sets.some((t) => t.loadEntry === "per_dumbbell");
      const e = byId.get(id);
      const pairs = rackOf(c.item?.name ?? "", e, rack);
      const h = history.byExercise.get(id) ?? [];
      const a = advise(c.item?.id, h);
      return [
        id + ":" + k,
        {
          entryId: c.id,
          of: {
            ...(e?.pattern ? { pattern: e.pattern } : {}),
            ...(e?.equipment ? { equipment: e.equipment } : {}),
          },
          unilateral: e?.unilateral ?? false,
          skipped: c.status === "skipped",
          // its time chart as the gym's card draws it: with this session, each score
          trend: exerciseTrend(
            (judged?.history.byExercise.get(id) ?? h).map((x) => {
              const sets = x.sets.filter((t) => !t.warmup);
              return { day: x.day, sessionId: x.sessionId, sets, best: bestE1rm(sets) };
            }),
            new Map(
              (judged?.voti.get(id) ?? []).map((x) => [
                x.sessionId,
                x.score.value ?? null,
              ]),
            ),
          ),
          restS: a.afterPairS ?? a.restS,
          stepKg: step / (perDb ? 2 : 1),
          ...(pairs ? { rack: pairs } : {}),
          sets: done[k]!,
        },
      ];
    }),
  );
}

// ── the edges the random sessions miss ─────────────────────────────────────────────────────
/** The day whose −120 holds a session (A's first day, outside B's). */
const EDGE: IsoDate = "2026-12-20";

async function seedEdges(db: Db, who: Owner, exercises: string[], routines: string[]) {
  const ids = new Set<string>();
  const t0 = (day: IsoDate) => Date.parse(`${day}T09:00:00Z`);
  const session = async (day: IsoDate, status: "done" | "planned", ended = true) => {
    const [row] = await db
      .insert(sc.entries)
      .values({
        userId: who.id,
        kind: "session",
        day,
        status,
        itemId: routines[0]!,
        startAt: new Date(t0(day)),
        endAt: ended ? new Date(t0(day) + 3_600_000) : null,
      })
      .returning({ id: sc.entries.id });
    ids.add(row!.id);
    return row!.id;
  };
  const child = async (
    parentId: string,
    day: IsoDate,
    itemId: string,
    more: { status?: "done" | "skipped"; createdAt?: Date; position?: number } = {},
  ) => {
    const [row] = await db
      .insert(sc.entries)
      .values({
        userId: who.id,
        kind: "session_exercise",
        day,
        status: more.status ?? "done",
        parentId,
        itemId,
        ...(more.createdAt ? { createdAt: more.createdAt } : {}),
      })
      .returning({ id: sc.entries.id });
    ids.add(row!.id);
    if (more.position !== undefined)
      await db.insert(sc.entryValues).values({
        userId: who.id,
        entryId: row!.id,
        field: "position",
        num: String(more.position),
      });
    for (let p = 0; p < 3; p++)
      await db.insert(sc.trainingSets).values({
        userId: who.id,
        entryId: row!.id,
        position: p,
        done: true,
        warmup: p === 0,
        reps: 8 + p,
        loadKg: String(40 + 5 * p),
        rir: p,
        startedAt: new Date(t0(day) + p * 180_000),
        endedAt: new Date(t0(day) + p * 180_000 + 45_000),
      });
  };
  const [bench, squat, , , trazioni] = exercises as [
    string,
    string,
    string,
    string,
    string,
  ];
  // two sessions on one day, twice
  for (const day of [EDGE, addDays(EDGE, -1)])
    for (let k = 0; k < 2; k++) {
      const s = await session(day, "done");
      await child(s, day, bench, { position: 0 });
      await child(s, day, squat, { position: 1 });
    }
  // one at the day −120 (A's first day, not B's) and one a day before it (neither)
  for (const day of [addDays(EDGE, -HISTORY_DAYS), addDays(EDGE, -HISTORY_DAYS - 1)]) {
    const s = await session(day, "done");
    await child(s, day, bench);
  }
  // a child on another day than its session, before and after it
  {
    const s = await session(addDays(EDGE, -10), "done");
    await child(s, addDays(EDGE, -11), squat);
    await child(s, addDays(EDGE, -10), squat); // so its day's A meets it only through `except`
    await child(s, addDays(EDGE, -9), bench);
    await child(s, addDays(EDGE, -10), trazioni);
  }
  // a skipped exercise that holds sets
  {
    const s = await session(addDays(EDGE, -3), "done");
    await child(s, addDays(EDGE, -3), bench, { status: "skipped" });
    await child(s, addDays(EDGE, -3), squat);
  }
  // added at the same instant, no place: the order by id
  {
    const s = await session(addDays(EDGE, -2), "done");
    const at = new Date(t0(addDays(EDGE, -2)));
    for (const x of [bench, squat, trazioni])
      await child(s, addDays(EDGE, -2), x, { createdAt: at });
  }
  // in progress on the day (begun, not ended): no B
  {
    const s = await session(addDays(EDGE, 1), "planned", false);
    await child(s, addDays(EDGE, 1), bench, { position: 0 });
  }
  return ids;
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

type Person = {
  owner: Owner;
  ids: Set<string>;
  exercises: string[];
  sessions: { id: string; day: IsoDate }[];
};

async function people(db: Db): Promise<Person[]> {
  const out: Person[] = [];
  for (const [email, k] of [
    ["a@example.invalid", 61],
    ["b@example.invalid", 8],
  ] as const) {
    const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
    const { ids, exercises, routines } = await seedTraining(db, owner, seeded(k), 160);
    for (const id of await seedEdges(db, owner, exercises, routines)) ids.add(id);
    const sessions = await db
      .select({ id: entries.id, day: entries.day })
      .from(entries)
      .where(and(ownedBy(entries, owner), eq(entries.kind, "session")));
    out.push({
      owner,
      ids,
      exercises,
      sessions: sessions as { id: string; day: IsoDate }[],
    });
  }
  return out;
}

const ordered = (h: TrainingHistory) => ({
  byExercise: [...h.byExercise],
  past: [...h.past],
  sessions: h.sessions.map((x) => JSON.stringify(x)).sort(),
});

describe("Q-617 (a): a session's two history reads as one (PAT-114, DT-63)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  let them: Person[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    them = await people(db);
  }, 600_000);
  afterAll(() => close());

  const argumentSet = (r: Seeded, p: Person, other: Person) => {
    const day: IsoDate = r.pick([
      EDGE,
      addDays(EDGE, -1),
      addDays(EDGE, 1),
      addDays(EDGE, -2),
      addDays(EDGE, -10),
      addDays(FIRST, r.int(-5, SPAN + 5)),
      addDays(FIRST, r.int(-5, SPAN + 5)),
      addDays(FIRST, r.int(-5, SPAN + 5)),
    ]);
    const onDay = p.sessions.filter((s) => s.day === day);
    const except = r.pick([
      ...onDay.map((s) => s.id),
      ...onDay.map((s) => s.id),
      r.pick(p.sessions).id,
      null,
    ]);
    const some = p.exercises.filter(() => r.next() < 0.6);
    const ids = r.pick([
      p.exercises,
      some,
      some,
      [],
      [...some, r.pick(other.exercises)],
      [...some, ...some],
    ]);
    return { day, except, ids, done: r.next() < 0.7 };
  };

  it("A and B from one read equal the two old reads, 12 → 6 statements", async () => {
    const r = seeded(617);
    const met = { twelve: 0, a: 0, b: 0, none: 0, edge: 0, bOnly: 0 };
    for (let i = 0; i < 60; i++)
      for (const [k, p] of them.entries()) {
        const other = them[1 - k]!;
        const { day, except, ids, done } = argumentSet(r, p, other);
        const where = `set ${i}, person ${k}, ${day}, ${except ?? "none"}, ${ids.length} ids, ${done}`;
        statements = 0;
        const oldA = await oldReadTrainingHistory(db, p.owner, ids, except, day);
        const oldB = done
          ? await oldReadTrainingHistory(db, p.owner, ids, null, addDays(day, 1))
          : null;
        const old = statements;
        statements = 0;
        const rows = await readHistoryRows(
          db,
          p.owner,
          ids,
          addDays(day, -HISTORY_DAYS),
          done ? addDays(day, 1) : day,
        );
        const now = statements;
        const a = historyOf(rows, ids, except, day);
        const b = done ? historyOf(rows, ids, null, addDays(day, 1)) : null;
        expect(ordered(a), where).toEqual(ordered(oldA));
        if (oldB) expect(ordered(b!), where).toEqual(ordered(oldB));
        // the statements: none with no exercise, one when none was done, else six
        const expected = ids.length === 0 ? 0 : rows.uses.some((u) => u.parentId) ? 1 : 1;
        expect(now, where).toBe(expected);
        expect(now, where).toBeLessThanOrEqual(old);
        if (old === 12) {
          met.twelve += 1;
          expect(now, where).toBe(1);
        }
        if (ids.length === 0) met.none += 1;
        if (a.byExercise.size) met.a += 1;
        if (b?.byExercise.size) met.b += 1;
        if (b && b.past.size > a.past.size) met.bOnly += 1;
        if (day === EDGE) met.edge += 1;
        // his rows only, by the tables
        for (const h of [a, b ?? a])
          for (const id of h.past.keys()) {
            expect(p.ids.has(id), where).toBe(true);
            expect(other.ids.has(id), where).toBe(false);
          }
      }
    expect(met.twelve).toBeGreaterThan(20);
    expect(met.a).toBeGreaterThan(30);
    expect(met.b).toBeGreaterThan(30);
    expect(met.bOnly).toBeGreaterThan(5);
    expect(met.none).toBeGreaterThan(3);
    expect(met.edge).toBeGreaterThan(5);
  });

  it("readTrainingHistory equals its old body (the add, the Library, the gym page)", async () => {
    const r = seeded(17);
    let answered = 0;
    for (let i = 0; i < 60; i++)
      for (const [k, p] of them.entries()) {
        const { day, except, ids } = argumentSet(r, p, them[1 - k]!);
        const now = await readTrainingHistory(db, p.owner, ids, except, day);
        const old = await oldReadTrainingHistory(db, p.owner, ids, except, day);
        expect(ordered(now), `set ${i}, person ${k}`).toEqual(ordered(old));
        if (now.byExercise.size) answered += 1;
      }
    expect(answered).toBeGreaterThan(30);
  });

  it("the edge at the day −120: in A, not in B", async () => {
    const p = them[0]!;
    const ids = p.exercises;
    const rows = await readHistoryRows(
      db,
      p.owner,
      ids,
      addDays(EDGE, -HISTORY_DAYS),
      addDays(EDGE, 1),
    );
    const a = historyOf(rows, ids, null, EDGE);
    const b = historyOf(rows, ids, null, addDays(EDGE, 1));
    const first = addDays(EDGE, -HISTORY_DAYS);
    expect([...a.past.values()].some((x) => x.day === first)).toBe(true);
    expect([...b.past.values()].some((x) => x.day === first)).toBe(false);
    expect([...a.past.values()].some((x) => x.day < first)).toBe(false);
  });
});

describe("Q-617 (a): readSessionViews whole against its old body (verify on)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let them: Person[] = [];

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as never as Db;
    close = t.close;
    them = await people(db);
  }, 600_000);
  afterAll(() => close());

  it("every day of both people", async () => {
    const met = { days: 0, views: 0, scored: 0, judged: 0, routine: 0 };
    for (const p of them) {
      const known = await readClock(db, p.owner);
      const days = await loadDays(
        db,
        p.owner,
        addDays(EDGE, -HISTORY_DAYS - 2),
        addDays(EDGE, 2),
      );
      for (const d of days) {
        const items = [...d.timed, ...d.untimed].map((i) => ({ ...i, day: d.day }));
        const done = items.filter((s) => drawnAsCube(s) || drawnAsRoutine(s));
        if (done.length === 0) continue;
        const now = await readSessionViews(db, p.owner, items, known);
        const old = await oldSessionViewsOf(db, p.owner, done, known);
        expect([...now], d.day).toEqual([...old]);
        met.days += 1;
        met.views += now.size;
        for (const [id, v] of now) {
          if (v.score) met.scored += 1;
          if (v.minutes !== null) met.routine += 1;
          const s = done.find((x) => x.id === id)!;
          if (s.status === "done" && Object.values(v.serie).some((x) => x.trend))
            met.judged += 1;
        }
      }
    }
    expect(met.days).toBeGreaterThan(20);
    expect(met.scored).toBeGreaterThan(20);
    expect(met.judged).toBeGreaterThan(10);
    expect(met.routine).toBeGreaterThan(0);
  }, 600_000);
});
