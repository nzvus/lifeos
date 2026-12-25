/**
 * Oggi's water box on the device (FD-73, PAT-99, PAT-21; DT-60, DT-66; change
 * `2026-12-18-acqua-local`, slice 8, Q-588 (a), proposal «Decided here» 1 and 3): the page's
 * asks as the worker answers them (`@lifeos/app/device/asks`) on a «phone» — PGlite in memory,
 * the worker's migrations, the device loaded from a «server» through the routes' real handlers —
 * and the box computed from the device's read by the server's own `waterView`.
 */
import { PGlite } from "@electric-sql/pglite";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Asks, type Answered, type AskBody } from "@lifeos/app/device/asks";
import type { WaterView } from "@lifeos/app/day/water";
import { Device, overHttp } from "@lifeos/app/device/device";
import { migrateDevice } from "@lifeos/app/device/migrate";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { foodIds } from "@lifeos/core/day/food-ids";
import { readFoodEstimates } from "@lifeos/core/food/catalog";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import { readClock } from "@lifeos/core/day/read";
import { logThing } from "@lifeos/core/things/log";
import { kindKey } from "@lifeos/core/things/things";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { ownerTables } from "@lifeos/core/verbs/property";
import { WATER_SAY, waterView } from "@/features/day/score";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));

const { POST } = await import("./route");
const { GET } = await import("./load/route");

const TODAY = "2026-12-18";
const NOW = "2026-12-18T09:00:00.000Z";

let server: Db;
const closes: (() => Promise<void>)[] = [];
beforeAll(async () => {
  const t = await createTestDb();
  closes.push(t.close);
  server = t.db as unknown as Db;
  state.db = server;
});
afterAll(async () => {
  for (const c of closes) await c();
});

let people = 0;
/** A person on the server, and a phone signed in as him: the device, its asks, its sends. */
async function phone(load = true, sex: "male" | null = null) {
  const o: Owner = ownerFromVerifiedSession(
    await createTestUser(server as never, `w${++people}@example.test`),
  );
  if (sex)
    await server
      .insert(s.settings)
      .values({ userId: o.id, sex })
      .onConflictDoUpdate({ target: s.settings.userId, set: { sex } });
  const client = new PGlite();
  closes.push(() => client.close());
  const db = drizzle(client, { schema: s }) as unknown as Db;
  await migrateDevice(db);
  const get = (async (url: string, init?: RequestInit) => {
    state.session = { user: { id: o.id } };
    return url === "/api/sync/load"
      ? GET()
      : POST(new Request("http://localhost" + url, init));
  }) as typeof fetch;
  // as the worker: a load or a sync that brings rows drops the week the asks keep
  let forget = () => {};
  const device = new Device(db, overHttp(get), {
    later: () => () => {},
    took: () => forget(),
  });
  await device.open();
  if (load) await device.kick();
  let kicks = 0;
  const asks = new Asks(
    db,
    () => device.owner(),
    () => void kicks++,
  );
  forget = () => asks.forget();
  /** The box as a fresh worker draws it: the whole week read again, nothing kept. */
  const fresh = async (day = TODAY) => {
    const r = await new Asks(
      db,
      () => device.owner(),
      () => {},
    ).answer({
      day,
      now: NOW,
      say: WATER_SAY,
      do: "read",
    });
    if (!("view" in r)) throw new Error("not answered");
    return r.view;
  };
  /** An ask as the page sends it: the day (today unless said), the page's clock, the words. */
  const raw = (a: AskBody & { day?: string }): Promise<Answered> =>
    asks.answer({ day: TODAY, now: NOW, say: WATER_SAY, ...a });
  const answer = async (a: AskBody & { day?: string }) => {
    const r = await raw(a);
    if (!("view" in r)) throw new Error("not answered: " + JSON.stringify(r));
    return r;
  };
  return { o, db, device, raw, answer, fresh, kicks: () => kicks };
}

/** The server's page's box, drawn from its own rows (`day-page.tsx`: its `waterView`). */
async function boxOf(o: Owner): Promise<WaterView> {
  const read = await readWaterWeek(server, o, TODAY);
  const ids = read.days.flatMap(foodIds);
  return waterView(read.days, {
    foods: await readFoodEstimates(server, o, ids, []),
    date: TODAY,
    clock: read.clock,
    nights: read.nights,
    sex: read.sex,
    now: 600,
    weights: read.weights,
  });
}

