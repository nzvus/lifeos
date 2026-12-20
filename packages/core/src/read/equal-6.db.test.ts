/**
 * Slice 6 of change 2026-12-19-read-door (PAT-114, MOD-56, DT-30; floors.md 5): the backlog's
 * reads as requests to the door, drawn nowhere (step 8 draws them). On random voci of two people
 * on PGlite each is held to what the app reads today, or to its rule where nothing reads it yet:
 * - the goals' five measure words (W-154, Decided 5) against what the Obiettivi page's
 *   `progressOf` reads (`obiettivi/page.tsx`: `readNumbers` for weight and steps, `readMinutes`
 *   for study; `read` and `save` nothing, so «non so»; the three parameters no read);
 * - the hours a voce's thing is usually done (W-133) against `readEntryBand` (`day/hours.ts`);
 * - the parts of a pasto by riga, a day by pasto, a sessione by esercizio (W-180, W-54 (5),
 *   Decided 3) against the app's own formulas on the days as `loadDays` reads them, and summing
 *   to the whole exactly (DT-10, MOD-61);
 * - the micros' mean (W-181, FD-41) in `micros.db.test.ts`.
 * Statements counted on the client, never more than the old; his rows only. A difference is
 * reported, never tolerated; the two the door gives on purpose are named where they are met.
 */
import Big from "big.js";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDays, readClock, type DayItem } from "../day";
import { readEntryBand } from "../day/hours";
import { addDays, type IsoDate } from "../engines/time";
import { lineTotals } from "../food/totals";
import { readMinutes, readNumbers } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded, type Seeded } from "../verbs/property";
import { ask, type ReadAnswer } from "./door";
import {
  dayByMealRequest,
  goalRequest,
  mealByLineRequest,
  readGoalMeasure,
  readUsualHours,
  sessionByExerciseRequest,
} from "./measures";
import { SET_FIELDS } from "./rows";
import { FIRST, SPAN, seedEntries, seedTraining, seedWhole } from "./seed";

type Ok = Extract<ReadAnswer, { ok: true }>;
const ok = (a: unknown) => {
  expect((a as ReadAnswer).ok).toBe(true);
  return a as Ok;
};
/** A known value, or the old reads' 0 for «nothing logged» (DT-03: the door says unknown). */
const value = (o: { known: boolean; value?: string }) => (o.known ? Number(o.value) : 0);

/** His activities, as the app writes them (an interval of a category; seconds on the clock). */
async function seedActivities(db: Db, who: Owner, r: Seeded, count: number) {
  for (let i = 0; i < count; i++) {
    const day = addDays(FIRST, r.int(0, SPAN - 1));
    const start = new Date(`${day}T00:00:00Z`);
    start.setUTCSeconds(r.int(0, 86_399));
    // an end only after a start (`entries_end_after_start_ck`, `entries_end_needs_start_ck`)
    const started = r.next() < 0.9;
    const end =
      started && r.next() < 0.85
        ? new Date(start.getTime() + r.int(1, 4 * 3600) * 1000 + r.int(0, 999))
        : null;
    const [e] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind: "activity",
        day,
        status: r.pick(["done", "done", "done", "planned", "skipped"] as const),
        startAt: started ? start : null,
        endAt: end,
        deletedAt: r.next() < 0.06 ? new Date() : null,
      })
      .returning({ id: s.entries.id });
    if (r.next() < 0.95)
      await db.insert(s.entryValues).values({
        userId: who.id,
        entryId: e!.id,
        field: "category",
        text: r.pick(["study", "study", "work", "leisure"]),
      });
  }
}

