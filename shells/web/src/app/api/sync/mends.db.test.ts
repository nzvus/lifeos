/**
 * The mends of the data faults of 24 Dec (`docs/spec/audit-2026-12/data-loss-2026-12-24.md`) on the
 * device's own road (W-237, ADR-0070): the worker's (`Asks`) with the acts the web shell hands it,
 * the sync route between two PGlite. Each rule is core's own test's; here, that the device keeps it
 * and the server then holds the same. Made-up data.
 */
import { and, desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { setActs } from "@lifeos/app/device/acts";
import { Asks } from "@lifeos/app/device/asks";
import { bandFacts } from "@lifeos/core/band";
import { night, none, ROME } from "@lifeos/core/band/test-band";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { createEntry, readEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { saveSet, startSession } from "@lifeos/core/training";
import { BAND_ACTS } from "../../(app)/band-acts";
import { DAY_ACTS } from "../../(app)/oggi/day-acts";
import { drawn, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, owner: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({
  getSession: async () => ({ user: { id: (state.owner as Owner).id } }),
}));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

const DAY = "2026-06-11";
const now = "2026-06-11T10:00:00.000Z";
let server: Db;
let owner: Owner;
let p: Phone;
let asks: Asks;
const closes: (() => Promise<unknown>)[] = [];
let session: string;
/** An old type's blocco: a weighing. */
let weighing: string;
beforeAll(async () => {
  setActs({ ...DAY_ACTS, ...BAND_ACTS } as never);
  const t = await createTestDb();
  closes.push(t.close);
  state.db = server = t.db as unknown as Db;
  state.owner = owner = ownerFromVerifiedSession(
    await createTestUser(t.db, "mends@example.test"),
  );
  await server.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
  await createEntry(
    server,
    owner,
    {
      kind: "weigh_in",
      day: "2026-06-09",
      startAt: new Date("2026-06-09T05:00:00Z"),
      endAt: null,
      status: "done",
      note: "",
      values: [
        { field: "weightKg", num: "70.5" },
        { field: "waistCm", num: "90" },
      ],
    } as never,
    new Date("2026-06-09T05:00:00Z"),
  );
  const [bench] = await server
    .insert(s.catalogItems)
    .values({ userId: owner.id, catalog: "exercise", name: "Panca piana" })
    .returning({ id: s.catalogItems.id });
  const [b] = await server
    .insert(s.catalogItems)
    .values({ userId: owner.id, catalog: "block", name: "Peso" })
    .returning({ id: s.catalogItems.id });
  weighing = b!.id;
  await server.insert(s.catalogValues).values(
    Object.entries({
      kind: "weigh_in",
      area: "Corpo",
      recurrence: '{"type":"daily"}',
    }).map(([field, text]) => ({ userId: owner.id, itemId: weighing, field, text })),
  );
  session = await startSession(server, owner, {
    day: DAY,
    startAt: new Date("2026-06-11T16:00:00Z"),
    routineId: null,
    exerciseIds: [bench!.id],
  });
  p = await phone(owner, { POST, GET, signIn: () => {} });
  closes.push(p.close);
  await p.device.kick();
  asks = new Asks(
    p.db,
    () => p.device.owner(),
    () => {},
  );
}, 120_000);
afterAll(async () => {
  for (const c of closes) await c();
});

const act = async (name: string, ...args: unknown[]) => {
  const a = await asks.answerAct({ name, args, now });
  if (!("value" in a)) throw new Error(JSON.stringify(a));
  return a.value;
};
/** Sent, and the server's rows the device's. */
const inStep = async () => {
  await p.settle();
  expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
  expect(await drawn(server, owner)).toEqual(await drawn(p.db, owner));
};

it("a tap on «Peso» repeats the kg alone, never the last waist (MOD-12)", async () => {
  const picked = await act("logPick", "kind:weigh_in", DAY, 540);
  expect(picked).toMatchObject({ id: expect.any(String) });
  const { id } = picked as { id: string };
  expect((await readEntry(p.db, owner, id))!.values).toEqual({ weightKg: "70.5000" });
  await inStep();
});

it("«Peso» planned by hand, or by its blocco's ring, holds no number; ticked, none; typed, it (MOD-12)", async () => {
  const says = async (id: string) => {
    await inStep();
    const [here, there] = await Promise.all(
      [p.db, server].map((db) => readEntry(db, owner, id)),
    );
    expect(there).toEqual(here);
    return [here!.status, here!.values["weightKg"]];
  };
  const picked = await act("logPick", "kind:weigh_in", DAY, 1200);
  const { id } = picked as { id: string };
  expect(await says(id)).toEqual(["planned", undefined]);
  expect(await act("changeStatus", id, "done")).toMatchObject({ was: "planned" });
  expect(await says(id)).toEqual(["done", undefined]);
  await act("saveEntryNum", id, "weightKg", 69.8);
  expect(await says(id)).toEqual(["done", "69.8000"]);
  // typed before any tick: typing it is the measuring, and one «Annulla» takes both back
  const later = (await act("logPick", "kind:weigh_in", DAY, 1260)) as { id: string };
  await act("saveEntryNum", later.id, "weightKg", 69.9);
  expect(await says(later.id)).toEqual(["done", "69.9000"]);
  // an old type's blocco, its ring tapped
  const ring = await act("logPick", "kind:weigh_in", DAY, 420, weighing);
  expect(await says((ring as { id: string }).id)).toEqual(["done", undefined]);
});

it("a session given a past hour is not done till it is finished (MOD-15, TR-07)", async () => {
  expect(await act("setTime", session, 8 * 60)).not.toBeNull();
  const [e] = await p.db.select().from(s.entries).where(eq(s.entries.id, session));
  expect([e!.status, e!.startAt?.toISOString()]).toEqual([
    "planned",
    "2026-06-11T06:00:00.000Z",
  ]);
  await inStep();
});

it("a band's night whose bed was corrected keeps the bed and still gets its waking (BD-44)", async () => {
  const facts = (wake: string) =>
    bandFacts(
      { ...none, nights: [night("2026-06-10T21:00Z", wake)] },
      { owner: owner.id, clock: ROME },
    );
  expect(await act("putBand", facts("2026-06-11T04:00Z"))).toEqual({ is: "ok" });
  const read = async () => {
    const [e] = await p.db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.userId, owner.id), eq(s.entries.kind, "sleep")))
      .orderBy(desc(s.entries.day));
    return e!;
  };
  const { id } = await read();
  await act("setEnd", id, "start", 22 * 60 + 30);
  await act("putBand", facts("2026-06-11T05:30Z"));
  const e = await read();
  expect([e.id, e.startAt?.toISOString(), e.endAt?.toISOString()]).toEqual([
    id,
    "2026-06-10T20:30:00.000Z",
    "2026-06-11T05:30:00.000Z",
  ]);
  await inStep();
});

