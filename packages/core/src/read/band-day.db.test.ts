// BD-40, BD-44, Q-657 (a): on random days where the band wrote and the user typed too, every
// reader of steps and of nights in core says the same count and the same nights (`band/which.ts`).
// The days the band never wrote are the other `equal-*` tests', unedited. Made-up rows.
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { bandFacts, sleepRead, stepsRead } from "../band";
import { bandOf, sleepRows, stepCounts } from "../band/items";
import { day as summary, minutes, night, none, ROME } from "../band/test-band";
import { putBandVerb } from "../band/write";
import { loadDays, readClock } from "../day";
import {
  asleepBand,
  bandOf as shares,
  readAsleepBand,
  readEntryBand,
} from "../day/hours";
import { readDaysAnd } from "../day/read";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { daySteps } from "../energy/day";
import { readEnergyRows } from "../energy/read";
import { totalByDay } from "../engines/signals";
import { addDays } from "../engines/time";
import { readNumbers, readSpans, SLEEP_KINDS, spansOf } from "../goals/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readQualityEntries, readQualityKinds } from "../quality/read";
import { readUses } from "../things/uses";
import { kindKey } from "../things/things";
import { call } from "../verbs/door";
import { seeded } from "../verbs/property";
import { ask } from "./door";
import { readGoalMeasure } from "./measures";
import { SPAN_FIELD } from "./rows";

const D0 = "2026-06-08";
const DAYS = 6;
const LAST = addDays(D0, DAYS - 1);
const NOW = new Date("2026-06-14T12:00Z");
let db: Db;
let close: () => Promise<void>;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());

const r = seeded(658);
const at = (day: string, min: number) =>
  new Date(Date.parse(day + "T00:00Z") + min * 60_000);

/** A person with the band's days, some typed counts and nights beside them, and days typed alone. */
async function someone(name: string) {
  const o = ownerFromVerifiedSession(await createTestUser(db as never, name));
  const type = async (
    kind: string,
    day: string,
    startAt: Date | null,
    endAt: Date | null,
    steps?: number,
  ) => {
    const [row] = await db
      .insert(entries)
      .values({ userId: o.id, kind, day, status: "done", startAt, endAt })
      .returning({ id: entries.id });
    if (steps !== undefined)
      await db
        .insert(entryValues)
        .values({ userId: o.id, entryId: row!.id, field: "steps", num: String(steps) });
    return row!.id;
  };
  const steps: Record<string, number> = {};
  const nights = [];
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(D0, i);
    for (let k = 0; k < r.int(0, 12); k++)
      steps[at(day, r.int(300, 1300)).toISOString()] = r.int(1, 200);
    const [bed, wake] = [at(day, -r.int(60, 180)), at(day, r.int(240, 330))];
    if (r.next() < 0.7) nights.push(night(bed.toISOString(), wake.toISOString()));
    if (r.next() < 0.6) {
      const off = () => r.pick([0, r.int(-25, 25), r.int(-90, 90)]) * 60_000;
      const [b, w] = [new Date(+bed + off()), new Date(+wake + off())];
      await type("sleep", day, b, w);
    }
    for (let k = 0; k < r.int(0, 2); k++) {
      const start = r.next() < 0.25 ? null : at(day, r.int(300, 1300));
      await type("steps", day, start, null, r.int(0, 3000));
    }
  }
  const from = addDays(D0, r.int(0, 3));
  const facts = bandFacts(
    {
      ...none,
      minutes: minutes(from + "T03:00Z", LAST + "T23:00Z", steps),
      days: [summary(addDays(from, -1) + "T22:00Z", r.int(0, 4000), {}, 8)],
      nights,
    },
    { owner: o.id, clock: ROME },
  );
  const put = await call(db, o, putBandVerb, { facts, now: NOW });
  expect(put).toMatchObject({ ok: true });
  const typedNights = (
    await db.select().from(entries).where(eq(entries.userId, o.id))
  ).filter((e) => e.kind === "sleep" && e.source === "typed").length;
  return { o, typedNights };
}

const counts = (rows: { day: string; n: number }[]) =>
  Object.fromEntries(rows.map((x) => [x.day, x.n]));

