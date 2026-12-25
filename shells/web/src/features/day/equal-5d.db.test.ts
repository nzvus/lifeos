/**
 * Slice 5d of change 2026-12-19-read-door (PAT-114, MOD-56, PRD-31, DT-30; Q-602 (a); floors.md
 * 5): «Come valutiamo» reads its frames once.
 * - «Con quali dati» (`quality-section.tsx`) read its four kinds — weigh-ins, steps, nights,
 *   meals — one request each over one frame (`readQualityEntries`), now one request for the four
 *   (`readQualityKinds`: the types together, the fields' union read only for the kinds that ask
 *   a field, each ask's rows filtered back to its kind).
 * - The page's subject (`latestSubject`) read its week (`loadDays`) and the sleep pieces before
 *   it (`readSpans`) apart, now in the week's one request (`loadDaysAnd` with `also`, as
 *   `readWaterWeek` does; `spansOf`, `readSpans`' pure half).
 *
 * The old bodies are pasted whole below as they were before the slice (977540db):
 * `readQualityEntries`, `loadDays` and `readSpans` (its pure half moved out). On random voci of two people (`seedEntries`,
 * `seedTraining`, and voci the seed does not write: a type of his own, children of a meal or a
 * night (some of a voce in the trash), a weigh-in
 * with only its waist, steps and weigh-ins holding each other's field), 60 random argument sets
 * give equal answers **unsorted** (every list in the door's day · start · id), never more
 * statements than the old (one for the four), his rows only (counted from the tables). The
 * callers that take by order, named and compared: E9's `quality` (sorted by day and minute, a
 * tie kept in the read's order), `dayOf`'s `.find` by id, and the subject's `[...days].reverse()`
 * with `sleepOfDay` on each day's items and nights. A difference is reported, never tolerated.
 * This copy lives for this step only (the change's step 5).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { saveSettings } from "@lifeos/core/account/settings";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import {
  composeDay,
  loadDaysAnd,
  readClock,
  readDays,
  type ClockRead,
  type Day,
} from "@lifeos/core/day";
import { quality, type QualityEntry } from "@lifeos/core/engines/quality";
import {
  addDays,
  localParts,
  type DayClock,
  type IsoDate,
} from "@lifeos/core/engines/time";
import { readSpans, SLEEP_KINDS, spansOf } from "@lifeos/core/goals";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { readQualityKinds, type QualityAsk } from "@lifeos/core/quality/read";
import { entryRows } from "@lifeos/core/read/rows";
import { FIRST, SPAN, seedEntries, seedTraining } from "@lifeos/core/read/seed";
import { seeded } from "@lifeos/core/verbs/property";
import { sleepOfDay } from "./score";

// ── the old bodies, whole, as before slice 5d (977540db) ────────────────────────────────────
async function oldReadQualityEntries(
  db: Db,
  owner: Owner,
  kind: string,
  field: string | null,
  from: IsoDate,
  to: IsoDate,
  timeZone: string,
): Promise<QualityEntry[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: [kind],
    frame: { from, to },
    fields: field === null ? [] : [field],
    only: { status: ["done"], top: true },
    columns: ["id", "day", "startAt", "confidence", "values"],
  });
  return rows.flatMap((r) => {
    // with a field, only the entries that hold it; with none, its presence (1)
    const value = field === null ? "1" : r.values[field];
    return value === undefined
      ? []
      : [
          {
            id: r.id,
            day: r.day,
            minute: r.startAt ? localParts(r.startAt, timeZone).minute : undefined,
            value: Number(value),
            estimated: Number(r.confidence) < 1,
          },
        ];
  });
}

/** Every day of a range composed, from one set of queries (`readDays`). */
async function oldLoadDays(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
): Promise<Day[]> {
  const all = await readDays(db, owner, from, to, known);
  const registry = kindRegistry(all[0]?.userKinds ?? []);
  return all.map((rows) => composeDay(rows, registry));
}
/** Done intervals of one kind or several, from `from` to `to`, start and end only (sleep pieces). */
async function oldReadSpans(
  db: Db,
  owner: Owner,
  kind: string | readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<{ day: IsoDate; start: Date; end: Date }[]> {
  const { entries: rows } = await entryRows(db, owner, {
    types: typeof kind === "string" ? [kind] : kind,
    frame: { from, to },
    fields: [],
    only: { status: ["done"] },
    columns: ["day", "startAt", "endAt"],
  });
  return rows.flatMap((r) =>
    r.startAt && r.endAt ? [{ day: r.day, start: r.startAt, end: r.endAt }] : [],
  );
}
// ── end of the old bodies ───────────────────────────────────────────────────────────────────

/** The page's four asks, and others a request may hold: a field a kind lacks, a kind twice. */
const ASKS: QualityAsk[] = [
  { kind: "weigh_in", field: "weightKg" },
  { kind: "steps", field: "steps" },
  { kind: "sleep", field: null },
  { kind: "meal", field: null },
  { kind: "weigh_in", field: "waistCm" },
  { kind: "weigh_in", field: null },
  { kind: "steps", field: "weightKg" },
  { kind: "nap", field: null },
  { kind: "water", field: "ml" },
  { kind: "intake", field: null },
];

describe("slice 5d: «Come valutiamo» reads its frames once and answers as before (PAT-114, PRD-31)", () => {
  let db: Db;
  let statements = 0;
  let raw: (text: string, params: unknown[]) => Promise<{ rows: unknown[] }>;
  let close: () => Promise<void>;
  const people: { owner: Owner; known: ClockRead & { clock: DayClock } }[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    raw = (text, params) => query(text, params) as never;
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n, zone] of [
      ["a@example.invalid", 61, "Europe/Rome"],
      ["b@example.invalid", 62, "America/New_York"],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await saveSettings(db, owner, {
        birthYear: null,
        heightCm: null,
        timeZone: zone,
        sex: null,
        foods: new Map(),
        boundaryMin: 240,
      } as never);
      await seedEntries(db, owner, seeded(n), 300);
      await seedTraining(db, owner, seeded(n + 1), 40);
      const r = seeded(n + 2);
      // what the seed does not write: a voce under another (never a voce of the day), a
      // weigh-in with only its waist, steps and weigh-ins holding each other's field
      const top = (await raw(
        `select id, kind, day::text as day from entries where user_id = $1 and parent_id is null
           and kind in ('meal', 'sleep') order by deleted_at is null, day, kind, start_at, id limit 30`,
        [owner.id],
      )) as { rows: { id: string; kind: string; day: string }[] };
      for (const p of top.rows) {
        const [e] = await db
          .insert(s.entries)
          .values({
            userId: owner.id,
            kind: r.pick(["meal", "sleep", "weigh_in", "steps"]),
            day: p.day,
            status: "done",
            parentId: p.id,
            startAt: new Date(`${p.day}T10:00:00Z`),
            endAt: new Date(`${p.day}T11:00:00Z`),
          })
          .returning({ id: s.entries.id });
        await db
          .insert(s.entryValues)
          .values({ userId: owner.id, entryId: e!.id, field: "weightKg", num: "70" });
      }
      // a type of his own (a tracker of the sleep family): the days compose it by his registry
      await db.insert(s.kinds).values({
        userId: owner.id,
        key: "riposo",
        name: "Riposo",
        domain: "sleep",
        shape: "interval",
        definition: { family: "sleep", fields: [] },
      });
      const q = seeded(n + 3);
      for (let i = 0; i < 30; i++) {
        const day = addDays(FIRST, q.int(0, SPAN - 1));
        const start = new Date(`${day}T1${q.int(2, 6)}:00:00Z`);
        await db.insert(s.entries).values({
          userId: owner.id,
          kind: "riposo",
          day,
          status: "done",
          startAt: start,
          endAt: new Date(start.getTime() + q.int(10, 90) * 60_000),
        });
      }
      for (let i = 0; i < 40; i++) {
        const kind = r.pick(["weigh_in", "steps"]);
        const day = addDays(FIRST, r.int(0, SPAN - 1));
        const [e] = await db
          .insert(s.entries)
          .values({
            userId: owner.id,
            kind,
            day,
            status: r.pick(["done", "done", "planned"]),
            // some at one minute: a tie E9's sort keeps in the read's order
            startAt: r.next() < 0.5 ? new Date(`${day}T08:00:00Z`) : null,
            confidence: r.pick(["1", "0.5"]),
          })
          .returning({ id: s.entries.id });
        const field =
          kind === "weigh_in"
            ? r.pick(["waistCm", "steps"])
            : r.pick(["weightKg", "onFeetH"]);
        await db
          .insert(s.entryValues)
          .values({ userId: owner.id, entryId: e!.id, field, num: String(r.int(1, 99)) });
      }
      people.push({ owner, known: await readClock(db, owner) });
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(40));

  /** His done live top voci of `kind` from…to (holding `field` when one is asked), counted
   * from the tables. */
  const his = async (
    owner: Owner,
    kind: string,
    field: string | null,
    from: IsoDate,
    to: IsoDate,
  ) => {
    const { rows } = await raw(
      `select count(*)::int as n from entries e
       where e.user_id = $1 and e.kind = $2 and e.status = 'done' and e.deleted_at is null
         and e.parent_id is null and e.day >= $3 and e.day <= $4
         and ($5::text is null or exists (select 1 from entry_values v where v.entry_id = e.id
           and v.user_id = $1 and v.field = $5 and v.num is not null))`,
      [owner.id, kind, from, to, field],
    );
    return (rows[0] as { n: number }).n;
  };

  it("readQualityKinds: each ask equal unsorted, one statement, his rows only, E9 equal", async () => {
    const r = seeded(63);
    const seen = { page: 0, valued: 0, presence: 0, twice: 0, tie: 0, child: 0 };
    // no ask, no read
    statements = 0;
    expect(await readQualityKinds(db, people[0]!.owner, [], FIRST, FIRST, "UTC")).toEqual(
      [],
    );
    expect(statements).toBe(0);
    for (let i = 0; i < 60; i++) {
      // the page's four on a third of the sets; else a random handful, in any order
      const asks =
        i % 3 === 0
          ? ASKS.slice(0, 4)
          : ASKS.filter(() => r.next() < 0.4).sort(() => r.next() - 0.5);
      if (i % 3 === 0) seen.page += 1;
      if (new Set(asks.map((a) => a.kind)).size < asks.length) seen.twice += 1;
      const to = addDays(FIRST, r.int(-3, SPAN + 3));
      const from = addDays(to, -r.int(0, 40));
      for (const { owner, known } of people) {
        const zone = known.clock.timeZone;
        statements = 0;
        const now = await readQualityKinds(db, owner, asks, from, to, zone);
        const nowCount = statements;
        statements = 0;
        const was = await Promise.all(
          asks.map((a) =>
            oldReadQualityEntries(db, owner, a.kind, a.field, from, to, zone),
          ),
        );
        expect(nowCount, "statements").toBe(asks.length === 0 ? 0 : 1);
        expect(nowCount).toBeLessThanOrEqual(statements);
        expect(now).toEqual(was);
        for (const [k, a] of asks.entries()) {
          const list = now[k]!;
          expect(list.length, `${a.kind} ${a.field} his rows`).toBe(
            await his(owner, a.kind, a.field, from, to),
          );
          // the callers by order: E9's report (sorted by day and minute) and `dayOf`'s find
          const window = { from, to };
          expect(quality({ entries: list, window, expected: () => true })).toEqual(
            quality({ entries: was[k]!, window, expected: () => true }),
          );
          for (const e of list)
            expect(list.find((x) => x.id === e.id)?.day).toBe(
              was[k]!.find((x) => x.id === e.id)?.day,
            );
          if (list.length > 0) seen[a.field === null ? "presence" : "valued"] += 1;
          const minutes = list.map((e) => e.day + ":" + e.minute);
          if (new Set(minutes).size < minutes.length) seen.tie += 1;
        }
        if (now.some((l) => l.length > 0)) answered += 1;
      }
    }
    // a child voce is in the old read's frame and never answered: met on most sets
    const { rows } = await raw(
      `select count(*)::int as n from entries where parent_id is not null
         and kind in ('meal', 'sleep', 'weigh_in', 'steps')`,
      [],
    );
    seen.child = (rows[0] as { n: number }).n;
    // and a child of a voce in the trash, which the door leaves out of the nights
    const gone = await raw(
      `select count(*)::int as n from entries c join entries p on p.id = c.parent_id
         where p.deleted_at is not null and c.kind in ('sleep', 'nap')`,
      [],
    );
    expect(
      (gone.rows[0] as { n: number }).n,
      "children of a trashed voce",
    ).toBeGreaterThan(3);
    if (process.env.SEEN) console.log("quality seen", seen);
    for (const [part, n] of Object.entries(seen)) expect(n, part).toBeGreaterThan(5);
  });

  it("the subject's week and sleep pieces in one request: equal unsorted, sleepOfDay equal", async () => {
    const r = seeded(64);
    const seen = { nights: 0, alone: 0, slept: 0 };
    for (let i = 0; i < 60; i++) {
      const today = addDays(FIRST, r.int(-3, SPAN + 3));
      const from = addDays(today, -6);
      // the sleep model asks the pieces; the weigh-in and water models the days alone
      const nights = r.next() < 0.7;
      for (const { owner, known } of people) {
        statements = 0;
        const read = await loadDaysAnd(
          db,
          owner,
          from,
          today,
          known,
          nights
            ? {
                types: SLEEP_KINDS,
                from: addDays(from, -8),
                to: addDays(today, 1),
                status: ["done"],
              }
            : undefined,
        );
        const nowNights = nights ? spansOf(read.also) : [];
        const nowCount = statements;
        statements = 0;
        const [days, wasNights] = await Promise.all([
          oldLoadDays(db, owner, from, today, known),
          nights
            ? oldReadSpans(db, owner, SLEEP_KINDS, addDays(from, -8), addDays(today, 1))
            : Promise.resolve([]),
        ]);
        expect(nowCount, "statements").toBe(statements - (nights ? 1 : 0));
        expect(read.days).toEqual(days);
        expect(nowNights).toEqual(wasNights);
        if (!nights) expect(read.also).toEqual([]);
        // the caller by order: the days from the last, each scored with the nights
        for (const [k, d] of [...read.days].reverse().entries()) {
          const old = [...days].reverse()[k]!;
          const ctx = (n: typeof nowNights) => ({
            date: d.day,
            clock: known.clock,
            nights: n,
            sex: null,
            foods: new Map(),
            now: null,
          });
          const a = sleepOfDay([...d.timed, ...d.untimed], ctx(nowNights));
          expect(a).toEqual(sleepOfDay([...old.timed, ...old.untimed], ctx(wasNights)));
          if (a.night) seen.slept += 1;
        }
        // his rows only: every piece's day his, counted from the tables
        if (nights) {
          const { rows } = await raw(
            // live as the door reads it: neither it nor its parent in the trash
            `select count(*)::int as n from entries e where e.user_id = $1
               and e.kind in ('sleep', 'nap') and e.status = 'done' and e.deleted_at is null
               and e.start_at is not null and e.end_at is not null
               and e.day >= $2 and e.day <= $3 and not exists (select 1 from entries p
                 where p.id = e.parent_id and p.deleted_at is not null)`,
            [owner.id, addDays(from, -8), addDays(today, 1)],
          );
          expect(nowNights.length, "his pieces").toBe((rows[0] as { n: number }).n);
          if (nowNights.length > 0) seen.nights += 1;
        } else seen.alone += 1;
        if (read.days.some((d) => d.timed.length + d.untimed.length > 0)) answered += 1;
      }
    }
    if (process.env.SEEN) console.log("subject seen", seen);
    for (const [part, n] of Object.entries(seen)) expect(n, part).toBeGreaterThan(5);
  });

  it("readSpans (its pure half moved out to spansOf) answers as before", async () => {
    const r = seeded(65);
    for (let i = 0; i < 60; i++) {
      const kinds = ["sleep", "nap", "riposo", "meal"].filter(() => r.next() < 0.6);
      const kind = kinds.length === 1 && r.next() < 0.5 ? kinds[0]! : kinds;
      const from = addDays(FIRST, r.int(-10, SPAN));
      const to = addDays(from, r.int(0, 20));
      for (const { owner } of people) {
        statements = 0;
        const now = await readSpans(db, owner, kind, from, to);
        expect(statements).toBe(1);
        expect(now).toEqual(await oldReadSpans(db, owner, kind, from, to));
        if (now.length > 0) answered += 1;
      }
    }
  });
});
