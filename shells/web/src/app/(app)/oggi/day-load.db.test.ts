/**
 * Oggi's day read on the device equals the server's (ADR-0070, W-237 A1; floors.md 5): one
 * loader (`loadDay`), two databases. The second is made as the first load makes it — `readLoad`,
 * the JSON the route sends, `takeLoad` over the worker's own migrations — and again with every
 * table's rows in another order, as a device fed by syncs holds them. The whole answer is
 * compared, in order, after the copy a worker's message makes of it (`structuredClone`).
 *
 * The days: the scenes named in `SCENES` and random ones of two random people (`seedEntries`,
 * `seedTraining`, a Piano), each asked as today, past and future.
 */
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrateDevice } from "@lifeos/app/device/migrate";
import type { Area } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { addDays, isoWeekday, type IsoDate } from "@lifeos/core/engines/time";
import { createRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { setBlockWhat } from "@lifeos/core/plans";
import { FIRST, seedEntries, seedTraining, SPAN } from "@lifeos/core/read/seed";
import { loadAnswer, readLoad } from "@lifeos/core/sync/load";
import { takeLoad } from "@lifeos/core/sync/outbox";
import { act } from "@lifeos/core/verbs";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { loadDay, type DayRead } from "./day-load";

/** The scenes' days: after the random ones, so each holds only what its scene says. */
const AFTER = addDays(FIRST, SPAN + 20);
const SCENES = {
  empty: AFTER,
  water: addDays(AFTER, 1),
  meals: addDays(AFTER, 2),
  gym: addDays(AFTER, 3),
  sleep: addDays(AFTER, 4),
} as const;
type Scene = keyof typeof SCENES;
const at = (day: IsoDate, hhmm: string) => new Date(`${day}T${hhmm}:00Z`);

let server: Db;
const closes: (() => Promise<void>)[] = [];
type Person = { owner: Owner; device: Db; shuffled: Db };
const people: Person[] = [];

/** One person: random voci and sessions, a Piano, the scenes. */
async function person(email: string, seed: number): Promise<Owner> {
  const owner = ownerFromVerifiedSession(await createTestUser(server as never, email));
  const mine = { userId: owner.id };
  await server.insert(s.settings).values({
    ...mine,
    timezone: "Europe/Rome",
    sex: "male",
    birthYear: 1995,
    heightCm: "178.0",
  });
  await seedEntries(server, owner, seeded(seed), 220);
  const { exercises, routines } = await seedTraining(server, owner, seeded(seed + 1), 60);
  const [oats] = await server
    .insert(s.catalogItems)
    .values({ ...mine, catalog: "food", name: "Avena" })
    .returning({ id: s.catalogItems.id });
  const line = {
    itemId: oats!.id,
    productId: null,
    name: "Avena",
    quantity: "80",
    unit: "g",
    per100: { kcal: "370", protein: "13", carbs: "60", fat: "7" },
  };
  const meal = await createRecipe(server, owner, "Colazione", [line]);
  const logged = async (
    kind: string,
    day: IsoDate,
    more: Partial<typeof s.entries.$inferInsert> = {},
    values: Record<string, { num?: string; text?: string }> = {},
  ) => {
    const [e] = await server
      .insert(s.entries)
      .values({ ...mine, kind, day, status: "done", startAt: at(day, "11:00"), ...more })
      .returning({ id: s.entries.id });
    for (const [field, v] of Object.entries(values))
      await server.insert(s.entryValues).values({ ...mine, entryId: e!.id, field, ...v });
    return e!.id;
  };
  await logged("water", SCENES.water, {}, { ml: { num: "500" } });
  // a pasto eaten, the same kept in his Elenco, one planned
  for (const status of ["done", "planned"] as const) {
    const hour = status === "done" ? "07:30" : "19:00";
    const id = await logged("meal", SCENES.meals, {
      status,
      itemId: status === "done" ? meal : null,
      startAt: at(SCENES.meals, hour),
    });
    for (let position = 0; position < 2; position++) {
      const [l] = await server
        .insert(s.entryLines)
        .values({
          ...mine,
          entryId: id,
          position,
          itemId: oats!.id,
          name: "Avena",
          quantity: "60",
          unit: "g",
        })
        .returning({ id: s.entryLines.id });
      for (const [field, num] of Object.entries(line.per100))
        await server
          .insert(s.entryLineValues)
          .values({ ...mine, lineId: l!.id, field, num });
    }
  }
  const gym = await logged("session", SCENES.gym, {
    itemId: routines[0]!,
    endAt: at(SCENES.gym, "12:00"),
  });
  for (const [k, itemId] of exercises.slice(0, 2).entries()) {
    const child = await logged(
      "session_exercise",
      SCENES.gym,
      { parentId: gym, itemId },
      { position: { num: String(k) } },
    );
    for (let position = 0; position < 3; position++)
      await server.insert(s.trainingSets).values({
        ...mine,
        entryId: child,
        position,
        done: true,
        warmup: position === 0,
        reps: 8,
        loadKg: "50",
      });
  }
  await logged("sleep", SCENES.sleep, {
    startAt: at(addDays(SCENES.sleep, -1), "22:30"),
    endAt: at(SCENES.sleep, "06:15"),
  });
  // a Piano: a pasto and a routine every day, a type with what it needs to be written
  for (const what of [
    { items: [{ id: meal, quantity: 1 }] },
    { items: [{ id: routines[1]!, quantity: null }] },
    { kind: "water", defaults: { ml: "500" } },
  ] as Parameters<typeof setBlockWhat>[3][]) {
    const got = await act(server, owner, "create", "block", null, {
      name: `Blocco ${JSON.stringify(what).length}`,
      values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "13:00" },
    });
    if (!got.ok) throw new Error(got.refused);
    expect(await setBlockWhat(server, owner, got.id, what)).toBe("ok");
  }
  return owner;
}

