/**
 * The phone's tables against the server's (change `2026-12-19-read-door` slice 0, Q-600 (a);
 * DT-66, DT-30): what a device holds (`core/sync/outbox.ts` `readHeld`, the worker's hook
 * `lifeosHeld`) against the server's first load (`core/sync/load.ts` `readLoad`), compared by
 * `core/sync/digest.ts` as `scripts/phone-tables.ts` does — both sides as their JSON text. A phone
 * as in `device.db.test.ts` (`phone()`): PGlite with the worker's migrations, the device's loop,
 * the routes' real handlers between them; no fault on the network here.
 */
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Device, overHttp } from "@lifeos/app/device/device";
import { migrateDevice } from "@lifeos/app/device/migrate";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { diffTables, digestTables, type Tables } from "@lifeos/core/sync/digest";
import { readLoad, ownerRows } from "@lifeos/core/sync/load";
import { readHeld } from "@lifeos/core/sync/outbox";
import { logThing } from "@lifeos/core/things/log";
import { seeded } from "@lifeos/core/verbs/property";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));

const { POST } = await import("./route");
const { GET } = await import("./load/route");

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-18T09:00:00Z");
const TODAY = "2026-12-18";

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
const person = async (): Promise<Owner> =>
  ownerFromVerifiedSession(
    await createTestUser(server as never, `held${++people}@example.test`),
  );

/** A phone signed in as `o`, its sends through the routes' handlers. */
async function phone(o: Owner) {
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
  const device = new Device(db, overHttp(get));
  await device.open();
  return { db, device };
}

async function water(db: Db, o: Owner, amount: number, day = TODAY) {
  const l = await logThing(
    db,
    o,
    { key: "kind:water", day, minute: null, amount },
    { clock, now, today: TODAY, choices: [] },
  );
  if (!l.ok) throw new Error("water refused");
}

/** Both sides as the script sees them: the same JSON text read back. */
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
async function compare(p: { db: Db; device: Device }, o: Owner) {
  const held = json(await readHeld(p.db, o, p.device.id));
  const load = json(await readLoad(server, o));
  const phoneT = held.tables as unknown as Tables;
  const serverT = load.tables as unknown as Tables;
  return {
    held,
    load,
    diff: await diffTables(phoneT, serverT),
    equal:
      JSON.stringify(await digestTables(phoneT)) ===
      JSON.stringify(await digestTables(serverT)),
  };
}

describe("the phone's tables against the server's (Q-600 (a), DT-66)", () => {
  it("60 random water writes on both sides, synced: no difference, the marks equal, the outbox 0", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    const r = seeded(600);
    for (let i = 0; i < 60; i++) {
      const day = `2026-12-${String(r.int(10, 18)).padStart(2, "0")}`;
      await water(r.next() < 0.5 ? p.db : server, o, r.pick([150, 250, 330, 500]), day);
      if (r.next() < 0.2) await p.device.kick();
    }
    // two sends: a sent batch's answer has the mark from before it (as the worker's hook does)
    await p.device.kick();
    await p.device.kick();
    const c = await compare(p, o);
    expect(c.diff).toEqual([]);
    expect(c.equal).toBe(true);
    expect(c.held.mark).toBe(c.load.mark);
    expect(c.held.outbox).toBe(0);
    expect(c.held.tables.entries.length).toBeGreaterThan(0);
    expect(Object.keys(c.held.tables)).toEqual(Object.keys(c.load.tables));
  });

  it("one write not yet sent: the outbox says 1 (not comparable, not a difference)", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o, 250);
    const c = await compare(p, o);
    expect(c.held.outbox).toBe(1);
  });

  it("a phone row changed by hand is named: its table, key, field and day", async () => {
    const o = await person();
    const p = await phone(o);
    await water(server, o, 250);
    await p.device.kick();
    expect((await compare(p, o)).diff).toEqual([]);
    const [e] = await p.db.select().from(s.entries).where(eq(s.entries.userId, o.id));
    await p.db
      .update(s.entries)
      .set({ note: "changed by hand" })
      .where(eq(s.entries.id, e!.id));
    // (Drizzle stamps `updatedAt` on an update: the hand change shows both fields)
    const c = await compare(p, o);
    expect(c.diff.map((d) => d.table)).toEqual(["entries"]);
    expect(c.diff[0]!.changed).toEqual([
      { key: JSON.stringify([e!.id]), day: e!.day, fields: ["note", "updatedAt"] },
    ]);
    expect(JSON.stringify(c.diff)).not.toContain("changed by hand");
  });

  it("another owner's rows are never held (DT-30)", async () => {
    const o = await person();
    const other = await person();
    await water(server, other, 500);
    await water(server, o, 250);
    const p = await phone(o);
    await p.device.kick();
    const theirs = await server
      .select()
      .from(s.entries)
      .where(eq(s.entries.userId, other.id));
    expect(theirs).toHaveLength(1);
    const c = await compare(p, o);
    expect(c.diff).toEqual([]);
    expect(JSON.stringify(c.held)).not.toContain(theirs[0]!.id);
    const held = await ownerRows(p.db, other);
    expect(Object.values(held).every((rows) => rows.length === 0)).toBe(true);
  });
});
