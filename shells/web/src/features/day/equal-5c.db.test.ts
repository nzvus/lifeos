/**
 * Slice 5c of change 2026-12-19-read-door (PAT-114, MOD-56, PRD-31, DT-30; Q-602 (a); floors.md
 * 5): two composers read once inside themselves.
 * - `readTargetsFor` (the Elenco, the meal and voce pages) read his goal rows twice when its week
 *   was made on the visit — `ensureWeekTargets`' `weekGoal` and `readDayTargets` — now once,
 *   handed to both (`goalRows`, as `readRangeDecisions` takes them).
 * - `readEntryGrown` (Oggi's grown boxes: water, trip, steps, come stai) read one request per
 *   grown type, now one request for every type (`readNumbersByKind`), each type's list by
 *   `readNumberFields`' pure half (`numberFieldsOf`).
 *
 * The old bodies are pasted whole below as they were before the slice (65d73a2e): `readTargetsFor`,
 * `readEntryGrown`'s read and `readNumberFields` (its pure half moved out). On random voci of two
 * people (`seedEntries`, `seedTraining`, and trips, come stai and goals of each kind added), 60
 * random argument sets give equal answers **unsorted** (every list in the door's day · start · id),
 * never more statements than the old (fewer where the old read twice), his rows only (counted from
 * the tables). The caller that takes one by order, named and compared: `entryGrown`'s
 * `new Map(history.map(…))`, a day's last reading (`entry-grown.ts`). A difference is reported,
 * never tolerated. This copy lives for this step only (the change's step 5).
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { saveSettings } from "@lifeos/core/account/settings";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock, readDayTargets, type DayItem } from "@lifeos/core/day";
import {
  ensureWeekTargets,
  mondayOf,
  readTargetsFor,
  weekCostsReader,
} from "@lifeos/core/energy";
import { totalByDay } from "@lifeos/core/engines/signals";
import { addDays, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import {
  inForce,
  numberFieldsOf,
  readGoalRows,
  readNumberFields,
  readNumbersByKind,
  type Goal,
} from "@lifeos/core/goals";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { entryRows } from "@lifeos/core/read/rows";
import { FIRST, SPAN, seedEntries, seedTraining } from "@lifeos/core/read/seed";
import { seeded } from "@lifeos/core/verbs/property";
import { rowGrown } from "@/features/box/plan";
import { REACH_DAYS } from "./entry-grown";
import { readEntryGrown } from "./entry-grown-read";

// ── the old bodies, whole, as before slice 5c (65d73a2e) ────────────────────────────────────
async function oldReadNumberFields(
  db: Db,
  owner: Owner,
  kind: string,
  fields: readonly string[],
  from: IsoDate,
  to: IsoDate,
): Promise<Record<string, { day: IsoDate; n: number }[]>> {
  const { entries: rows } = await entryRows(db, owner, {
    types: [kind],
    frame: { from, to },
    fields,
    only: { status: ["done"] },
    columns: ["day", "startAt", "values"],
  });
  const fieldsOf = kindRegistry().get(kind).fields;
  return Object.fromEntries(
    fields.map((field) => {
      const read = rows.flatMap((r) =>
        r.values[field] === undefined
          ? []
          : [
              {
                day: r.day,
                n: Number(r.values[field]),
                at: r.startAt?.getTime() ?? null,
              },
            ],
      );
      const bare = ({ day, n }: (typeof read)[number]) => ({ day, n });
      // a running total's readings (steps, BD-40) are one number a day: never one row each
      const running = fieldsOf.some((f) => f.key === field && f.running);
      return [field, (running ? totalByDay(read) : read).map(bare)];
    }),
  );
}
const oldReadNumbers = async (
  db: Db,
  owner: Owner,
  kind: string,
  field: string,
  from: IsoDate,
  to: IsoDate,
) => (await oldReadNumberFields(db, owner, kind, [field], from, to))[field] ?? [];

async function oldReadEntryGrown(
  db: Db,
  owner: Owner,
  items: readonly DayItem[],
  goals: readonly Goal[] | null,
  date: IsoDate,
) {
  const grows = new Map(
    items.flatMap((i) => {
      const g = rowGrown(i.kind.key);
      return g ? [[i.kind.key, g.key] as const] : [];
    }),
  );
  const histories = new Map(
    await Promise.all(
      [...grows].map(
        async ([kind, field]) =>
          [
            kind,
            // a reach's chart looks back 90 days (one number a day)
            await oldReadNumbers(
              db,
              owner,
              kind,
              field,
              addDays(date, -(REACH_DAYS - 1)),
              date,
            ),
          ] as const,
      ),
    ),
  );
  // «at least» a day; a goal of its weekdays only says so (`progress/steps.ts`)
  const aim = (kind: string) => {
    const g = goals?.find(
      (x) => x.source === kind && x.target === "at_least" && x.value !== null,
    );
    return g ? { value: g.value!, weekdaysOnly: g.metric["days"] === "weekdays" } : null;
  };
  return { date, histories, aims: new Map([...grows.keys()].map((k) => [k, aim(k)])) };
}

async function oldReadTargetsFor(
  db: Db,
  owner: Owner,
  day: IsoDate,
  today: IsoDate,
  clock: DayClock,
) {
  if (day <= today) await ensureWeekTargets(db, owner, day, clock);
  return readDayTargets(db, owner, day, weekCostsReader(db, owner, today));
}
// ── end of the old bodies ───────────────────────────────────────────────────────────────────

/** Maps as their entries in order: `toEqual` on a Map would not see its order. */
const plain = (x: Awaited<ReturnType<typeof oldReadEntryGrown>>) => ({
  date: x.date,
  histories: [...x.histories],
  aims: [...x.aims],
});
/** `entryGrown`'s pick by order: a day's last reading (`new Map(history.map(…))`). */
const lastOfDay = (h: readonly { day: IsoDate; n: number }[]) =>
  [...new Map(h.map((r) => [r.day, r.n]))].sort();

