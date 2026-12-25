/**
 * Slice 5a of change 2026-12-19-read-door (PAT-114, MOD-56, MOD-61, DT-10, DT-30; Q-602 (a);
 * floors.md 5): `readEnergyRows` asks the door in fewer requests — the meals and intakes in one,
 * the weigh-ins, steps, trips, sleeps and the sessions with their exercises and sets in another
 * (`also` for the night after `to`, `for` so each part reads only its own) — each part filtered
 * back to its types, its fields and its end day, the maths unchanged. Its old body is pasted
 * whole below as it was before the slice (`old…`, bdbfe30f); on random voci of two people, 60
 * random argument sets give equal answers **unsorted** (every old part already came in the door's
 * day · start · id, Q-608 (a); the callers that take one by order: `weekEnergy`'s
 * `[...weighIns].reverse().find` (`energy/week.ts:76`), `readPricedDay`'s day), never more
 * statements than the old, his rows only. A difference is reported, never tolerated. This copy
 * lives for this step only (the change's step 5).
 */
import { and, eq, gte, lte } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { decisions, settings } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEnergyRows, type EnergyRows } from "../energy/read";
import { CARDIO_MET } from "../engines/expenditure";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { EATEN_KINDS } from "../kinds";
import { placed } from "../training/history";
import { seeded } from "../verbs/property";
import { entryRows } from "./rows";
import { FIRST, SPAN, seedEntries, seedTraining } from "./seed";

// ── the old body, whole, as before slice 5a (bdbfe30f) ──────────────────────────────────────
const n = (v: string | null | undefined) => (v == null ? null : Number(v));
const STEPS = "steps";
/** The steps kind: its burn is the day's, keyed by the kind (BD-40). */
export const isStepsKind = (key: string) => key === STEPS;
const TRIP = "trip";
const SLEEPS = ["sleep", "nap"] as const;
/**
 * The done entries of a kind (or of several, in one read) in the range, with the values of the
 * fields asked: the door's rows (`read/rows.ts`, PAT-114; slice 3c), one statement.
 */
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

const MEAL_FIELDS = ["kcal", "protein", "carbs", "fat"] as const;