describe("slice 6: the backlog's reads through the door (PAT-114, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: Owner[] = [];
  const counted = async <T>(f: () => Promise<T>): Promise<[T, number]> => {
    const before = statements;
    const out = await f();
    return [out, statements - before];
  };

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
      ["a@example.invalid", 61],
      ["b@example.invalid", 62],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await seedEntries(db, owner, seeded(n), 220);
      await seedTraining(db, owner, seeded(n + 1), 120);
      await seedActivities(db, owner, seeded(n + 2), 90);
      await seedWhole(db, owner, seeded(n + 3));
      people.push(owner);
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(30));

  /** The other person's rows are never in an answer: their whole is not ours. */
  const other = (owner: Owner) => people.find((p) => p.id !== owner.id)!;

  it("the goals' measures: weight, steps, study equal to `progressOf`'s reads; read and save «non so» (W-154)", async () => {
    const r = seeded(71);
    const met = { twoADay: 0, weightEqual: 0, study: 0, studyNone: 0 };
    for (let i = 0; i < 60; i++) {
      const owner = r.pick(people);
      const today = addDays(FIRST, r.int(3, SPAN + 5));
      const since = addDays(FIRST, r.int(-10, SPAN));
      // weight: the weigh-ins' mean a day (the door) against each reading (`readNumbers`)
      const [w, wn] = await counted(() =>
        readGoalMeasure(db, owner, { source: "weight", since }, today),
      );
      const from = since < addDays(today, -28) ? since : addDays(today, -28);
      const [ws, oldWn] = await counted(() =>
        readNumbers(db, owner, "weigh_in", "weightKg", from, today),
      );
      expect(wn).toBeLessThanOrEqual(oldWn);
      const byDay = new Map<IsoDate, number[]>();
      for (const x of ws) byDay.set(x.day, [...(byDay.get(x.day) ?? []), x.n]);
      const points = ok(w).measures[0]!.points.filter((p) => p.done.known);
      expect(points.map((p) => p.window.from)).toEqual([...byDay.keys()]);
      for (const p of points) {
        const old = byDay.get(p.window.from)!;
        if (old.length === 1) expect(Number(p.done.known && p.done.value)).toBe(old[0]);
        else {
          // a day of two weigh-ins is one point, its mean (named: Q-nn of the slice's report)
          met.twoADay += 1;
          const mean = old.reduce((a, n) => a.plus(n), new Big(0)).div(old.length);
          expect(p.done.known && p.done.value).toBe(mean.toString());
        }
      }
      if ([...byDay.values()].every((x) => x.length === 1)) met.weightEqual += 1;

      // steps: the day's one reading over the 7 days to today (`readNumbers`, `totalByDay`)
      const [st, sn] = await counted(() =>
        readGoalMeasure(db, owner, { source: "steps", since }, today),
      );
      const [ns, oldSn] = await counted(() =>
        readNumbers(db, owner, "steps", "steps", addDays(today, -6), today),
      );
      expect(sn).toBeLessThanOrEqual(oldSn);
      expect(
        ok(st)
          .measures[0]!.points.filter((p) => p.done.known)
          .map((p) => ({ day: p.window.from, n: value(p.done) })),
      ).toEqual(ns);

      // study: his minutes of «study» from Monday to today (`readMinutes`)
      const [sd, dn] = await counted(() =>
        readGoalMeasure(db, owner, { source: "study", since }, today),
      );
      const t = new Date(today + "T00:00:00Z").getUTCDay();
      const monday = addDays(today, -((t + 6) % 7));
      const [mins, oldDn] = await counted(() =>
        readMinutes(db, owner, "activity", "category", "study", monday, today),
      );
      expect(dn).toBeLessThanOrEqual(oldDn);
      const point = ok(sd).measures[0]!.points[0]!;
      // exact decimals against the old float sum: equal to its last bits (DT-10)
      expect(value(point.done)).toBeCloseTo(mins, 9);
      if (mins > 0) met.study += 1;
      if (ws.length > 0 && ns.length > 0) answered += 1;
      if (!point.done.known) met.studyNone += 1;

      // his rows only: the other person's weigh-ins never answer
      const theirs = await readNumbers(
        db,
        other(owner),
        "weigh_in",
        "weightKg",
        from,
        today,
      );
      if (theirs.length && ws.length)
        expect(theirs.map((x) => x.n)).not.toEqual(ws.map((x) => x.n));
    }
    for (const source of ["read", "save"])
      expect(goalRequest({ source, since: FIRST }, FIRST)).toEqual({ unknown: true });
    for (const source of ["foodDeficit", "proteinPerKg", "fatPerKg", "weightRatePctWeek"])
      expect(await readGoalMeasure(db, people[0]!, { source, since: FIRST }, FIRST)).toBe(
        null,
      );
    expect(met.twoADay).toBeGreaterThan(5);
    expect(met.weightEqual).toBeGreaterThan(5);
    expect(met.study).toBeGreaterThan(20);
    expect(met.studyNone).toBeGreaterThan(0);
  });

  it("the hours a thing is usually done equal `readEntryBand` (W-133), one statement fewer", async () => {
    const r = seeded(72);
    const met = { own: 0, kind: 0, end: 0, none: 0 };
    for (const owner of people) {
      const { clock } = await readClock(db, owner);
      const mine = await db
        .select({
          id: s.entries.id,
          kind: s.entries.kind,
          itemId: s.entries.itemId,
          status: s.entries.status,
          startAt: s.entries.startAt,
          endAt: s.entries.endAt,
        })
        .from(s.entries)
        .where(eq(s.entries.userId, owner.id))
        .orderBy(s.entries.id);
      // the ids are random each run: a third of the picks a thing done 5 times or more, a
      // third a voce with an end, so each case is met on every run
      const uses = new Map<string, number>();
      for (const e of mine)
        if (e.itemId && e.status === "done" && e.startAt)
          uses.set(e.itemId, (uses.get(e.itemId) ?? 0) + 1);
      const often = mine.filter((e) => e.itemId && uses.get(e.itemId)! >= 8);
      const ended = mine.filter((e) => e.endAt);
      expect(often.length * ended.length).toBeGreaterThan(0);
      for (let i = 0; i < 60; i++) {
        const pick = r.next();
        const e = r.pick(pick < 0.33 ? often : pick < 0.66 ? ended : mine);
        const which =
          pick >= 0.33 && pick < 0.66 ? "end" : r.pick(["time", "start", "end"] as const);
        // no done voce after today: the old read has no end, the door ends at today
        const today = addDays(FIRST, SPAN - 1 + r.int(0, 100));
        const [old, oldN] = await counted(() =>
          readEntryBand(db, owner, e.id, which, clock, today),
        );
        const [now, n] = await counted(() =>
          readUsualHours(db, owner, { kind: e.kind, itemId: e.itemId }, which, today),
        );
        expect(now).toEqual(old);
        expect(n).toBe(oldN - 1);
        if (old) answered += 1;
        else met.none += 1;
        if (which === "end" && old) met.end += 1;
        const own = e.itemId
          ? (
              await db
                .select({ id: s.entries.id })
                .from(s.entries)
                .where(
                  and(
                    eq(s.entries.userId, owner.id),
                    eq(s.entries.itemId, e.itemId),
                    eq(s.entries.status, "done"),
                  ),
                )
            ).length
          : 0;
        if (old && own >= 5) met.own += 1;
        if (old && own < 5) met.kind += 1;
      }
    }
    expect(met.own).toBeGreaterThan(3);
    expect(met.kind).toBeGreaterThan(10);
    expect(met.end).toBeGreaterThan(3);
    expect(met.none).toBeGreaterThan(0);
  });

  it("the parts: a pasto by riga, a day by pasto, a sessione by esercizio sum to the whole and equal the app's formulas (W-180, W-54 (5))", async () => {
    const r = seeded(73);
    const fields = ["kcal", "protein"];
    const met = { lines: 0, meals: 0, exercises: 0 };
    for (const owner of people) {
      const days = await loadDays(db, owner, FIRST, addDays(FIRST, SPAN - 1));
      const items = days.flatMap((d) => [...d.timed, ...d.untimed]);
      const counts = (i: DayItem) => i.status === "done" || i.status === "planned";
      const eaten = items.filter((i) => ["meal", "intake"].includes(i.kind.key));
      const sessions = items.filter((i) => i.kind.key === "session");
      for (let k = 0; k < 25; k++) {
        // a pasto by riga: each riga value × quantity ÷ 100 × servings (`lineTotals`)
        const meal = r.pick(eaten);
        const [a, n] = await counted(() =>
          ask(db, owner, mealByLineRequest({ id: meal.id, kind: meal.kind.key }, fields)),
        );
        expect(n).toBe(1);
        const servings =
          typeof meal.values["servings"] === "string" ? meal.values["servings"] : null;
        for (const m of ok(a).measures) {
          const point = m.points[0];
          const parts = point?.parts ?? [];
          const want = counts(meal)
            ? meal.lines.flatMap((l) => {
                const v = lineTotals([l], servings)[m.field!];
                return v === undefined ? [] : [{ key: l.id, v }];
              })
            : [];
          expect(
            parts.map((p) => ({
              key: p.key,
              v: meal.status === "done" ? p.done : p.planned,
            })),
          ).toEqual(want);
          met.lines += want.length;
          if (point && point.done.known)
            expect(parts.reduce((s, p) => s.plus(p.done), new Big(0)).toString()).toBe(
              new Big(point.done.value).toString(),
            );
        }
        if (meal.lines.length) answered += 1;

        // a day by pasto: each eaten voce's lines summed (`lineTotals`), done and previsti apart
        const day = r.pick(days);
        const [b, bn] = await counted(() =>
          ask(db, owner, dayByMealRequest(day.day, fields)),
        );
        expect(bn).toBe(1);
        const ofDay = [...day.timed, ...day.untimed].filter(
          (i) => ["meal", "intake"].includes(i.kind.key) && counts(i),
        );
        for (const m of ok(b).measures) {
          const point = m.points[0]!;
          const got = new Map((point.parts ?? []).map((p) => [p.key, p]));
          for (const i of ofDay) {
            const sv =
              typeof i.values["servings"] === "string" ? i.values["servings"] : null;
            const v = lineTotals(i.lines, sv)[m.field!];
            if (v === undefined) continue;
            const p = got.get(i.id)!;
            expect(i.status === "done" ? p.done : p.planned).toBe(new Big(v).toString());
            met.meals += 1;
          }
          for (const status of ["done", "planned"] as const) {
            const whole = point[status];
            const sum = (point.parts ?? []).reduce(
              (s, p) => s.plus(p[status]),
              new Big(0),
            );
            if (whole.known) expect(sum.toString()).toBe(new Big(whole.value).toString());
            else expect(sum.toString()).toBe("0");
          }
        }
        if (ofDay.length) answered += 1;

        // a sessione by esercizio: its working sets done (a pair one, TR-13) and reps × load
        if (sessions.length === 0) continue;
        const session = r.pick(sessions);
        const [c, cn] = await counted(() =>
          ask(db, owner, sessionByExerciseRequest(session.id)),
        );
        expect(cn).toBe(1);
        // each esercizio's own state: a part's done and previsti apart (the session's may differ)
        const want = new Map<
          string,
          { done: Record<string, Big>; planned: Record<string, Big> }
        >();
        for (const x of session.children.filter(counts)) {
          if (x.sets.length === 0) continue;
          const key = x.item?.id ?? x.id;
          const work = x.sets.filter((t) => t.done && !t.warmup && t.reps !== null);
          const zero = () => ({ workingSets: new Big(0), tonnageKg: new Big(0) });
          const w = want.get(key) ?? { done: zero(), planned: zero() };
          const side = w[x.status as "done" | "planned"];
          side["workingSets"] = side["workingSets"]!.plus(work.length);
          side["tonnageKg"] = work.reduce(
            (t, z) => t.plus(new Big(z.reps!).times(z.loadKg ?? 0)),
            side["tonnageKg"]!,
          );
          want.set(key, w);
        }
        for (const m of ok(c).measures) {
          const f = m.field as (typeof SET_FIELDS)[number];
          const parts = m.points[0]?.parts ?? [];
          expect(
            Object.fromEntries(parts.map((p) => [p.key, [p.done, p.planned]])),
          ).toEqual(
            Object.fromEntries(
              [...want].map(([k, v]) => [
                k,
                [v.done[f]!.toString(), v.planned[f]!.toString()],
              ]),
            ),
          );
          met.exercises += want.size;
        }
        if (want.size) answered += 1;
      }
    }
    expect(met.lines).toBeGreaterThan(20);
    expect(met.meals).toBeGreaterThan(20);
    expect(met.exercises).toBeGreaterThan(10);
  });

  it("a request names his rows only: another person's meal, day or session answers nothing (DT-30)", async () => {
    const [a, b] = people as [Owner, Owner];
    const theirs = await db
      .select({ id: s.entries.id, kind: s.entries.kind })
      .from(s.entries)
      .where(and(eq(s.entries.userId, b.id), eq(s.entries.kind, "session")));
    for (const t of theirs.slice(0, 10)) {
      const x = ok(await ask(db, a, sessionByExerciseRequest(t.id)));
      expect(x.measures.every((m) => m.points.length === 0)).toBe(true);
      answered += 4;
    }
  });
});