/** The kinds a day may hold: the four grown ones (water, trip, steps, come stai) and others. */
const KINDS = [
  "water",
  "trip",
  "steps",
  "checkin",
  "meal",
  "intake",
  "weigh_in",
  "sleep",
];

describe("slice 5c: the composers read once inside and answer as before (PAT-114, PRD-31)", () => {
  let db: Db;
  let statements = 0;
  let raw: (text: string, params: unknown[]) => Promise<{ rows: unknown[] }>;
  let close: () => Promise<void>;
  const people: { owner: Owner; clock: DayClock }[] = [];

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
    for (const [email, n, body] of [
      ["a@example.invalid", 51, true],
      ["b@example.invalid", 52, false],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      // a's body is known (E4 makes his weeks); b's is not (his weeks are never made)
      await saveSettings(db, owner, {
        birthYear: body ? 1990 : null,
        heightCm: body ? "178" : null,
        timeZone: "Europe/Rome",
        sex: body ? "male" : null,
        boundaryMin: 240,
      } as never);
      await seedEntries(db, owner, seeded(n), 260);
      await seedTraining(db, owner, seeded(n + 1), 80);
      const r = seeded(n + 2);
      // trips with a distance and come stai with a mood (the seed writes neither field)
      for (let i = 0; i < 70; i++) {
        const kind = r.pick(["trip", "checkin"]);
        const day = addDays(FIRST, r.int(-REACH_DAYS, SPAN + 5));
        const [e] = await db
          .insert(s.entries)
          .values({
            userId: owner.id,
            kind,
            day,
            status: r.pick(["done", "done", "planned"]),
            startAt: r.next() < 0.8 ? new Date(`${day}T0${r.int(6, 9)}:00:00Z`) : null,
            deletedAt: r.next() < 0.06 ? new Date() : null,
          })
          .returning({ id: s.entries.id });
        if (r.next() < 0.9)
          await db.insert(s.entryValues).values({
            userId: owner.id,
            entryId: e!.id,
            field: kind === "trip" ? "distanceKm" : "mood",
            num: kind === "trip" ? `${r.int(0, 30)}.${r.int(0, 9)}` : String(r.int(1, 5)),
          });
      }
      // his goals of each kind the two read, each from a day on, some closed
      const goal = (
        metric: Record<string, unknown>,
        target: "at_least" | "reach",
        value: string,
        since: number,
        until: number | null,
      ) =>
        db.insert(s.goals).values({
          userId: owner.id,
          metric,
          target,
          value,
          byDate: target === "reach" ? addDays(FIRST, 120) : null,
          sinceDay: addDays(FIRST, since),
          untilDay: until === null ? null : addDays(FIRST, until),
        });
      for (let i = 0; i < 3; i++) {
        const since = r.int(-30, SPAN);
        const until = r.next() < 0.4 ? since + r.int(0, 20) : null;
        await goal(
          { source: "weight", goalKind: r.pick(["lose", "gain"]) },
          "reach",
          `${r.int(65, 85)}`,
          since,
          until,
        );
        await goal(
          { source: "foodDeficit" },
          "at_least",
          `${r.int(100, 500)}`,
          since,
          until,
        );
        await goal(
          { source: "proteinPerKg" },
          "at_least",
          `1.${r.int(4, 9)}`,
          since,
          until,
        );
        await goal({ source: "fatPerKg" }, "at_least", `0.${r.int(6, 9)}`, since, until);
        await goal(
          {
            source: r.pick(["steps", "water", "trip", "checkin"]),
            days: r.pick(["weekdays", undefined]),
          },
          "at_least",
          `${r.int(1, 9000)}`,
          since,
          until,
        );
      }
      // a few weeks fixed by hand (a v1 check-in) and days fixed, which a made week never replaces
      for (let i = 0; i < 4; i++) {
        const monday = mondayOf(addDays(FIRST, r.int(0, SPAN)));
        await db
          .insert(s.decisions)
          .values({
            userId: owner.id,
            kind: r.pick(["week_targets", "day_targets"]),
            day: r.next() < 0.5 ? monday : addDays(monday, r.int(1, 6)),
            payload: { kcal: r.int(1800, 2800), protein: r.int(120, 180) },
          })
          .onConflictDoNothing();
      }
      people.push({ owner, clock: (await readClock(db, owner)).clock });
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(40));

  /** His done live entries of `kind` holding `field` from…to, counted from the tables. */
  const his = async (
    owner: Owner,
    kind: string,
    field: string,
    from: IsoDate,
    to: IsoDate,
  ) => {
    const { rows } = await raw(
      `select e.day::text as day from entries e join entry_values v on v.entry_id = e.id
       where e.user_id = $1 and v.user_id = $1 and e.kind = $2 and v.field = $3
         and e.status = 'done' and e.deleted_at is null and v.num is not null
         and e.day >= $4 and e.day <= $5`,
      [owner.id, kind, field, from, to],
    );
    const days = (rows as { day: string }[]).map((r) => r.day);
    const running = kindRegistry()
      .get(kind)
      .fields.some((f) => f.key === field && f.running);
    return running ? new Set(days).size : days.length;
  };

  it("readEntryGrown: equal unsorted, the day's last reading equal, one statement, his rows only", async () => {
    const r = seeded(53);
    const seen = { two: 0, one: 0, none: 0, steps: 0, trip: 0, checkin: 0, water: 0 };
    for (let i = 0; i < 60; i++) {
      const date = addDays(FIRST, r.int(-5, SPAN + 5));
      const kinds = KINDS.filter(() => r.next() < 0.45);
      // a day's items: some types twice (two voci of one type), in any order
      const items = [...kinds, ...kinds.filter(() => r.next() < 0.3)]
        .sort(() => r.next() - 0.5)
        .map((key) => ({ kind: { key } }) as unknown as DayItem);
      for (const { owner } of people) {
        const goals =
          r.next() < 0.2 ? null : inForce(await readGoalRows(db, owner), date);
        statements = 0;
        const now = await readEntryGrown(db, owner, items, goals, date);
        const nowCount = statements;
        statements = 0;
        const was = await oldReadEntryGrown(db, owner, items, goals, date);
        const grown = was.histories.size;
        expect(nowCount, "statements").toBe(grown === 0 ? 0 : 1);
        expect(nowCount).toBeLessThanOrEqual(statements);
        expect(plain(now)).toEqual(plain(was));
        for (const [kind, h] of now.histories) {
          expect(lastOfDay(h)).toEqual(lastOfDay(was.histories.get(kind)!));
          const field = rowGrown(kind)!.key;
          expect(h.length, `${kind} his rows`).toBe(
            await his(owner, kind, field, addDays(date, -(REACH_DAYS - 1)), date),
          );
          if (h.length > 0) seen[kind as keyof typeof seen] += 1;
        }
        if (grown >= 2) seen.two += 1;
        else if (grown === 1) seen.one += 1;
        else seen.none += 1;
        if ([...now.histories.values()].some((h) => h.length > 0)) answered += 1;
      }
    }
    for (const [part, n] of Object.entries(seen)) expect(n, part).toBeGreaterThan(5);
  });

  it("readNumbersByKind against readNumbers one kind at a time (fields shared, a running one)", async () => {
    const r = seeded(54);
    // each kind's numbers: servings is both a meal's and an intake's (one field, two kinds)
    const FIELDS: Record<string, string[]> = {
      water: ["ml"],
      steps: ["steps", "onFeetH"],
      trip: ["distanceKm", "walkingM"],
      checkin: ["mood"],
      meal: ["servings"],
      intake: ["servings"],
      weigh_in: ["weightKg", "waistCm"],
    };
    let shared = 0;
    for (let i = 0; i < 60; i++) {
      const fieldOf = new Map(
        Object.entries(FIELDS)
          .filter(() => r.next() < 0.5)
          .map(([kind, fields]) => [kind, r.pick(fields)] as const),
      );
      const from = addDays(FIRST, r.int(-REACH_DAYS, SPAN));
      const to = addDays(from, r.int(0, 100));
      for (const { owner } of people) {
        statements = 0;
        const now = await readNumbersByKind(db, owner, fieldOf, from, to);
        expect(statements).toBe(fieldOf.size === 0 ? 0 : 1);
        const was = new Map(
          await Promise.all(
            [...fieldOf].map(
              async ([kind, field]) =>
                [kind, await oldReadNumbers(db, owner, kind, field, from, to)] as const,
            ),
          ),
        );
        expect([...now]).toEqual([...was]);
        if ([...now.values()].some((h) => h.length > 0)) answered += 1;
      }
      if (fieldOf.get("meal") === "servings" && fieldOf.get("intake") === "servings")
        shared += 1;
    }
    expect(shared).toBeGreaterThan(5);
  });

  it("readNumberFields (its pure half moved out) answers as before", async () => {
    const r = seeded(55);
    for (let i = 0; i < 60; i++) {
      // each kind with its own fields, one it lacks, or none
      const [kind, own] = r.pick([
        ["water", ["ml"]],
        ["steps", ["steps", "onFeetH"]],
        ["weigh_in", ["weightKg", "waistCm"]],
        ["trip", ["distanceKm", "walkingM"]],
        ["meal", ["servings"]],
      ] as const);
      const fields = r.pick([[...own], [...own, "servings"], own.slice(1), []]);
      const from = addDays(FIRST, r.int(-REACH_DAYS, SPAN));
      const to = addDays(from, r.int(0, 60));
      for (const { owner } of people) {
        const now = await readNumberFields(db, owner, kind, fields, from, to);
        expect(now).toEqual(await oldReadNumberFields(db, owner, kind, fields, from, to));
        if (Object.values(now).some((h) => h.length > 0)) answered += 1;
      }
    }
    // the pure half on no rows: every field asked, empty
    expect(numberFieldsOf("steps", ["steps", "x"], [])).toEqual({ steps: [], x: [] });
  });

  it("readTargetsFor: equal, its goal rows read once when the week is made, never more", async () => {
    const r = seeded(56);
    const seen = { made: 0, there: 0, ahead: 0, fewer: 0, auto: 0 };
    /** The automatic week of `day` dropped: the visit makes it again (a v1 check-in stays). */
    const drop = (owner: Owner, day: IsoDate) =>
      raw(
        `delete from decisions where user_id = $1 and kind = 'week_targets' and day = $2
           and payload->>'source' = 'auto'`,
        [owner.id, mondayOf(day)],
      );
    const weekOf = async (owner: Owner, day: IsoDate) =>
      (
        await raw(
          `select payload from decisions where user_id = $1 and kind = 'week_targets' and day = $2`,
          [owner.id, mondayOf(day)],
        )
      ).rows;
    for (let i = 0; i < 60; i++) {
      const today = addDays(FIRST, r.int(10, SPAN + 15));
      const day = addDays(today, r.pick([0, 0, -r.int(1, 20), r.int(1, 8)]));
      // half the visits make the week (its automatic row dropped before each), half find it
      const remake = r.next() < 0.5;
      for (const { owner, clock } of people) {
        if (remake) await drop(owner, day);
        else if (day <= today) await ensureWeekTargets(db, owner, day, clock);
        const before = (await weekOf(owner, day)).length;
        statements = 0;
        const was = await oldReadTargetsFor(db, owner, day, today, clock);
        const wasCount = statements;
        const wasWeek = await weekOf(owner, day);
        if (remake) await drop(owner, day);
        statements = 0;
        const now = await readTargetsFor(db, owner, day, today, clock);
        const nowCount = statements;
        expect(now).toEqual(was);
        expect(await weekOf(owner, day)).toEqual(wasWeek);
        expect(nowCount).toBeLessThanOrEqual(wasCount);
        // the week missing on a day up to today: E4's goal read was the second one
        if (day <= today && before === 0) {
          expect(nowCount, "one goal read less").toBe(wasCount - 1);
          seen.made += 1;
        } else expect(nowCount).toBe(wasCount);
        if (day > today) seen.ahead += 1;
        else if (before > 0) seen.there += 1;
        if (nowCount < wasCount) seen.fewer += 1;
        if (
          wasWeek.length > 0 &&
          (wasWeek[0] as { payload: { source?: string } }).payload.source === "auto"
        )
          seen.auto += 1;
        if (now) answered += 1;
      }
    }
    for (const [part, n] of Object.entries(seen))
      expect(n, `${part}: ${JSON.stringify(seen)}`).toBeGreaterThan(5);
  });
});
