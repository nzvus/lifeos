/**
 * Oggi asked of a device that remembers (W-237 A1; `app/device/memory.ts`): after each write —
 * made on the device, or on the server and brought by a sync — the next ask gives the day its
 * database holds, never the one before. Each ask is compared, whole, with the same loader over
 * the same database with nothing remembered.
 */
import type { PGlite } from "@electric-sql/pglite";
import { and, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AnswersFile, Keeper } from "@lifeos/app/device/answers";
import { MemoryFile } from "@lifeos/app/device/test-file";
import { Memory } from "@lifeos/app/device/memory";
import { readClock } from "@lifeos/core/day";
import { setClosure } from "@lifeos/core/day/closure";
import type { Db } from "@lifeos/core/db/db";
import { keepFor, keptCounts } from "@lifeos/core/db/kept";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { addDays, logicalDay } from "@lifeos/core/engines/time";
import { setEntryNote, setEntryTime, trashEntry } from "@lifeos/core/entries";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { seedEntries, seedTraining, FIRST, SPAN } from "@lifeos/core/read/seed";
import { logEstimate, logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { loadDay } from "../../(app)/oggi/day-load";
import { phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");
const { GET } = await import("./load/route");
const routes = {
  POST,
  GET,
  signIn: (o: Owner) => void (state.session = { user: { id: o.id } }),
};

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = addDays(FIRST, SPAN);
const now = new Date(`${TODAY}T17:30:00Z`);
const read = async (db: Db, o: Owner, date = TODAY, at = now) =>
  loadDay(db, o, {
    date,
    now: at,
    area: "oggi",
    known: await readClock(db, o),
    write: false,
  });

const one = async (db: Db, o: Owner, r: Seeded) =>
  r.pick(
    (
      await db
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(and(ownedBy(s.entries, o), isNull(s.entries.deletedAt)))
        .orderBy(s.entries.id)
    ).map((x) => x.id),
  );
/** What Oggi writes, on the device or on the server. */
const WRITES: Record<string, (db: Db, o: Owner, r: Seeded) => Promise<unknown>> = {
  water: (db, o) =>
    logThing(
      db,
      o,
      { key: "kind:water", day: TODAY, minute: null, amount: 250 },
      { clock, now, today: TODAY, choices: [] },
    ),
  food: (db, o, r) =>
    act(db, o, "create", "food", null, {
      name: `Cibo ${r.int(1, 99_999)}`,
      values: { kcal: r.int(1, 900), protein: 3 },
    } as never),
  estimate: async (db, o, r) =>
    logEstimate(
      db,
      o,
      { name: "Pizza", day: addDays(TODAY, -r.int(0, 3)), minute: null },
      { clock, now, today: TODAY, choices: await readFoodChoices(db, o, TODAY) },
    ),
  time: async (db, o, r) =>
    setEntryTime(db, o, await one(db, o, r), r.int(0, 1439), clock, now),
  note: async (db, o, r) => setEntryNote(db, o, await one(db, o, r), `n${r.int(0, 99)}`),
  trash: async (db, o, r) => trashEntry(db, o, await one(db, o, r)),
  close: (db, o, r) => setClosure(db, o, addDays(TODAY, -r.int(0, 2)), "complete"),
};

let server: Db;
let owner: Owner;
let p: Phone;
let plain: Db;
let memory: Memory;
/** Told each statement that reaches the device's database, before it runs. */
let reached = (_: string) => {};
type Query = (...a: unknown[]) => Promise<unknown>;
const spied = <T extends object>(of: T): T =>
  new Proxy(of, {
    get(t, k) {
      const v = Reflect.get(t, k) as unknown;
      return k === "query"
        ? (...a: unknown[]) => (reached(a[0] as string), (v as Query)(...a))
        : v;
    },
  });
const closes: (() => Promise<unknown>)[] = [];

beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  closes.push(t.close);
  server = t.db as unknown as Db;
  state.db = server;
  owner = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  await server
    .insert(s.settings)
    .values({ userId: owner.id, timezone: "Europe/Rome", sex: "male" });
  await seedEntries(server, owner, seeded(5), 160);
  await seedTraining(server, owner, seeded(6), 30);
  p = await phone(owner, routes);
  closes.push(p.close);
  const client = (p.db as unknown as { $client: PGlite }).$client;
  // the same database with nothing remembered: the client's own query, taken before
  const query = client.query.bind(client);
  plain = drizzle({ query } as unknown as PGlite, { schema: s }) as unknown as Db;
  const transaction = client.transaction.bind(client);
  client.query = ((...a: Parameters<typeof query>) => (
    reached(a[0]),
    query(...a)
  )) as typeof client.query;
  client.transaction = ((f: Parameters<typeof transaction>[0]) =>
    transaction((tx) => f(spied(tx)))) as typeof client.transaction;
  // as the worker: the memory on the client, `kept`'s tools, the tables read
  memory = new Memory(client);
  keepFor(p.db, memory.tools());
  await memory.look();
  await p.device.kick();
}, 120_000);
afterAll(async () => {
  for (const c of closes) await c();
});