async function agree(o: Owner) {
  const { clock } = await readClock(db, o);
  const read = counts(totalByDay(await readNumbers(db, o, "steps", "steps", D0, LAST)));

  // the read door, by the day
  const answer = await ask(db, o, {
    types: ["steps"],
    fields: ["steps"],
    frame: { from: D0, to: LAST },
    per: "day",
    aggregate: { type: "mean" },
  });
  if (!("measures" in answer)) throw new Error("no answer");
  const asked = Object.fromEntries(
    answer.measures[0]!.points.flatMap((p) =>
      p.done.known ? [[p.window.from, Number(p.done.value)]] : [],
    ),
  );
  expect(asked).toEqual(read);
  expect(await readGoalMeasure(db, o, { source: "steps", since: D0 }, LAST)).toBeTruthy();

  // the energy engine: its day's total, with no span on foot
  const rows = await readEnergyRows(db, o, D0, LAST);
  const ofDay = (day: string) =>
    totalByDay(
      rows.steps.flatMap((s) =>
        s.day === day && s.steps != null
          ? [{ day, n: s.steps, at: s.at?.getTime() ?? null }]
          : [],
      ),
    )[0]?.n;
  for (let d = D0; d <= LAST; d = addDays(d, 1)) {
    expect(ofDay(d), d).toBe(read[d]);
    const { total } = daySteps({ ...rows, sessions: [], trips: [] }, d, {
      kg: 70,
      heightCm: 175,
    });
    expect(total ?? undefined, d).toBe(read[d]);
  }

  // a day's voci, as Andamento and the tracker count them
  const days = await loadDays(db, o, D0, LAST);
  const ofItems = days.flatMap((d) =>
    stepCounts(
      d.day,
      [...d.timed, ...d.untimed].filter((i) => i.kind.key === "steps"),
    ),
  );
  expect(counts(totalByDay(ofItems))).toEqual(read);

  // the data's quality: a day of the band's is one entry, its count the day's
  const q = await readQualityEntries(db, o, "steps", "steps", D0, LAST, clock.timeZone);
  const [both, slept] = await readQualityKinds(
    db,
    o,
    [
      { kind: "steps", field: "steps" },
      { kind: "sleep", field: null },
    ],
    D0,
    LAST,
    clock.timeZone,
  );
  expect(both).toEqual(q);
  const banded = new Set(
    days.flatMap((d) =>
      [...d.timed, ...d.untimed]
        .filter((i) => i.kind.key === "steps" && bandOf(i))
        .map(() => d.day),
    ),
  );
  for (const d of banded) {
    const own = q.filter((x) => x.day === d);
    expect(own).toHaveLength(1);
    expect(own[0]!.value).toBe(read[d]);
  }

  // the nights: the spans, the day's own and the energy's
  const spans = await readSpans(db, o, SLEEP_KINDS, D0, LAST);
  const shape = (x: { start: Date; end: Date }) => +x.start + "–" + +x.end;
  const nights = spans.map(shape).sort();
  const slots = rows.sleeps!.map((x) => ({ start: x.start!, end: x.end! }));
  expect(slots.map(shape).sort()).toEqual(nights);
  const items = days.flatMap((d) => [...d.timed, ...d.untimed]);
  expect(sleepRows(items, []).pieces.map(shape).sort()).toEqual(nights);
  // and the read door's minutes of sleep, by the day
  const lengths = await ask(db, o, {
    types: SLEEP_KINDS,
    fields: [SPAN_FIELD],
    frame: { from: D0, to: LAST },
    per: "day",
    aggregate: { type: "sum" },
  });
  if (!("measures" in lengths)) throw new Error("no answer");
  const minutesOf = Object.fromEntries(
    lengths.measures[0]!.points.flatMap((p) =>
      p.done.known ? [[p.window.from, Number(p.done.value)]] : [],
    ),
  );
  const ofSpans: Record<string, number> = {};
  for (const s of spans)
    ofSpans[s.day] = (ofSpans[s.day] ?? 0) + (+s.end - +s.start) / 60_000;
  expect(minutesOf).toEqual(ofSpans);
  const { also } = await readDaysAnd(db, o, LAST, LAST, undefined, {
    types: SLEEP_KINDS,
    from: D0,
    to: LAST,
    status: ["done"],
  });
  expect(spansOf(also).map(shape).sort()).toEqual(nights);
  // each night once: no two of those read meet
  const sorted = [...spans].sort((a, b) => +a.start - +b.start);
  sorted
    .slice(1)
    .forEach((s, i) => expect(+s.start).toBeGreaterThanOrEqual(+sorted[i]!.end));
  const perDay = new Set(slept!.map((x) => x.day));
  expect(perDay.size).toBe(slept!.length);
  // the hours asleep, from the same nights
  expect(await readAsleepBand(db, o, SLEEP_KINDS, clock, LAST)).toEqual(
    asleepBand(spans, clock.timeZone),
  );
  return { read, banded: banded.size, nights: nights.length, items };
}

it("every reader of a band's days says one count and one night", async () => {
  const met = { banded: 0, nights: 0, kept: 0, differ: 0, twice: 0 };
  for (let i = 0; i < 12; i++) {
    const { o, typedNights } = await someone(`p${i}@example.test`);
    const got = await agree(o);
    met.banded += got.banded;
    met.nights += got.nights;
    const s = sleepRows(got.items, []);
    met.kept += s.kept.length;
    met.differ += s.differ.length;
    // the user's own habits hold no row of the band's
    const uses = await readUses(db, o, D0, LAST, ROME);
    expect(uses.filter((u) => u.key === kindKey("sleep"))).toHaveLength(typedNights);
    // the usual hour counts a night once, though it is there twice
    const all = got.items.filter((x) => x.kind.key === "sleep");
    const once = all.filter(
      (x) =>
        !bandOf(x) ||
        !all.some((y) => !bandOf(y) && y.start! < x.end! && y.end! > x.start!),
    );
    const hours = once.map((x) => ({ hour: (x.start!.getUTCHours() + 2) % 24, n: 1 }));
    expect(await readEntryBand(db, o, all[0]!.id, "start", ROME, LAST)).toEqual(
      shares(hours),
    );
    met.twice += all.length - once.length;
  }
  for (const [k, n] of Object.entries(met)) expect(n, k).toBeGreaterThan(5);
  // the rules are the module's, not this test's
  expect(stepsRead([]).length + sleepRead([]).length).toBe(0);
});
