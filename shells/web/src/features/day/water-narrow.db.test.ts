/**
 * Q-613 (a), change 2026-12-19-read-door after slice 4 (PAT-114, MOD-56, FD-72, MOD-65, DT-30;
 * floors.md 5): the device's worker reads only the types the water box draws (`waterTypes`:
 * water, sessions, sleep and every state of his registry), each voce as the day whole shows it
 * (`read/rows.ts` `shown`, `day/read.ts` `readDaysAnd`'s `only`). Its old way is pasted whole
 * below as it was before (`oldView`: `asks.ts`' `view`, its week read whole and its one day by
 * `loadDays`); on random voci of two people — every kind the reads tests seed, a state of his
 * own, and voci inside other voci or fulfilled by them, of every type — 60 random argument sets
 * give the same box, the week read and then one day again, never more statements and never more
 * rows than the old, never another person's row. A difference is reported, never tolerated.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Asks, type Answered } from "@lifeos/app/device/asks";
import { waterTypes, waterView, type WaterView } from "@lifeos/app/day/water";
import { saveSettings } from "@lifeos/core/account/settings";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { loadDays } from "@lifeos/core/day";
import { foodIds } from "@lifeos/core/day/food-ids";
import { readFoodEstimates } from "@lifeos/core/food/catalog";
import { readClock, readUserKinds } from "@lifeos/core/day/read";
import { dayMinute } from "@lifeos/core/day/timeline";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import { addDays, logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { FIRST, SPAN, seedEntries, seedTraining } from "@lifeos/core/read/seed";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { WATER_SAY } from "./score";

// ── the old way, whole, as `asks.ts` read the box before Q-613 ─────────────────────────────
type OldWeek = Awaited<ReturnType<typeof readWaterWeek>> & {
  known: Awaited<ReturnType<typeof readClock>>;
  foods: Awaited<ReturnType<typeof readFoodEstimates>>;
};

async function oldWholeWeek(db: Db, owner: Owner, day: IsoDate): Promise<OldWeek> {
  const known = await readClock(db, owner);
  const week = await readWaterWeek(db, owner, day, { known });
  // the foods' values as the server's page reads them, all of them: the same litres
  const ids = [...new Set(week.days.flatMap(foodIds))];
  return { ...week, known, foods: await readFoodEstimates(db, owner, ids, []) };
}

async function oldOneDay(db: Db, owner: Owner, kept: OldWeek, day: IsoDate) {
  const [now] = await loadDays(db, owner, day, day, kept.known);
  return kept.days.map((d) => (d.day === day && now ? now : d));
}

function oldDraw(read: OldWeek, day: IsoDate, at: string): WaterView {
  const now = new Date(at);
  const today = logicalDay(now, read.clock);
  return waterView(
    read.days,
    {
      date: day,
      clock: read.clock,
      nights: read.nights,
      sex: day <= today ? read.sex : null,
      now: day === today ? dayMinute(now, day, read.clock) : null,
      weights: read.weights,
      foods: read.foods,
    },
    WATER_SAY,
  );
}

// ── the voci inside other voci, or fulfilled by them ────────────────────────────────────────

/** A state of his own (a tracker of the sleep family) and voci of every type nested or folded. */
async function seedCross(db: Db, who: Owner, r: Seeded, count: number) {
  await db.insert(s.kinds).values({
    userId: who.id,
    key: "riposo",
    name: "Riposo",
    domain: "sleep",
    shape: "interval",
    definition: { family: "sleep", fields: [] },
  });
  const ids = new Set<string>();
  const at = (day: IsoDate) => {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCMinutes(r.int(0, 1439));
    return d;
  };
  const entry = async (
    kind: string,
    day: IsoDate,
    more: Partial<typeof s.entries.$inferInsert> = {},
  ) => {
    const start = r.next() < 0.85 ? at(day) : null;
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind,
        day,
        status: r.pick(["done", "done", "planned"] as const),
        startAt: start,
        endAt:
          start && r.next() < 0.8
            ? new Date(start.getTime() + r.int(20, 600) * 60_000)
            : null,
        deletedAt: r.next() < 0.08 ? new Date() : null,
        ...more,
      })
      .returning({ id: s.entries.id });
    ids.add(row!.id);
    if (kind === "water")
      await db.insert(s.entryValues).values({
        userId: who.id,
        entryId: row!.id,
        field: "ml",
        num: r.pick(["250", "500"]),
      });
    if (kind === "session" && r.next() < 0.6)
      await db.insert(s.entryValues).values({
        userId: who.id,
        entryId: row!.id,
        field: "durationMin",
        num: String(r.int(10, 120)),
      });
    return row!.id;
  };
  const fulfils = (fromId: string, toId: string) =>
    db.insert(s.entryLinks).values({ userId: who.id, fromId, toId, relation: "fulfils" });
  const drawn = ["water", "water", "session", "sleep", "nap", "riposo"] as const;
  const other = ["meal", "intake", "session_exercise", "weigh_in"] as const;
  for (let i = 0; i < count; i++) {
    const day = addDays(FIRST, r.int(0, SPAN - 1));
    const near = addDays(day, r.pick([0, 0, 0, -1, 1]));
    const kind = r.pick(drawn);
    const shape = r.int(0, 5);
    if (shape === 0) {
      // a voce of the box inside another voce (its day or another), or inside one of the box's
      const parentId = await entry(r.pick([...other, ...drawn]), near);
      await entry(kind, day, { parentId });
    } else if (shape === 1) {
      // fulfilled by a voce of any type, of its day or another (done too: any state is kept)
      const to = await entry(kind, day, { status: r.pick(["planned", "done"] as const) });
      await fulfils(
        await entry(r.pick([...other, ...drawn]), near, { status: "done" }),
        to,
      );
    } else if (shape === 2) {
      // inside a voce that is itself fulfilled: the day shows it on its own
      const parentId = await entry(r.pick(other), day, { status: "planned" });
      await fulfils(await entry(r.pick(other), day, { status: "done" }), parentId);
      await entry(kind, day, { parentId });
    } else if (shape === 3) {
      // a grandchild: inside a voce that is inside another
      const top = await entry(r.pick(other), day);
      const mid = await entry(r.pick([...other, ...drawn]), day, { parentId: top });
      await entry(kind, day, { parentId: mid });
    } else if (shape === 4) {
      // a voce of the box that fulfils another voce, and a chain of two
      const to = await entry(r.pick([...other, ...drawn]), day, { status: "planned" });
      const mid = await entry(kind, day, { status: "planned" });
      await fulfils(mid, to);
      await fulfils(await entry(kind, day, { status: "done" }), mid);
    } else await entry(kind, day);
  }
  return ids;
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