/** The rows an id names: on the device, on the server. */
const named = async (id: string) =>
  Promise.all(
    [p.db, server].map((db) => db.select().from(s.entries).where(eq(s.entries.id, id))),
  );

it("an add whose answer was lost, tapped again with its id, is stored once (devices-4, ADR-0070)", async () => {
  const adds: [string, ...unknown[]][] = [
    ["addWater", DAY, 250],
    ["logPick", "kind:weigh_in", DAY, 600, undefined],
    ["makeEstimate", "Pizza", DAY, 780],
  ];
  for (const [name, ...args] of adds) {
    const id = crypto.randomUUID();
    const count = async () => (await p.db.select().from(s.entries)).length;
    const before = await count();
    expect(await act(name, ...args, { id }), name).toMatchObject({ id });
    expect(await act(name, ...args, { id }), name).toMatchObject({ id, undo: null });
    expect((await count()) - before, name).toBe(1);
    await inStep();
    expect((await named(id)).map((r) => r.length)).toEqual([1, 1]);
  }
});

it("an add the device kept and the server took too, by its one id, is one (devices-4)", async () => {
  const id = crypto.randomUUID();
  // stored here, its answer lost; the page then falls back on the server's action
  await act("addWater", DAY, 500, { id });
  const { logThing } = await import("@lifeos/core/things");
  await logThing(
    server,
    owner,
    { key: "kind:water", day: DAY as never, minute: null, amount: 500 },
    { clock: ROME, now: new Date(now), today: DAY as never, choices: [], id },
  );
  await inStep();
  expect((await named(id)).map((r) => r.length)).toEqual([1, 1]);
});

