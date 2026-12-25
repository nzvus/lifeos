/**
 * Slice 3c of change 2026-12-19-read-door (PAT-114, MOD-56, DT-10, DT-30; floors.md 5): the
 * training and energy reads that move take the door's rows (`read/rows.ts` `entryRows`, its
 * `children`, `things`, sets by key): `doneWithValues` and `readMeals` (inside
 * `readEnergyRows`), `readWeekWork`, `weekCostsReader`'s planned sessions; `readSessions` keeps
 * its own reads but its sessions come through `doneWithValues`. Each old body is pasted whole
 * below as it was before the slice (`old…`); on random voci of two people, 60 random argument
 * sets a read give equal answers, never more statements than the old. The old SQL had no
 * `ORDER BY`: lists are compared sorted by their JSON text (each caller that reads an order is
 * named in tasks.md's «3c built»; the replay sample holds them). A difference is reported,
 * never tolerated. These copies live for this step only (the change's step 5).
 */
import { and, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import {
  catalogValues,
  decisions,
  entries,
  entryLines,
  entryValues,
  settings,
  trainingSets,
} from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { CostsOf } from "../day/targets";
import { weekCosts, weekCostsReader } from "../energy/costs";
import { readEnergyRows, readSessions, type EnergyRows } from "../energy/read";
import { lineValues } from "../entries/line-values";
import { CARDIO_MET } from "../engines/expenditure";
import { addDays, type IsoDate } from "../engines/time";
import { pairSides } from "../engines/training";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { EATEN_KINDS } from "../kinds";
import { readWeekWork } from "../training/history";
import { seeded, type Seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries, seedTraining } from "./seed";

const n = (v: string | null | undefined) => (v == null ? null : Number(v));
const STEPS = "steps";
const TRIP = "trip";
const SLEEPS = ["sleep", "nap"] as const;
const USUAL_DAYS = 28;

// ── the old bodies, whole, as before slice 3c ───────────────────────────────────────────────
async function oldDoneWithValues(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
) {
  const rows = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      day: entries.day,
      startAt: entries.startAt,
      endAt: entries.endAt,
      confidence: entries.confidence,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        typeof kind === "string"
          ? eq(entries.kind, kind)
          : inArray(entries.kind, [...kind]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    );
  const ids = rows.map((r) => r.id);
  const values = ids.length
    ? await db
        .select({
          entryId: entryValues.entryId,
          field: entryValues.field,
          num: entryValues.num,
          text: entryValues.text,
          bool: entryValues.bool,
        })
        .from(entryValues)
        .where(
          and(
            ownedBy(entryValues, owner),
            inArray(entryValues.entryId, ids),
            inArray(entryValues.field, [...fields]),
          ),
        )
    : [];
  const byEntry = new Map<string, Map<string, (typeof values)[number]>>();
  for (const v of values) {
    const m = byEntry.get(v.entryId) ?? new Map();
    m.set(v.field, v);
    byEntry.set(v.entryId, m);
  }
  return rows.map((r) => ({ ...r, values: byEntry.get(r.id) ?? new Map() }));
}

const MEAL_FIELDS = ["kcal", "protein", "carbs", "fat"] as const;

async function oldReadMeals(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
): Promise<EnergyRows["meals"]> {
  // An «assunzione» (coffee, creatine) counts with the meals (capture.md §4).
  const meals = (
    await Promise.all(
      EATEN_KINDS.map((k) => oldDoneWithValues(db, owner, k, ["servings"], from, to)),
    )
  ).flat();
  if (meals.length === 0) return [];
  const lines = await db
    .select({
      id: entryLines.id,
      entryId: entryLines.entryId,
      quantity: entryLines.quantity,
    })
    .from(entryLines)
    .where(
      and(
        ownedBy(entryLines, owner),
        inArray(
          entryLines.entryId,
          meals.map((m) => m.id),
        ),
      ),
    );
  const values = await lineValues(
    db,
    owner,
    lines.map((l) => l.id),
    MEAL_FIELDS,
  );
  // per 100 g, by line and field; a meal's total by field, null where no line has it
  const per100 = new Map(values.map((v) => [v.lineId + " " + v.field, Number(v.num)]));
  const total = new Map<string, number>();
  for (const l of lines)
    for (const f of MEAL_FIELDS) {
      const v = per100.get(l.id + " " + f);
      if (v === undefined) continue;
      const key = l.entryId + " " + f;
      total.set(key, (total.get(key) ?? 0) + (v * Number(l.quantity)) / 100);
    }
  return meals.map((m) => {
    const servings = n(m.values.get("servings")?.num) ?? 1;
    const of = (f: (typeof MEAL_FIELDS)[number]) => {
      const v = total.get(m.id + " " + f);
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

async function oldReadSessions(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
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
  const children = await db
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
  const itemIds = [...new Set(children.flatMap((c) => (c.itemId ? [c.itemId] : [])))];
  const [sets, patterns] = await Promise.all([
    children.length
      ? db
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
          )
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
    closed: closed.filter((c) => !oldIsPartial(c.payload)).map((c) => c.day),
    partial: closed.filter((c) => oldIsPartial(c.payload)).map((c) => c.day),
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
const oldIsPartial = (p: unknown) =>
  typeof p === "object" && p !== null && (p as { state?: unknown }).state === "partial";

/** Reads the weeks' sessions once (done with their sets, planned by day) and prices them. */
function oldWeekCostsReader(db: Db, owner: Owner, today: IsoDate): CostsOf {
  return async (weeks) => {
    if (weeks.length === 0) return [];
    const mondays = weeks.map((w) => w.day).sort();
    const first = mondays[0]!;
    const end = addDays(mondays.at(-1)!, 6);
    const [done, planned] = await Promise.all([
      readSessions(db, owner, addDays(first, -USUAL_DAYS), end),
      end < today
        ? []
        : db
            .select({ day: entries.day })
            .from(entries)
            .where(
              and(
                ownedBy(entries, owner),
                eq(entries.kind, "session"),
                eq(entries.status, "planned"),
                isNull(entries.deletedAt),
                gte(entries.day, today > first ? today : first),
                lte(entries.day, end),
              ),
            ),
    ]);
    const days = planned.map((p) => p.day as IsoDate);
    return weeks.map((w) => weekCosts(w, done, days, today));
  };
}

async function oldReadWeekWork(
  db: Db,
  owner: Owner,
  day: IsoDate,
  days = 7,
): Promise<{ exerciseId: string; sets: number }[]> {
  const kids = await db
    .select({ id: entries.id, itemId: entries.itemId, day: entries.day })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, "session_exercise"),
        isNull(entries.deletedAt),
        gte(entries.day, addDays(day, -27)),
        lte(entries.day, day),
      ),
    );
  if (kids.length === 0) return [];
  const sets = await db
    .select({
      entryId: trainingSets.entryId,
      position: trainingSets.position,
      side: trainingSets.side,
      warmup: trainingSets.warmup,
    })
    .from(trainingSets)
    .where(
      and(
        ownedBy(trainingSets, owner),
        inArray(
          trainingSets.entryId,
          kids.map((k) => k.id),
        ),
        eq(trainingSets.warmup, false),
        eq(trainingSets.done, true),
      ),
    );
  const from = addDays(day, -(days - 1));
  const out = new Map<string, number>();
  for (const k of kids) {
    if (!k.itemId) continue;
    // a pair sx · dx counts once (TR-13)
    const own = pairSides(sets.filter((s) => s.entryId === k.id)).length;
    const n = k.day >= from ? own : 0;
    if (n > 0 || own > 0) out.set(k.itemId, (out.get(k.itemId) ?? 0) + n);
  }
  return [...out].map(([exerciseId, n]) => ({ exerciseId, sets: n }));
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

/** Sorted by their JSON text, at every depth: the old SQL gave its rows in the heap's order. */
const sorted = (x: unknown): unknown =>
  Array.isArray(x)
    ? x.map(sorted).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    : x && typeof x === "object" && !(x instanceof Date)
      ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, sorted(v)]))
      : x;

/** The rows as before the slice: without `atLeast`, new since (FD-06, W-56; tested in `energy/ensure.test.ts`). */
const asBefore = (x: EnergyRows): EnergyRows => ({
  ...x,
  meals: x.meals.map(({ atLeast: _, ...m }) => m),
});

describe("slice 3c: the training and energy reads through the door answer as before (PAT-114, DT-30)", () => {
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

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(60));

  /** Each person's answer now and before, the statements counted; the old bodies read through
   * `ownedBy`, so an equal answer holds no other person's row (DT-30); the ids answered are his. */
  async function both<T>(
    run: (owner: Owner) => Promise<{ now: T; old: () => Promise<T> }>,
    ids: (x: T) => string[] = () => [],
  ): Promise<void> {
    for (const [i, { owner, ids: mine }] of people.entries()) {
      statements = 0;
      const got = await run(owner);
      const nowCount = statements;
      statements = 0;
      const was = await got.old();
      expect(nowCount, "statements never up").toBeLessThanOrEqual(statements);
      expect(sorted(got.now)).toEqual(sorted(was));
      const other = people[1 - i]!.ids;
      expect(ids(got.now).every((id) => mine.has(id) && !other.has(id))).toBe(true);
      if (JSON.stringify(was).length > 40) answered += 1;
    }
  }
  const frame = (r: Seeded) => {
    const from = addDays(FIRST, r.int(-5, SPAN));
    return { from, to: addDays(from, r.int(0, 30)) };
  };
  const energyIds = (x: EnergyRows) => [
    ...x.sessions.map((s) => s.id),
    ...(x.trips ?? []).map((t) => t.id),
  ];

  it("readEnergyRows (doneWithValues and readMeals inside it)", async () => {
    const r = seeded(1);
    for (let i = 0; i < 60; i++) {
      const { from, to } = frame(r);
      await both(
        async (o) => ({
          now: asBefore(await readEnergyRows(db, o, from, to)),
          old: () => oldReadEnergyRows(db, o, from, to),
        }),
        energyIds,
      );
    }
  });

  it("readSessions", async () => {
    const r = seeded(2);
    for (let i = 0; i < 60; i++) {
      const { from, to } = frame(r);
      await both(
        async (o) => ({
          now: await readSessions(db, o, from, to),
          old: () => oldReadSessions(db, o, from, to),
        }),
        (x) => x.map((s) => s.id),
      );
    }
  });

  // its body as it was names `readSessions`, tested above: this holds the planned select alone
  it("weekCostsReader (its planned sessions)", async () => {
    const r = seeded(3);
    for (let i = 0; i < 60; i++) {
      const today = addDays(FIRST, r.int(-3, SPAN + 3));
      const monday = addDays(FIRST, 7 * r.int(-1, 6) - 6);
      const weeks = Array.from({ length: r.int(0, 4) }, (_, k) => ({
        day: addDays(monday, 7 * k),
        payload: r.next() < 0.9 ? { trendKg: r.int(55, 95), bmr: r.int(1400, 2000) } : {},
      }));
      await both(async (o) => ({
        now: await weekCostsReader(db, o, today)(weeks),
        old: () => oldWeekCostsReader(db, o, today)(weeks),
      }));
    }
  });

  it("readWeekWork", async () => {
    const r = seeded(4);
    for (let i = 0; i < 60; i++) {
      const day = addDays(FIRST, r.int(0, SPAN + 7));
      const days = r.pick([7, 7, 3, 14]);
      await both(async (o) => ({
        now: await readWeekWork(db, o, day, days),
        old: () => oldReadWeekWork(db, o, day, days),
      }));
    }
  });
});