describe("the day asked of a device that remembers", () => {
  it("asked again with nothing written: from memory, no select sent, the pieces kept", async () => {
    const first = await read(p.db, owner);
    const [{ asked, passed }, kept] = [{ ...memory.counts }, keptCounts.kept];
    expect(await read(p.db, owner)).toEqual(first);
    // every select of the day is one it may remember: one let pass drops the pieces beside it
    expect(memory.counts).toMatchObject({ asked, passed });
    expect(keptCounts.kept).toBeGreaterThan(kept);
    expect(first).toEqual(await read(plain, owner));
  });

  it("a glass drunk on the device is in the next ask", async () => {
    const before = (await read(p.db, owner)).water?.drunk ?? 0;
    await WRITES["water"]!(p.db, owner, seeded(1));
    expect((await read(p.db, owner)).water?.drunk).toBeCloseTo(before + 0.25);
  });

  it("one drunk elsewhere is in the first ask after the sync that brings it", async () => {
    const before = (await read(p.db, owner)).water?.drunk ?? 0;
    await p.device.kick();
    await WRITES["water"]!(server, owner, seeded(1));
    expect((await read(p.db, owner)).water?.drunk).toBeCloseTo(before);
    await p.device.kick();
    expect((await read(p.db, owner)).water?.drunk).toBeCloseTo(before + 0.25);
  });

  it("a sync that brings nothing leaves the day in memory", async () => {
    await read(p.db, owner);
    await p.device.kick();
    const asked = memory.counts.asked;
    await read(p.db, owner);
    expect(memory.counts.asked).toBe(asked);
  });

  it("28 random writes, here or there: each day asked equal to the plain one", async () => {
    const r = seeded(41);
    const met = new Set<string>();
    for (let i = 0; i < 28; i += 1) {
      const name = Object.keys(WRITES)[i % 7]!;
      const here = r.next() < 0.5;
      await WRITES[name]!(here ? p.db : server, owner, r);
      met.add(`${here} ${name}`);
      if (!here || r.next() < 0.5) await p.device.kick();
      for (const date of [TODAY, addDays(TODAY, -r.int(1, 9))])
        expect(await read(p.db, owner, date), `${i} ${here} ${name} ${date}`).toEqual(
          await read(plain, owner, date),
        );
    }
    expect(met.size).toBeGreaterThan(8);
    expect(p.device.state).toMatchObject({ at: "synced" });
    expect(logicalDay(now, clock)).toBe(TODAY);
  }, 300_000);
});

describe("the day read from what the worker before kept (`app/device/answers.ts`)", () => {
  /** A worker started on the file as a kill left it: its day, its database never to be asked. */
  const started = (bytes: Uint8Array) => {
    const left = new AnswersFile(new MemoryFile(bytes), "s").read();
    if (!left) return null;
    class Closed {
      query = (text: string) => Promise.reject(new Error("asked: " + text));
      exec = this.query;
      transaction = this.query;
    }
    const client = new Closed();
    const its = new Memory(client);
    const db = drizzle(client as never, { schema: s }) as unknown as Db;
    keepFor(db, its.tools());
    its.unpack(left.answers);
    return (at: Date) => read(db, owner, logicalDay(at, clock), at);
  };
  const later = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

  it("killed at any statement of 28 random writes: the database's day at that minute, or none", async () => {
    const disk = new MemoryFile();
    const file = new AnswersFile(disk, "s");
    const keeper = new Keeper({
      file,
      memory,
      owner: () => owner.id,
      read: (at) => read(p.db, owner, logicalDay(at, clock), at),
      alone: (run) => run(),
      now: () => now.getTime(),
    });
    memory.before = () => file.drop();
    const r = seeded(77);
    const met = { emptied: 0, stood: 0, unread: 0 };
    let reads = new Set<string>();
    /** A write that reached the database with the file still whole, of a table its answers read. */
    const late: string[] = [];
    const whole = () => new Uint32Array(disk.bytes.slice(0, 4).buffer)[0] !== 0;
    reached = (text) => {
      const table = /^\s*(?:insert into|update|delete from) (?:"?\w+"?\.)?"?(\w+)/i.exec(
        text,
      );
      if (!table || !whole()) return;
      if (reads.has(table[1]!)) late.push(text);
      else met.unread += 1;
    };
    for (let i = 0; i < 28; i += 1) {
      expect(await keeper.keep()).toBe(true);
      const { answers } = new AnswersFile(
        new MemoryFile(disk.bytes.slice()),
        "s",
      ).read()!;
      reads = new Set(answers.answers.flatMap(([, tables]) => tables));
      const day = started(disk.bytes.slice())!;
      // at another minute, tomorrow at its start and its end: with no database at all
      for (const at of [now, later(0.8), later(10.7), later(26)])
        expect(await day(at), `${i} ${at.toISOString()}`).toEqual(
          await read(plain, owner, logicalDay(at, clock), at),
        );
      const name = Object.keys(WRITES)[i % 7]!;
      const here = r.next() < 0.5;
      await WRITES[name]!(here ? p.db : server, owner, r);
      if (!here || r.next() < 0.5) await p.device.kick();
      expect(late, `${i} ${here} ${name}`).toEqual([]);
      // killed now: the file is empty, or its day is the one after the write
      const after = started(disk.bytes.slice());
      if (!after) met.emptied += 1;
      else {
        met.stood += 1;
        expect(await after(now), `${i} ${here} ${name}`).toEqual(
          await read(plain, owner),
        );
      }
    }
    reached = () => {};
    expect(met.emptied, JSON.stringify(met)).toBeGreaterThan(15);
    // the outbox's and the device's own rows leave it whole
    expect(met.unread, JSON.stringify(met)).toBeGreaterThan(0);
  }, 300_000);
});