/** A meal of the day on the server: a food with its water, one with no value. */
async function eats(o: Owner) {
  const foods = await server
    .insert(s.catalogItems)
    .values(["Mela", "Pane"].map((name) => ({ userId: o.id, catalog: "food", name })))
    .returning({ id: s.catalogItems.id, name: s.catalogItems.name });
  await server
    .insert(s.catalogValues)
    .values({ userId: o.id, itemId: foods[0]!.id, field: "water", num: "85" });
  const [meal] = await server
    .insert(s.entries)
    .values({ userId: o.id, kind: "meal", day: TODAY, status: "done" })
    .returning({ id: s.entries.id });
  await server.insert(s.entryLines).values(
    foods.map((f, position) => ({
      userId: o.id,
      entryId: meal!.id,
      position,
      itemId: f.id,
      name: f.name,
      quantity: "400",
      unit: "g",
    })),
  );
}

const drinksOn = (db: Db, o: Owner) =>
  db
    .select({ id: s.entries.id, ml: s.entryValues.num })
    .from(s.entries)
    .innerJoin(s.entryValues, eq(s.entryValues.entryId, s.entries.id))
    .where(
      and(
        ownedBy(s.entries, o),
        isNull(s.entries.deletedAt),
        eq(s.entryValues.field, "ml"),
      ),
    );

describe("the water box on the device (FD-73, PAT-99; Q-588 (a))", () => {
  it("before the first load the device answers off: the page keeps the server's actions", async () => {
    const p = await phone(false);
    expect(await p.raw({ do: "read" })).toEqual({ off: true });
    expect(await p.raw({ do: "add", ml: 250 })).toEqual({ off: true });
    expect(p.kicks()).toBe(0);
  });

  it("+250 and +500 are water voci drawn at once from the answer; the sync puts them on the server, the same box there", async () => {
    const p = await phone();
    expect((await p.answer({ do: "read" })).view.drinks).toEqual([]);
    const a = await p.answer({ do: "add", ml: 250 });
    expect(a.value).toMatchObject({
      id: expect.any(String),
      undo: expect.stringMatching(/^device:/),
    });
    expect(a.view.drunk).toBe(0.25);
    const b = await p.answer({ do: "add", ml: 500 });
    const box = b.view;
    expect(box.drunk).toBe(0.75);
    // the dock's two glasses only (PAT-99), never a day to come
    expect((await p.answer({ do: "add", ml: 300 as 250 })).value).toBeNull();
    expect((await p.answer({ do: "add", day: "2026-12-19", ml: 250 })).value).toBeNull();
    expect(p.kicks()).toBe(4);
    expect(await drinksOn(server, p.o)).toEqual([]);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    expect((await drinksOn(server, p.o)).map((d) => Number(d.ml)).sort()).toEqual([
      250, 500,
    ]);
    // the server's page draws the same box from its own rows
    expect(await boxOf(p.o)).toEqual(box);
  });

  it("the water in the food is in the device's box as in the server's, kept over a tap (FD-71)", async () => {
    const p = await phone(false, "male");
    await eats(p.o);
    await p.device.kick();
    const read = (await p.answer({ do: "read" })).view;
    expect(read).toEqual(await boxOf(p.o));
    // 400 g at 85 %; the bread's is said as missing, never 0
    expect(read.had).toBeCloseTo(0.34);
    expect(read.need).toBe(2.5);
    expect(read.grown!.say).toContain("1 cibo senza dato");
    const tapped = (await p.answer({ do: "add", ml: 250 })).view;
    expect(tapped.had).toBeCloseTo(0.59);
    expect(await p.fresh()).toEqual(tapped);
    await p.device.kick();
    expect(await boxOf(p.o)).toEqual(tapped);
  });

  it("a drink's ml, time and removal are written on the device and reach the server", async () => {
    const p = await phone();
    const a = await p.answer({ do: "add", ml: 250 });
    const id = (a.value as { id: string }).id;
    expect((await p.answer({ do: "setMl", id, ml: 400 })).value).toBe(250);
    const t = await p.answer({ do: "setTime", id, minute: 8 * 60 });
    expect(t.value).toMatchObject({ undo: expect.stringMatching(/^device:/) });
    const box = t.view;
    expect(box.drinks).toEqual([{ id, time: "08:00", ml: 400 }]);
    await p.device.kick();
    expect(await boxOf(p.o)).toEqual(box);
    const r = await p.answer({ do: "remove", id });
    expect(r.view.drinks).toEqual([]);
    await p.device.kick();
    expect(await drinksOn(server, p.o)).toEqual([]);
  });
});

