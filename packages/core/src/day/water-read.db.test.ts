/**
 * The water box's one read (FD-72, MOD-65; acqua-local slice 3): on random days of random
 * voci — water, sessions, sleep and naps, meals, in each state, his and another person's —
 * `readWaterWeek` answers what Oggi read before it in three reads (the days, the sleep pieces,
 * the settings' sex), over the box's own frame and over a page's wider one. Equal inputs, the
 * same box: the box is a function of them (`features/day/score.ts` `waterOf`, `waterGrown`).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readSettings, saveSettings } from "../account/settings";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, isoWeekday, type IsoDate } from "../engines/time";
import { readSpans, SLEEP_KINDS } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { loadDays } from "./index";
import { readClock } from "./read";
import { readWaterWeek } from "./water-read";

const FIRST = "2026-11-01";
const SPAN = 40;
// a seeded random (mulberry32): the same voci on every run, a failure repeatable
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("the water box's one read (FD-72, MOD-65)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const theirs = new Set<string>();
  const rnd = random(72);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
  const dayOf = () => addDays(FIRST, Math.floor(rnd() * SPAN));

  /** One voce at a random hour of its day, its values as given. */
  async function entry(
    who: Owner,
    kind: string,
    day: IsoDate,
    hours: number,
    values: Record<string, string> = {},
  ) {
    const start = new Date(`${day}T00:00:00Z`);
    start.setUTCMinutes(Math.floor(rnd() * 24 * 60));
    const timed = rnd() < 0.9;
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind,
        day,
        status: pick(["done", "done", "done", "planned", "skipped"] as const),
        startAt: timed ? start : null,
        endAt: timed && hours > 0 ? new Date(start.getTime() + hours * 3_600_000) : null,
        deletedAt: rnd() < 0.05 ? new Date() : null,
      })
      .returning({ id: s.entries.id });
    const id = row!.id;
    if (who === b) theirs.add(id);
    for (const [field, num] of Object.entries(values))
      await db.insert(s.entryValues).values({ userId: who.id, entryId: id, field, num });
  }

  beforeAll(async () => {
    ({ db, close } = (await createTestDb()) as never as {
      db: Db;
      close: () => Promise<void>;
    });
    a = ownerFromVerifiedSession(await createTestUser(db as never, "a@example.invalid"));
    b = ownerFromVerifiedSession(await createTestUser(db as never, "b@example.invalid"));
    const settings = { birthYear: null, heightCm: null, timeZone: "Europe/Rome" };
    await saveSettings(db, a, { ...settings, sex: "male", boundaryMin: 240 });
    await saveSettings(db, b, { ...settings, sex: "female", boundaryMin: 180 });
    for (const who of [a, b])
      for (let k = 0; k < 160; k++) {
        const kind = pick(["water", "water", "session", "sleep", "nap", "meal"] as const);
        const day = dayOf();
        if (kind === "water")
          await entry(who, kind, day, 0, { ml: pick(["250", "500"]) });
        else if (kind === "session")
          await entry(who, kind, day, rnd() * 2, {
            ...(rnd() < 0.5 ? { durationMin: String(20 + Math.floor(rnd() * 80)) } : {}),
          });
        else if (kind === "sleep") await entry(who, kind, day, 5 + rnd() * 4);
        else if (kind === "nap") await entry(who, kind, day, rnd());
        else await entry(who, kind, day, 0.5);
      }
  });
  afterAll(async () => close());

  /** What Oggi read before the one read: the days, the sleep pieces and the sex, apart. */
  async function before(
    date: IsoDate,
    days: [IsoDate, IsoDate],
    nights: [IsoDate, IsoDate],
  ) {
    const known = await readClock(db, a);
    const [d, n, profile] = await Promise.all([
      loadDays(db, a, days[0], days[1], known),
      readSpans(db, a, SLEEP_KINDS, nights[0], nights[1]),
      readSettings(db, a),
    ]);
    return {
      days: d,
      nights: n,
      clock: known.clock,
      weights: known.weights,
      sex: profile.sex,
    };
  }

  it("FD-72, MOD-65: the box's own frame — its week to the day, the nights from 8 days before the week to the day after", async () => {
    for (let k = 0; k < 12; k++) {
      const date = dayOf();
      const monday = addDays(date, 1 - isoWeekday(date));
      const got = await readWaterWeek(db, a, date);
      expect(got).toEqual(
        await before(date, [monday, date], [addDays(monday, -8), addDays(date, 1)]),
      );
      expect(got.days[0]!.day).toBe(monday);
      expect(got.days.at(-1)!.day).toBe(date);
    }
  });

  it("FD-72, MOD-65: Oggi's wider frames ride on the same read, equal to its three reads of before", async () => {
    for (let k = 0; k < 12; k++) {
      const date = dayOf();
      const week0 = addDays(date, 1 - isoWeekday(date));
      // the page's `to`: the viewed day, or later in its week up to today
      const to = addDays(date, Math.floor(rnd() * (8 - isoWeekday(date))));
      const known = await readClock(db, a);
      const got = await readWaterWeek(db, a, date, {
        known,
        days: { from: addDays(date, -13), to },
        nights: { from: addDays(date, -14), to: addDays(to, 1) },
      });
      // day-page.tsx's frames before this slice, as written there
      const old = await before(
        date,
        [[week0, addDays(date, -13)].sort()[0]!, to],
        [[addDays(week0, -8), addDays(date, -14)].sort()[0]!, addDays(to, 1)],
      );
      expect(got).toEqual(old);
    }
  });

  it("FD-72, MOD-65: reads only its owner's rows (DT-30), and his settings", async () => {
    const got = await readWaterWeek(db, a, addDays(FIRST, SPAN - 1), {
      days: { from: FIRST, to: addDays(FIRST, SPAN) },
    });
    const ids = got.days.flatMap((d) => [...d.timed, ...d.untimed].map((i) => i.id));
    expect(ids.length).toBeGreaterThan(50);
    expect(ids.filter((id) => theirs.has(id))).toEqual([]);
    expect(got.sex).toBe("male");
    expect((await readWaterWeek(db, b, FIRST)).sex).toBe("female");
  });
});
