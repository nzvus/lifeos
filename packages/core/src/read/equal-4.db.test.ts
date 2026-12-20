/**
 * Slice 4 of change 2026-12-19-read-door (PAT-114, MOD-56, FD-72, MOD-65, DT-30; Q-603 (a);
 * floors.md 5): `readWaterWeek` asks the door once for the week whole and the sleep pieces
 * before it (`day/read.ts` `readDaysAnd`, `read/rows.ts` `also`). Its old body is pasted whole
 * below as it was before the slice (`oldReadWaterWeek`: `loadDays` and `readSpans` apart); on
 * random voci of two people, 60 random argument sets (the box's own frame, the clock known or
 * read, a page's wider or narrower frames) give an equal answer, unsorted (the box reads the
 * pieces in order), never more statements than the old, never another person's row. A
 * difference is reported, never tolerated. These copies live for this step only.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { loadDays, readClock } from "../day";
import { readWaterWeek } from "../day/water-read";
import { addDays, isoWeekday, type IsoDate } from "../engines/time";
import { readSpans, SLEEP_KINDS } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries, seedTraining } from "./seed";

// ── the old body, whole, as before slice 4 ──────────────────────────────────────────────────
type Frame = { from: IsoDate; to: IsoDate };
type Known = Awaited<ReturnType<typeof readClock>>;
const earlier = (a: IsoDate, b: IsoDate) => (a < b ? a : b);
const later = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

async function oldReadWaterWeek(
  db: Db,
  owner: Owner,
  date: IsoDate,
  wider: { known?: Known; days?: Frame; nights?: Frame } = {},
) {
  const monday = addDays(date, 1 - isoWeekday(date));
  const days = { from: monday, to: date };
  const nights = { from: addDays(monday, -8), to: addDays(date, 1) };
  const k = wider.known ?? (await readClock(db, owner));
  const [read, spans] = await Promise.all([
    loadDays(
      db,
      owner,
      earlier(days.from, wider.days?.from ?? days.from),
      later(days.to, wider.days?.to ?? days.to),
      k,
    ),
    readSpans(
      db,
      owner,
      SLEEP_KINDS,
      earlier(nights.from, wider.nights?.from ?? nights.from),
      later(nights.to, wider.nights?.to ?? nights.to),
    ),
  ]);
  return { days: read, nights: spans, clock: k.clock, weights: k.weights, sex: k.sex };
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

describe("slice 4: readWaterWeek through the door answers as before (PAT-114, FD-72, DT-30)", () => {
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
      ["a@example.invalid", 41],
      ["b@example.invalid", 13],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const ids = await seedEntries(db, owner, seeded(n), 200);
      for (const id of (await seedTraining(db, owner, seeded(n + 1), 60)).ids)
        ids.add(id);
      people.push({ owner, ids });
    }
  }, 300_000);
  afterAll(() => close());

  it("readWaterWeek: 60 argument sets × two people, equal answers, statements never up, his rows only", async () => {
    const r = seeded(4);
    const seen = { days: 0, items: 0, nights: 0, fewer: 0 };
    const frame = (around: IsoDate): Frame => {
      const from = addDays(around, r.int(-16, 3));
      return { from, to: addDays(from, r.int(0, 20)) };
    };
    for (let i = 0; i < 60; i++) {
      const date = addDays(FIRST, r.int(-3, SPAN + 3));
      const knows = r.next() < 0.6;
      const days = r.next() < 0.5 ? frame(date) : undefined;
      const nights = r.next() < 0.5 ? frame(date) : undefined;
      for (const [k, { owner, ids: mine }] of people.entries()) {
        const wider = {
          ...(knows ? { known: await readClock(db, owner) } : {}),
          ...(days ? { days } : {}),
          ...(nights ? { nights } : {}),
        };
        statements = 0;
        const now = await readWaterWeek(db, owner, date, wider);
        const nowCount = statements;
        statements = 0;
        const was = await oldReadWaterWeek(db, owner, date, wider);
        expect(nowCount, "statements never up").toBeLessThanOrEqual(statements);
        if (nowCount < statements) seen.fewer += 1;
        expect(now, JSON.stringify({ date, wider })).toEqual(was);
        const other = people[1 - k]!.ids;
        const items = now.days.flatMap((d) => [...d.timed, ...d.untimed]);
        expect(items.every((x) => mine.has(x.id) && !other.has(x.id))).toBe(true);
        seen.days += now.days.length;
        seen.items += items.length;
        seen.nights += now.nights.length;
      }
    }
    for (const [key, n] of Object.entries(seen)) expect(n, key).toBeGreaterThan(60);
  }, 120_000);
});
