/**
 * Slice 3b of change 2026-12-19-read-door (PAT-114, MOD-56, DT-10, DT-30; floors.md 5): four
 * reads over a frame of days take the door's rows (`read/rows.ts` `entryRows`), each answering
 * what its old body answered. Each old body is pasted whole below as it was before the slice
 * (`old…`); on random voci of two people, 60 random argument sets a read give equal answers,
 * sorted by their JSON text where the old SQL had no `ORDER BY` (so another person's row
 * would show: the old bodies are owned);
 * never more statements than the old. A difference is reported, never tolerated. These copies
 * live for this step only (the change's step 5).
 */
import { and, eq, gte, ilike, inArray, isNull, lte, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { entries, entryLines, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { QualityEntry } from "../engines/quality";
import { totalByDay } from "../engines/signals";
import { addDays, localParts, type DayClock, type IsoDate } from "../engines/time";
import { readNumberFields, readSpans } from "../goals/read";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { EATEN_KINDS, kindRegistry } from "../kinds";
import { readQualityEntries } from "../quality/read";
import { readCreatineLines, type CreatineLine } from "../training/context";
import { seeded, type Seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries } from "./seed";

const CREATINE_DAYS = 28;

// ── the old bodies, whole, as before slice 3b ───────────────────────────────────────────────
async function oldReadNumberFields(
  db: Db,
  owner: Owner,
  kind: string,
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<Record<string, { day: IsoDate; n: number }[]>> {
  const rows = await db
    .select({
      day: entries.day,
      field: entryValues.field,
      num: entryValues.num,
      at: entries.startAt,
    })
    .from(entries)
    .innerJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.userId, entries.userId)),
    )
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
        inArray(entryValues.field, [...fields]),
      ),
    );
  const fieldsOf = kindRegistry().get(kind).fields;
  return Object.fromEntries(
    fields.map((field) => {
      const read = rows.flatMap((r) =>
        r.field !== field || r.num === null
          ? []
          : [{ day: r.day, n: Number(r.num), at: r.at?.getTime() ?? null }],
      );
      const bare = ({ day, n }: (typeof read)[number]) => ({ day, n });
      // a running total's readings (steps, BD-40) are one number a day: never one row each
      const running = fieldsOf.some((f) => f.key === field && f.running);
      return [field, (running ? totalByDay(read) : read).map(bare)];
    }),
  );
}

async function oldReadSpans(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<{ day: IsoDate; start: Date; end: Date }[]> {
  const rows = await db
    .select({ day: entries.day, startAt: entries.startAt, endAt: entries.endAt })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, typeof kind === "string" ? [kind] : [...kind]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    )
    .orderBy(entries.day);
  return rows.flatMap((r) =>
    r.startAt && r.endAt ? [{ day: r.day, start: r.startAt, end: r.endAt }] : [],
  );
}

async function oldReadQualityEntries(
  db: Db,
  owner: Owner,
  kind: string,
  field: string | null,
  from: IsoDate,
  to: IsoDate,
  timeZone: string,
): Promise<QualityEntry[]> {
  const where = and(
    ownedBy(entries, owner),
    eq(entries.kind, kind),
    eq(entries.status, "done"),
    isNull(entries.deletedAt),
    isNull(entries.parentId),
    gte(entries.day, from),
    lte(entries.day, to),
  );
  const minute = (d: Date | null) => (d ? localParts(d, timeZone).minute : undefined);
  if (field === null) {
    const rows = await db
      .select({
        id: entries.id,
        day: entries.day,
        at: entries.startAt,
        conf: entries.confidence,
      })
      .from(entries)
      .where(where);
    return rows.map((r) => ({
      id: r.id,
      day: r.day,
      minute: minute(r.at),
      value: 1,
      estimated: Number(r.conf) < 1,
    }));
  }
  const rows = await db
    .select({
      id: entries.id,
      day: entries.day,
      at: entries.startAt,
      conf: entries.confidence,
      num: entryValues.num,
    })
    .from(entries)
    .innerJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.userId, entries.userId)),
    )
    .where(and(where, eq(entryValues.field, field)));
  return rows.flatMap((r) =>
    r.num === null
      ? []
      : [
          {
            id: r.id,
            day: r.day,
            minute: minute(r.at),
            value: Number(r.num),
            estimated: Number(r.conf) < 1,
          },
        ],
  );
}