async function oldReadMeals(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["meals"]> {
  // An «assunzione» (coffee, creatine) counts with the meals (capture.md §4).
  const { entries: meals } = await entryRows(db, owner, {
    types: EATEN_KINDS,
    frame: { from, to },
    fields: ["servings"],
    only: { status: ["done"] },
    lines: { fields: MEAL_FIELDS, columns: ["quantity", "values"] },
    columns: ["day", "startAt", "confidence", "values", "lines"],
  });
  return meals.map((m) => {
    // per 100 g, by line and field; a meal's total by field, null where no line has it
    const total = new Map<string, number>();
    for (const l of m.lines)
      for (const f of MEAL_FIELDS) {
        const v = l.values[f];
        if (v === undefined) continue;
        total.set(f, (total.get(f) ?? 0) + (Number(v) * Number(l.quantity)) / 100);
      }
    const servings = n(m.values["servings"]) ?? 1;
    const of = (f: (typeof MEAL_FIELDS)[number]) => {
      const v = total.get(f);
      return v === undefined ? null : v * servings;
    };
    return {
      day: m.day,
      kcal: of("kcal") ?? 0,
      // A meal typed as an estimate (v1's «stima»: confidence 0.6), not weighed.
      estimated: Number(m.confidence) < 1,
      at: m.startAt,
      protein: of("protein"),
      carbs: of("carbs"),
      fat: of("fat"),
    };
  });
}
/** A set's keys a session's cost reads (`priceSession`): its effort, its clock, its cardio. */
const SESSION_SET_KEYS = [
  "warmup",
  "reps",
  "loadKg",
  "rir",
  "durationS",
  "distanceM",
  "inclinePct",
  "startedAt",
  "endedAt",
] as const;

/**
 * The done sessions of the range, each its exercises (any day and status) and their sets, in
 * the session's own order (Q-609 (a)): sets by their place, exercises by `placed`'s rule (as
 * `readTrainingHistory`) — `sessionCost` counts the rests between one set and the next. The
 * door's rows (`read/rows.ts`, PAT-114), one statement.
 */
async function oldReadSessions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["sessions"]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: ["session"],
    children: ["session_exercise"],
    frame: { from, to },
    fields: ["durationMin", "position"],
    only: { status: ["done"] },
    sets: SESSION_SET_KEYS,
    things: ["pattern", "kind"],
    columns: [
      "id",
      "day",
      "startAt",
      "endAt",
      "parentId",
      "itemId",
      "createdAt",
      "values",
      "sets",
      "things",
    ],
  });
  // a session has no parent; its exercises have it
  const kids = placed(
    rows.filter((r) => r.parentId !== null),
    (c) => n(c.values["position"]) ?? undefined,
  );
  const exercisesOf = new Map<string, typeof kids>();
  for (const c of kids)
    exercisesOf.set(c.parentId!, [...(exercisesOf.get(c.parentId!) ?? []), c]);
  return rows
    .filter((s) => s.parentId === null)
    .map((s) => {
      const span =
        s.startAt && s.endAt ? (s.endAt.getTime() - s.startAt.getTime()) / 60_000 : null;
      return {
        id: s.id,
        day: s.day,
        minutes: n(s.values["durationMin"]) ?? span,
        start: s.startAt,
        end: s.endAt,
        exercises: (exercisesOf.get(s.id) ?? [])
          .sort((a, b) => a.position - b.position)
          .map((c) => {
            const pattern = c.things["pattern"] || null;
            const own = c.sets.filter((x) => !x.warmup);
            const timed = own.reduce((a, x) => a + (x.durationS ?? 0), 0);
            const metres = own.reduce((a, x) => a + (n(x.distanceM) ?? 0), 0);
            const incline = own.map((x) => n(x.inclinePct)).find((x) => x != null);
            return {
              pattern,
              cardio:
                c.things["kind"] === "cardio" ||
                (pattern !== null && pattern in CARDIO_MET),
              cardioMin: timed > 0 ? timed / 60 : null,
              cardioM: metres > 0 ? metres : null,
              inclinePct: incline ?? null,
              sets: own
                .filter((x) => (x.reps ?? 0) > 0)
                .map((x) => ({
                  reps: x.reps!,
                  kg: Number(x.loadKg ?? 0),
                  rir: x.rir ?? null,
                  start: x.startedAt?.getTime() ?? null,
                  end: x.endedAt?.getTime() ?? null,
                })),
            };
          }),
      };
    });
}
async function oldReadEnergyRows(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows> {
  const [meals, closed, weighIns, moved, sessions, profile] = await Promise.all([
    oldReadMeals(db, owner, from, to),
    db
      .select({ day: decisions.day, payload: decisions.payload })
      .from(decisions)
      .where(
        and(
          ownedBy(decisions, owner),
          eq(decisions.kind, "day_closed"),
          gte(decisions.day, from),
          lte(decisions.day, to),
        ),
      ),
    oldDoneWithValues(
      db,
      owner,
      "weigh_in",
      ["weightKg", "fasted", "afterToilet", "afterTraining"],
      from,
      to,
    ),
    // steps, tragitti and sleep in one read (PRD-31: the page's reads have a ceiling); the
    // night after `to` is filed on the next day
    oldDoneWithValues(
      db,
      owner,
      [STEPS, TRIP, ...SLEEPS],
      ["steps", "level", "onFeetH", "mode", "walkingM"],
      from,
      addDays(to, 1),
    ),
    oldReadSessions(db, owner, from, to),
    db
      .select({
        sex: settings.sex,
        birthYear: settings.birthYear,
        heightCm: settings.heightCm,
      })
      .from(settings)
      .where(ownedBy(settings, owner))
      .limit(1),
  ]);
  const p = profile[0];
  const steps = moved.filter((m) => m.kind === STEPS && m.day <= to);
  const trips = moved.filter((m) => m.kind === TRIP && m.day <= to);
  const sleeps = moved.filter((m) => (SLEEPS as readonly string[]).includes(m.kind));
  return {
    meals,
    closed: closed.filter((c) => !isPartial(c.payload)).map((c) => c.day),
    partial: closed.filter((c) => isPartial(c.payload)).map((c) => c.day),
    weighIns: weighIns.flatMap((w) => {
      const kg = n(w.values.get("weightKg")?.num);
      return kg === null
        ? []
        : [
            {
              day: w.day,
              at: w.startAt,
              kg,
              fasted: w.values.get("fasted")?.bool ?? null,
              afterToilet: w.values.get("afterToilet")?.bool ?? null,
              afterTraining: w.values.get("afterTraining")?.bool ?? null,
            },
          ];
    }),
    steps: steps.map((s) => ({
      day: s.day,
      steps: n(s.values.get("steps")?.num),
      level: s.values.get("level")?.text ?? null,
      onFeetH: n(s.values.get("onFeetH")?.num),
      at: s.startAt,
    })),
    trips: trips.map((t) => ({
      id: t.id,
      day: t.day,
      start: t.startAt,
      end: t.endAt,
      mode: t.values.get("mode")?.text ?? null,
      walkingM: n(t.values.get("walkingM")?.num),
    })),
    sleeps: sleeps.map((s) => ({ day: s.day, start: s.startAt, end: s.endAt })),
    sessions,
    profile:
      p && p.sex && p.birthYear && p.heightCm
        ? { sex: p.sex, birthYear: p.birthYear, heightCm: Number(p.heightCm) }
        : null,
  };
}

/** A closure's state (v1's «complete»/«partial»; none means complete). */
const isPartial = (p: unknown) =>
  typeof p === "object" && p !== null && (p as { state?: unknown }).state === "partial";

// ── the proof ───────────────────────────────────────────────────────────────────────────────

/** The rows as before the slice: without `atLeast`, new since (FD-06, W-56; tested in `energy/ensure.test.ts`). */
const asBefore = (x: EnergyRows): EnergyRows => ({
  ...x,
  meals: x.meals.map(({ atLeast: _, ...m }) => m),
});

describe("slice 5a: readEnergyRows in fewer requests answers as before (PAT-114, DT-30)", () => {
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
    for (const [email, n] of [
      ["a@example.invalid", 43],
      ["b@example.invalid", 8],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const ids = await seedEntries(db, owner, seeded(n), 120);
      for (const id of (await seedTraining(db, owner, seeded(n + 1), 160)).ids)
        ids.add(id);
      for (const day of [FIRST, addDays(FIRST, 9), addDays(FIRST, 20)])
        await db.insert(decisions).values({
          userId: owner.id,
          kind: "day_closed",
          day,
          payload: n === 43 && day === FIRST ? { state: "partial" } : {},
        });
      people.push({ owner, ids });
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something of every part: an empty answer proves nothing. */
  const seen = {
    meals: 0,
    weighIns: 0,
    steps: 0,
    trips: 0,
    sleeps: 0,
    sessions: 0,
    night: 0,
    sets: 0,
  };
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(60));

  // `for` (rows.ts): a column read only for some types is the same for those, empty for the
  // others, its type kept (a list `[]`, an object `{}`), one statement, his rows only
  it("entryRows' `for`: each part's columns on its own rows only", async () => {
    const r = seeded(52);
    const spec = {
      types: [...EATEN_KINDS, "weigh_in", "steps", "sleep", "session"],
      children: ["session_exercise"],
      fields: ["servings", "weightKg", "steps", "durationMin"],
      plain: ["fasted", "level"],
      lines: { fields: ["kcal"] },
      sets: ["reps", "loadKg"],
      things: ["pattern"],
      columns: ["id", "kind", "values", "plain", "lines", "sets", "things"],
    } as const;
    const empty = { values: {}, plain: {}, lines: [], sets: [], things: {} } as const;
    for (let i = 0; i < 60; i++) {
      const from = addDays(FIRST, r.int(-5, SPAN));
      const frame = { from, to: addDays(from, r.int(0, 30)) };
      const kinds = [
        "meal",
        "intake",
        "weigh_in",
        "steps",
        "sleep",
        "session",
        "session_exercise",
      ];
      const pick = () => kinds.filter(() => r.next() < 0.5);
      const parts = {
        values: pick(),
        plain: pick(),
        lines: pick(),
        sets: pick(),
        things: pick(),
      };
      for (const [k, { owner, ids: mine }] of people.entries()) {
        const { entries: whole } = await entryRows(db, owner, { ...spec, frame });
        statements = 0;
        const { entries: got } = await entryRows(db, owner, {
          ...spec,
          frame,
          for: parts,
        });
        expect(statements).toBe(1);
        expect(got).toEqual(
          whole.map((row) => ({
            ...row,
            ...Object.fromEntries(
              Object.entries(parts).map(([col, types]) => [
                col,
                types.includes(row.kind)
                  ? row[col as keyof typeof empty]
                  : empty[col as keyof typeof empty],
              ]),
            ),
          })),
        );
        const other = people[1 - k]!.ids;
        expect(got.every((row) => mine.has(row.id) && !other.has(row.id))).toBe(true);
        if (got.some((row) => row.sets.length > 0 || row.lines.length > 0)) answered += 1;
      }
    }
  });

  it("readEnergyRows: equal unsorted, statements never up, his rows only", async () => {
    const r = seeded(51);
    for (let i = 0; i < 60; i++) {
      const from = addDays(FIRST, r.int(-5, SPAN));
      const to = addDays(from, r.int(0, 30));
      for (const [k, { owner, ids: mine }] of people.entries()) {
        statements = 0;
        const now = await readEnergyRows(db, owner, from, to);
        const nowCount = statements;
        statements = 0;
        const was = await oldReadEnergyRows(db, owner, from, to);
        expect(nowCount, "statements never up").toBeLessThan(statements);
        expect(asBefore(now)).toEqual(was);
        const other = people[1 - k]!.ids;
        const answeredIds = [
          ...now.sessions.map((s) => s.id),
          ...(now.trips ?? []).map((t) => t.id),
        ];
        expect(answeredIds.every((id) => mine.has(id) && !other.has(id))).toBe(true);
        if (JSON.stringify(was).length > 40) answered += 1;
        const parts = ["meals", "weighIns", "steps", "sessions"] as const;
        for (const p of parts) if ((now[p] as unknown[]).length > 0) seen[p] += 1;
        if ((now.trips ?? []).length > 0) seen.trips += 1;
        if ((now.sleeps ?? []).length > 0) seen.sleeps += 1;
        if ((now.sleeps ?? []).some((s) => s.day > to)) seen.night += 1;
        if (now.sessions.some((s) => s.exercises.some((e) => e.sets.length > 0)))
          seen.sets += 1;
      }
    }
    for (const [part, n] of Object.entries(seen)) expect(n, part).toBeGreaterThan(10);
  });
});