describe("Q-613 (a): the worker reads the box's types only, the same box (PAT-114, FD-72, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let rows = 0;
  let close: () => Promise<void>;
  const people: { owner: Owner; ids: Set<string> }[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = (async (...args: Parameters<typeof query>) => {
      statements += 1;
      const res = await query(...args);
      rows += res.rows.length;
      return res;
    }) as typeof t.client.query;
    const settings = { birthYear: null, heightCm: null, timeZone: "Europe/Rome" };
    for (const [email, n, sex] of [
      ["a@example.invalid", 613, "male"],
      ["b@example.invalid", 72, "female"],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await saveSettings(db, owner, { ...settings, sex, boundaryMin: 240 });
      const ids = await seedEntries(db, owner, seeded(n), 240);
      for (const id of (await seedTraining(db, owner, seeded(n + 1), 60)).ids)
        ids.add(id);
      for (const id of await seedCross(db, owner, seeded(n + 2), 160)) ids.add(id);
      people.push({ owner, ids });
    }
  }, 300_000);
  afterAll(() => close());

  it("the box's types: its signals' entries and every state of his registry", async () => {
    const types = waterTypes(kindRegistry(await readUserKinds(db, people[0]!.owner)));
    expect([...types].sort()).toEqual([
      "intake",
      "meal",
      "nap",
      "riposo",
      "session",
      "sleep",
      "water",
    ]);
  });

  it("60 argument sets × two people: the week read and one day again, the same box, statements and rows never up, his rows only", async () => {
    const r = seeded(613);
    const seen = { drinks: 0, grown: 0, trained: 0, fewerWhole: 0, fewerOne: 0 };
    const view = (a: Answered) => {
      if (!("view" in a)) throw new Error("not answered: " + JSON.stringify(a));
      return a.view;
    };
    for (let i = 0; i < 60; i++) {
      const day = addDays(FIRST, r.int(-3, SPAN + 3));
      // the page's clock: on the box's day (today), or after it, or before it (a day to come)
      const on = addDays(day, r.pick([0, 0, 0, 1, 5, -1]));
      const now = new Date(`${on}T00:00:00Z`);
      now.setUTCMinutes(r.int(0, 1439));
      const ask = { day, now: now.toISOString(), say: WATER_SAY };
      for (const [k, { owner, ids: mine }] of people.entries()) {
        const where = JSON.stringify({ day, now, k });
        const asks = new Asks(
          db,
          () => owner,
          () => {},
        );
        // the week read whole (a read), then one day again (an ask that writes nothing)
        statements = rows = 0;
        const week = view(await asks.answer({ ...ask, do: "read" }));
        const [weekCount, weekRows] = [statements, rows];
        statements = rows = 0;
        const one = view(await asks.answer({ ...ask, do: "setMl", id: "none", ml: 1 }));
        const [oneCount, oneRows] = [statements, rows];

        statements = rows = 0;
        const kept = await oldWholeWeek(db, owner, day);
        const weekWas = oldDraw(kept, day, ask.now);
        expect(weekCount, "statements never up " + where).toBeLessThanOrEqual(statements);
        expect(weekRows, "rows never up " + where).toBeLessThanOrEqual(rows);
        if (weekRows < rows) seen.fewerWhole += 1;
        statements = rows = 0;
        const oneWas = oldDraw(
          { ...kept, days: await oldOneDay(db, owner, kept, day) },
          day,
          ask.now,
        );
        expect(oneCount, "statements never up " + where).toBeLessThanOrEqual(statements);
        expect(oneRows, "rows never up " + where).toBeLessThanOrEqual(rows);
        if (oneRows < rows) seen.fewerOne += 1;

        expect(week, where).toEqual(weekWas);
        expect(one, where).toEqual(oneWas);

        // his rows only, of the box's types only
        const read = await readWaterWeek(db, owner, day, { only: waterTypes });
        const types = waterTypes(kindRegistry(await readUserKinds(db, owner)));
        const items = read.days.flatMap((d) => [...d.timed, ...d.untimed]);
        const other = people[1 - k]!.ids;
        expect(items.every((x) => mine.has(x.id) && !other.has(x.id))).toBe(true);
        expect(items.every((x) => types.includes(x.kind.key))).toBe(true);
        expect(week.drinks.every((x) => mine.has(x.id))).toBe(true);
        seen.drinks += week.drinks.length;
        if (week.grown) seen.grown += 1;
        if (week.grown?.say) seen.trained += 1;
      }
    }
    for (const [key, n] of Object.entries(seen)) expect(n, key).toBeGreaterThan(15);
  }, 300_000);
});