/** A device holding the owner's rows, as its first load takes them; `r`: in another order. */
async function deviceOf(owner: Owner, r: Seeded | null): Promise<Db> {
  const client = new PGlite();
  closes.push(() => client.close());
  const db = drizzle(client, { schema: s }) as unknown as Db;
  await migrateDevice(db);
  const load = loadAnswer.parse(
    JSON.parse(JSON.stringify(await readLoad(server, owner))),
  );
  if (r)
    for (const rows of Object.values(load.tables)) {
      for (let i = rows.length - 1; i > 0; i--) {
        const j = r.int(0, i);
        [rows[i], rows[j]] = [rows[j]!, rows[i]!];
      }
    }
  await takeLoad(db, { owner: load.owner, tables: load.tables as never }, "phone");
  return db;
}

type Asked = { date: IsoDate; now: Date; area: Area };
const read = async (db: Db, owner: Owner, a: Asked, write = false) =>
  loadDay(db, owner, { ...a, known: await readClock(db, owner), write });

/** The days asked: each scene as today, yesterday and tomorrow; borders; random ones. */
function sample(): Asked[] {
  const r = seeded(237);
  const out: Asked[] = [];
  const ask = (date: IsoDate, today: IsoDate, hhmm: string, area: Area = "oggi") =>
    out.push({ date, now: at(today, hhmm), area });
  for (const day of Object.values(SCENES)) {
    ask(day, day, "17:30");
    ask(day, addDays(day, 1), "09:00");
    ask(day, addDays(day, -1), "20:00");
  }
  // a week's first and last day, a month's; the hours round his day's end (04:00 in Rome)
  const monday = addDays(FIRST, 15 - isoWeekday(FIRST));
  for (const day of [monday, addDays(monday, 6), "2026-11-30", "2026-12-01"]) {
    ask(day, day, "02:59");
    ask(day, day, "03:01");
    ask(day, addDays(day, 3), "12:00");
  }
  for (const area of ["corpo", "cibo", "mente", "soldi"] as Area[])
    ask(SCENES.gym, SCENES.gym, "18:00", area);
  // days to come, never opened: their Piano is computed, not written
  for (let k = 1; k <= 4; k++) ask(addDays(AFTER, 9 + 2 * k), addDays(AFTER, 9), "10:00");
  for (let i = 0; i < 24; i++) {
    const date = addDays(FIRST, r.int(8, SPAN + 2));
    const hhmm = `${String(r.int(3, 22)).padStart(2, "0")}:${String(r.int(0, 59)).padStart(2, "0")}`;
    ask(date, r.next() < 0.5 ? date : addDays(date, r.int(-2, 9)), hhmm);
  }
  return out;
}
const asked = sample();
const said = (a: Asked) => `${a.area} ${a.date} at ${a.now.toISOString()}`;