function oldReadCreatineLines(
  db: Db,
  owner: Owner,
  day: IsoDate,
): Promise<CreatineLine[]> {
  return db
    .select({
      day: entries.day,
      // as eaten, × the porzioni (2 Jan)
      quantity: sql<string>`(${entryLines.quantity} * coalesce(${entryValues.num}, 1))::float8::text`,
      unit: entryLines.unit,
    })
    .from(entryLines)
    .innerJoin(entries, eq(entryLines.entryId, entries.id))
    .leftJoin(
      entryValues,
      and(eq(entryValues.entryId, entries.id), eq(entryValues.field, "servings")),
    )
    .where(
      and(
        ownedBy(entries, owner),
        inArray(entries.kind, [...EATEN_KINDS]),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        gte(entries.day, addDays(day, -(CREATINE_DAYS - 1))),
        lte(entries.day, day),
        ilike(entryLines.name, "%creatin%"),
      ),
    );
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

/** Sorted by their JSON text: the old SQL gave its rows in the heap's order. */
const sorted = <T>(xs: readonly T[]) =>
  [...xs].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
const byField = (x: Record<string, { day: IsoDate; n: number }[]>) =>
  Object.fromEntries(Object.entries(x).map(([f, xs]) => [f, sorted(xs)]));

describe("slice 3b: four reads through the door answer as before (PAT-114, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: Owner[] = [];
  const TYPES = ["meal", "intake", "water", "weigh_in", "steps", "sleep", "nap"];
  const FIELDS = ["servings", "ml", "weightKg", "waistCm", "steps"];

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
      ["a@example.invalid", 41],
      ["b@example.invalid", 5],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await seedEntries(db, owner, seeded(n), 220);
      people.push(owner);
    }
  }, 180_000);
  afterAll(() => close());

  const some = <T>(r: Seeded, xs: readonly T[]) => xs.filter(() => r.next() < 0.4);
  const frame = (r: Seeded) => {
    const from = addDays(FIRST, r.int(-5, SPAN));
    return { from, to: addDays(from, r.int(0, 30)) };
  };
  const clock = (r: Seeded): DayClock => ({
    timeZone: r.pick(["Europe/Rome", "UTC", "America/New_York"]),
    boundaryMin: r.pick([0, 0, 240]),
  });

  /** Each person's answer now and before, the statements counted; the old bodies read through
   * `ownedBy`, so an equal answer holds no other person's row (DT-30). */
  async function both<T>(
    run: (owner: Owner) => Promise<{ now: T; old: () => Promise<T> }>,
  ): Promise<void> {
    for (const owner of people) {
      statements = 0;
      const got = await run(owner);
      const nowCount = statements;
      statements = 0;
      const was = await got.old();
      expect(nowCount, "statements never up").toBeLessThanOrEqual(statements);
      expect(got.now).toEqual(was);
      if (JSON.stringify(was).length > 4) answered += 1;
    }
  }
  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(60));

  it("readNumberFields (and readNumbers, which composes it)", async () => {
    const r = seeded(1);
    for (let i = 0; i < 60; i++) {
      const kind = r.pick(["weigh_in", "steps", "water", "meal", "intake"]);
      const fields = [r.pick(FIELDS), ...some(r, FIELDS)];
      const { from, to } = frame(r);
      await both(async (o) => ({
        now: byField(await readNumberFields(db, o, kind, fields, from, to)),
        old: async () =>
          byField(await oldReadNumberFields(db, o, kind, fields, from, to)),
      }));
    }
  });

  it("readSpans", async () => {
    const r = seeded(2);
    for (let i = 0; i < 60; i++) {
      const kind = r.pick<string | string[]>(["sleep", "nap", ["sleep", "nap"], "meal"]);
      const { from, to } = frame(r);
      await both(async (o) => ({
        now: sorted(await readSpans(db, o, kind, from, to)),
        old: async () => sorted(await oldReadSpans(db, o, kind, from, to)),
      }));
    }
  });

  it("readQualityEntries", async () => {
    const r = seeded(3);
    for (let i = 0; i < 60; i++) {
      const kind = r.pick(TYPES);
      // mostly a field the kind holds, so most answers are not empty
      const own =
        { water: "ml", weigh_in: "weightKg", steps: "steps" }[kind] ?? "servings";
      const field = r.pick([null, own, own, own, r.pick(FIELDS)]);
      const { from, to } = frame(r);
      const zone = clock(r).timeZone;
      await both(async (o) => ({
        now: sorted(await readQualityEntries(db, o, kind, field, from, to, zone)),
        old: async () =>
          sorted(await oldReadQualityEntries(db, o, kind, field, from, to, zone)),
      }));
    }
  });

  it("readCreatineLines", async () => {
    const r = seeded(6);
    for (let i = 0; i < 60; i++) {
      const day = addDays(FIRST, r.int(0, SPAN + CREATINE_DAYS));
      await both(async (o) => ({
        now: sorted(await readCreatineLines(db, o, day)),
        old: async () => sorted(await oldReadCreatineLines(db, o, day)),
      }));
    }
  });
});