it("a page left open over the night: a tap is of the day it is now (time-1)", async () => {
  const late = async (tap?: object) => {
    const a = await asks.answerAct({
      name: "addWater",
      args: [DAY, 250, tap],
      now: "2026-06-12T07:00:00.000Z",
    });
    const made = (a as unknown as { value: { id: string; day?: string } }).value;
    const [e] = (await named(made.id))[0]!;
    return [made.day, e!.day];
  };
  expect(await late({ drawnToday: true })).toEqual(["2026-06-12", "2026-06-12"]);
  // a day gone, opened as such, keeps its own
  expect(await late()).toEqual([undefined, DAY]);
  await inStep();
});

it("«+500» steps go over the count stored since, and it is answered (devices-7)", async () => {
  expect(await act("logSteps", DAY, 6000)).toMatchObject({ count: 6000 });
  expect(await act("logSteps", DAY, { by: 500, shown: 4000 })).toMatchObject({
    count: 6500,
  });
  await inStep();
});

it("a fact its binned row lacks is named, so the phone sends it again (band-2)", async () => {
  const facts = (wake: string) =>
    bandFacts(
      { ...none, nights: [night("2026-06-08T21:00Z", wake)] },
      { owner: owner.id, clock: ROME },
    );
  await act("putBand", facts("2026-06-09T04:00Z"));
  const [e] = await p.db
    .select()
    .from(s.entries)
    .where(and(eq(s.entries.kind, "sleep"), eq(s.entries.day, "2026-06-09")));
  await act("removeEntry", e!.id);
  const again = await act("putBand", facts("2026-06-09T05:30Z"));
  expect(again).toMatchObject({ is: "ok", behind: [expect.any(String)] });
  await inStep();
});

it("a number typed on an estimate is its total, whatever its porzioni (estimates-3)", async () => {
  const { id } = (await act("makeEstimate", "Lasagne", DAY, 800)) as { id: string };
  await act("saveEntryNum", id, "stima:kcal", 300);
  await act("setServings", id, "2");
  await act("saveEntryNum", id, "stima:kcal", 700);
  const [l] = await p.db
    .select({ per100: s.entryLineValues.num, grams: s.entryLines.quantity })
    .from(s.entryLineValues)
    .innerJoin(s.entryLines, eq(s.entryLineValues.lineId, s.entryLines.id))
    .where(and(eq(s.entryLines.entryId, id), eq(s.entryLineValues.field, "kcal")));
  expect((Number(l!.per100) * Number(l!.grams) * 2) / 100).toBeCloseTo(700, 1);
  await inStep();
});

it("a session begun, here or on the server meanwhile, stays when the planned are taken out (PL-44)", async () => {
  const tenReps = {
    ...({ reps: 10, loadKg: "60", loadEntry: "total", rir: null } as const),
    ...{ durationS: null, warmup: false },
  };
  const next = async () => {
    const [bench] = await server
      .select({ id: s.catalogItems.id })
      .from(s.catalogItems)
      .where(eq(s.catalogItems.catalog, "exercise"));
    const id = await startSession(server, owner, {
      ...{ day: DAY, startAt: new Date("2026-06-11T17:00:00Z"), routineId: null },
      exerciseIds: [bench!.id],
    });
    await inStep();
    const [kid] = await server
      .select({ id: s.entries.id })
      .from(s.entries)
      .where(eq(s.entries.parentId, id));
    return { id, kid: kid!.id };
  };
  const set = (kid: string) => saveSet(server, owner, kid, 0, tenReps, new Date(now));
  const live = async (db: Db, id: string) =>
    (await db.select().from(s.entries).where(eq(s.entries.id, id)))[0]!.deletedAt ===
    null;

  const known = await next();
  await set(known.kid);
  await inStep();
  expect(await act("removePlanned", [known.id])).toMatchObject({ gone: [] });
  expect(await live(p.db, known.id)).toBe(true);

  const unknown = await next();
  await set(unknown.kid);
  expect(await act("removePlanned", [unknown.id])).toMatchObject({ gone: [unknown.id] });
  await inStep();
  expect([await live(server, unknown.id), await live(p.db, unknown.id)]).toEqual([
    true,
    true,
  ]);
});