describe("«Annulla» on the device (PAT-21; «Decided here» 3)", () => {
  it("each write reverted exactly, once; the revert reaches the server as any write", async () => {
    const p = await phone();
    const kept = await p.answer({ do: "add", ml: 500 });
    const id = (kept.value as { id: string }).id;
    await p.device.kick();
    const before = await ownerTables(p.db, p.o);
    const undoOf = (x: { value: unknown }) => (x.value as { undo: string }).undo;
    const writes: AskBody[] = [
      { do: "add", ml: 250 },
      { do: "setTime", id, minute: 7 * 60 },
      { do: "remove", id },
    ];
    for (const w of writes) {
      const token = undoOf(await p.answer(w));
      expect(await ownerTables(p.db, p.o)).not.toEqual(before);
      const back = await p.answer({ do: "revert", token });
      expect(back.value).toBe(true);
      expect(await ownerTables(p.db, p.o)).toEqual(before);
      // a token is used once; one the device never made is not its own
      expect((await p.answer({ do: "revert", token })).value).toBe(false);
    }
    expect((await p.answer({ do: "revert", token: "device:x" })).value).toBe(false);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    const { timings: _a, ...phoneRows } = await ownerTables(p.db, p.o);
    const { timings: _b, ...serverRows } = await ownerTables(server, p.o);
    expect(phoneRows).toEqual(serverRows);
  });
});

describe("the week kept between asks (Q-598 (a))", () => {
  it("after each of 60 random writes and «Annulla», the box equals a fresh worker's whole read", async () => {
    const p = await phone(true, "male");
    let seed = 598;
    const pick = (n: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % n;
    const ids: string[] = [];
    const tokens: string[] = [];
    const days = [TODAY, "2026-12-16"];
    for (let k = 0; k < 60; k++) {
      const day = days[pick(2)]!;
      const id = ids[pick(ids.length || 1)];
      const n = pick(6);
      const w: AskBody =
        n === 0 || !id
          ? { do: "add", ml: pick(2) ? 250 : 500 }
          : n === 1
            ? { do: "setMl", id, ml: 100 + pick(9) * 50 }
            : n === 2
              ? { do: "setTime", id, minute: pick(2) ? null : 6 * 60 + pick(12) * 60 }
              : n === 3
                ? { do: "remove", id }
                : n === 4 && tokens.length
                  ? { do: "revert", token: tokens.pop()! }
                  : { do: "add", ml: 250 };
      const r = await p.answer({ ...w, day });
      const v = r.value as { id?: string; undo?: string } | null;
      if (v && typeof v === "object" && v.id) ids.push(v.id);
      if (v && typeof v === "object" && v.undo) tokens.push(v.undo);
      expect(r.view, `ask ${k}: ${JSON.stringify(w)} on ${day}`).toEqual(
        await p.fresh(day),
      );
    }
  });

  it("a sync that brings a drink written elsewhere drops the kept week: the next write draws it", async () => {
    const p = await phone(true, "male");
    await p.answer({ do: "add", ml: 250 });
    const before = await p.fresh();
    // the server writes a drink on another day of the week, the phone takes it at its next sync
    const k = await readClock(server, p.o);
    const r = await logThing(
      server,
      p.o,
      { key: kindKey("water"), day: "2026-12-16", minute: null, amount: 750 },
      { clock: k.clock, now: new Date(NOW), today: TODAY, choices: [] },
    );
    expect(r.ok).toBe(true);
    await p.device.kick();
    // the other day is in today's box (the week's drinks), so a kept week would miss it
    expect({ ...(await p.fresh()), drunk: 0 }).not.toEqual({ ...before, drunk: 0 });
    const a = await p.answer({ do: "add", ml: 250 });
    expect(a.view).toEqual(await p.fresh());
  });
});