describe("Oggi's day on the device is the server's (ADR-0070, W-237 A1)", () => {
  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    closes.push(t.close);
    server = t.db as unknown as Db;
    for (const [email, seed] of [
      ["a@example.invalid", 231],
      ["b@example.invalid", 241],
    ] as const) {
      const owner = await person(email, seed);
      // the server's page opened first on each day: its Piano and week written, then the load
      for (const a of asked) await read(server, owner, a, true);
      people.push({
        owner,
        device: await deviceOf(owner, null),
        shuffled: await deviceOf(owner, seeded(seed + 2)),
      });
    }
  }, 300_000);
  afterAll(async () => {
    for (const c of closes) await c();
  });

  const met = { days: 0, rows: 0, water: 0, scored: 0, cubes: 0, planned: 0, energy: 0 };
  const count = (d: DayRead) => {
    met.days += 1;
    if (d.rows.length + d.untimed.length) met.rows += 1;
    if (d.water?.drinks.length) met.water += 1;
    if (d.score) met.scored += 1;
    if ([...d.rows, ...d.untimed].some((x) => x.cube)) met.cubes += 1;
    if (d.planned.length) met.planned += 1;
    if (d.energy) met.energy += 1;
  };

  it("every asked day: the whole answer equal, the page's own (it writes) too", async () => {
    for (const { owner, device } of people)
      for (const a of asked) {
        const page = await read(server, owner, a, true);
        const here = structuredClone(await read(device, owner, a));
        expect(here, said(a)).toEqual(page);
        count(here);
      }
    expect(met.days).toBe(asked.length * 2);
    // enough of each really drawn
    expect(Math.min(...Object.values(met)), JSON.stringify(met)).toBeGreaterThan(5);
  }, 300_000);

  it("the same with every table's rows held in another order", async () => {
    for (const { owner, shuffled } of people)
      for (const a of asked)
        expect(structuredClone(await read(shuffled, owner, a)), said(a)).toEqual(
          await read(server, owner, a),
        );
  }, 300_000);

  it("the scenes hold what they say", async () => {
    const [{ owner, device }] = people as [Person];
    const scene = (k: Scene) =>
      read(device, owner, {
        date: SCENES[k],
        now: at(addDays(AFTER, 9), "10:00"),
        area: "oggi",
      });
    const kinds = (d: DayRead) =>
      [...d.rows, ...d.untimed].filter((x) => x.status === "done").map((x) => x.type);
    expect(kinds(await scene("empty"))).toEqual([]);
    const water = await scene("water");
    expect([kinds(water), water.water!.drinks.length]).toEqual([[], 1]);
    expect(kinds(await scene("meals"))).toEqual(["meal"]);
    expect(kinds(await scene("gym"))).toEqual(["session"]);
    expect(kinds(await scene("sleep"))).toEqual(["sleep"]);
  });

  it("a day the server never opened: drawn, nothing written (the device only reads)", async () => {
    const [{ owner, device }] = people as [Person];
    const day = addDays(AFTER, 40);
    const before = await readLoad(device, owner);
    const d = await read(device, owner, {
      date: day,
      now: at(day, "09:00"),
      area: "oggi",
    });
    expect(d.planned.length).toBeGreaterThan(0);
    expect(await readLoad(device, owner)).toEqual(before);
  });
});
