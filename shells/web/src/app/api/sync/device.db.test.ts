/**
 * The device's side of the sync against the server's routes (DT-66, DT-60; ADR-0070, Q-585 (a),
 * Q-586 (a), Q-590 (a); change `2026-12-18-acqua-local`, slice 7): a «phone» — PGlite in memory
 * with the repo's migrations as the worker applies them (`migrateDevice`), the loop of
 * `@lifeos/app/device/device` — and a «server» — PGlite with the committed migrations — with the
 * routes' real handlers (`POST /api/sync`, `GET /api/sync/load`) between them, reached through the
 * same `overHttp` the worker uses, the network faked: lost, late, answers lost, offline.
 */
import { PGlite } from "@electric-sql/pglite";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { Device, overHttp } from "@lifeos/app/device/device";
import { migrateDevice } from "@lifeos/app/device/migrate";
import {
  V2_FORMAT,
  V2_TABLES,
  V2_VERSION,
  type V2File,
} from "@lifeos/core/account/export-file";
import { replaceFile } from "@lifeos/core/account/load-file";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { recordTimings } from "@lifeos/core/measures/timings";
import { readAside } from "@lifeos/core/sync/outbox";
import { logEstimate, logThing } from "@lifeos/core/things/log";
import { defineVerb, run } from "@lifeos/core/verbs/door";
import { act } from "@lifeos/core/verbs/index";
import { ownerTables, seeded, type Seeded } from "@lifeos/core/verbs/property";
import { revert, type Change } from "@lifeos/core/verbs/writer";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));

const { POST } = await import("./route");
const { GET } = await import("./load/route");

/** A voce's note changed: one row before and after (as `sync/answer.db.test.ts`). */
const noteVerb = defineVerb({
  name: "test.note",
  input: z.object({ id: z.string(), note: z.string() }),
  write: async (w, { id, note }) => {
    await w.change(s.entries, eq(s.entries.id, id), { note });
  },
});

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
/** A person on the server. */
async function person(): Promise<Owner> {
  return ownerFromVerifiedSession(
    await createTestUser(server as never, `p${++people}@example.test`),
  );
}

/**
 * The network between one phone and the server, signed in as `o`: each call through the
 * routes' handlers; `fault` says what happens to the next send — lost before it lands, landed
 * with its answer lost, or held and landing later (a reorder) — and `offline` fails every call.
 */
function network(o: Owner) {
  const net = {
    /** Whose session the browser has: another's, once he signed in here. */
    as: o,
    offline: false,
    signedIn: true,
    fault: (): "lost" | "answer-lost" | "late" | null => null,
    late: [] as Request[],
    /** Run while a send is on its way, before it lands (a write made meanwhile). */
    during: null as (() => Promise<unknown>) | null,
    /** Each send's mark, as the phone sent it. */
    marks: [] as number[],
    sends: 0,
    loads: 0,
    /** The held sends land now, in a random order, their answers lost. */
    async land(r: Seeded | null = null) {
      while (net.late.length) {
        const [req] = net.late.splice(r ? r.int(0, net.late.length - 1) : 0, 1);
        state.session = { user: { id: o.id } };
        await POST(req!);
      }
    },
  };
  const get = (async (url: string, init?: RequestInit) => {
    if (net.offline) throw new TypeError("Failed to fetch");
    state.session = net.signedIn ? { user: { id: net.as.id } } : null;
    const req = new Request("http://localhost" + url, init);
    if (url === "/api/sync/load") {
      net.loads++;
      return GET();
    }
    net.sends++;
    net.marks.push((JSON.parse(String(init?.body)) as { mark: number }).mark);
    const during = net.during;
    net.during = null;
    await during?.();
    const f = net.fault();
    if (f === "lost") throw new TypeError("lost");
    if (f === "late") {
      net.late.push(req);
      throw new TypeError("timed out");
    }
    const res = await POST(req);
    if (f === "answer-lost") throw new TypeError("answer lost");
    return res;
  }) as typeof fetch;
  return { net, transport: overHttp(get) };
}

/** A phone as the worker makes it: an empty PGlite, the repo's migrations, the device opened. */
async function phone(o: Owner) {
  const client = new PGlite();
  closes.push(() => client.close());
  const db = drizzle(client, { schema: s }) as unknown as Db;
  await migrateDevice(db);
  const { net, transport } = network(o);
  const retries: number[] = [];
  const device = new Device(db, transport, {
    // the test drives the clock: a retry is counted, never run by itself
    later: (_run, ms) => {
      retries.push(ms);
      return () => {};
    },
  });
  await device.open();
  return { db, device, net, retries };
}

const outbox = (db: Db, device: Device, o: Owner) =>
  db
    .select()
    .from(s.changes)
    .where(and(ownedBy(s.changes, o), eq(s.changes.device, device.id)));
const serverList = (o: Owner) =>
  server.select().from(s.changes).where(ownedBy(s.changes, o)).orderBy(s.changes.seq);
const maxSeq = async (o: Owner) => (await serverList(o)).at(-1)?.seq ?? 0;

/** His tables but `timings`, which the phone never holds (Q-592 (a)). */
async function drawn(db: Db, o: Owner) {
  const { timings: _t, ...rest } = await ownerTables(db, o);
  return rest;
}

async function water(db: Db, o: Owner, amount = 250): Promise<Change[]> {
  const l = await logThing(
    db,
    o,
    { key: "kind:water", day: TODAY, minute: null, amount },
    { clock, now, today: TODAY, choices: [] },
  );
  if (!l.ok) throw new Error("water refused");
  return l.undo;
}

async function food(db: Db, o: Owner, name: string): Promise<Change[]> {
  const v = await act(db, o, "create", "food", null, {
    name,
    values: { kcal: 100, protein: 3 },
  } as never);
  if (!v.ok || !v.undo) throw new Error("food refused");
  return v.undo;
}

describe("the first load (DT-66, DT-60; Q-586 (a))", () => {
  it("the phone's tables equal the server's, timings left out, with the server's mark; the outbox empty", async () => {
    const o = await person();
    await water(server, o);
    const made = await food(server, o, "Pane");
    const base = await food(server, o, "Pane comune");
    const idOf = (c: Change[]) =>
      String(c.find((x) => x.table === "catalog_items")!.after[0]!["id"]);
    // an item based on another, last changed days ago: the loader writes `basedOnId` after the
    // rows, and must keep its `updated_at` as it came (his 18 Dec export: 18 such items)
    await server
      .update(s.catalogItems)
      .set({ basedOnId: idOf(base), updatedAt: new Date("2026-12-01T10:00:00Z") })
      .where(eq(s.catalogItems.id, idOf(made)));
    await logEstimate(
      server,
      o,
      { name: "Pizza", day: TODAY, minute: null },
      {
        clock,
        now,
        today: TODAY,
        choices: [],
      },
    );
    const timing = {
      at: now.getTime(),
      kind: "load" as const,
      path: "/oggi",
      ms: 90,
      bytes: null,
      device: "phone" as const,
    };
    expect(await recordTimings(server, o, [timing])).toBe(1);
    const p = await phone(o);
    expect(p.device.owner()).toBeNull();
    await p.device.kick();
    expect(p.net.loads).toBe(1);
    expect(p.device.owner()?.id).toBe(o.id);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect((await ownerTables(p.db, o)).timings).toEqual([]);
    expect((await ownerTables(server, o)).timings!.length).toBe(1);
    expect(p.device.state).toEqual({ at: "synced", mark: await maxSeq(o), outbox: 0 });
    expect(await outbox(p.db, p.device, o)).toEqual([]);
    // opened again (the worker restarts): the same id, no second load
    const id = p.device.id;
    const again = new Device(
      p.db,
      overHttp((() => {
        throw new Error("no call at an open");
      }) as never),
    );
    await again.open();
    expect(again.id).toBe(id);
    expect(again.owner()?.id).toBe(o.id);
  });

  it("no session: the load stops «signed_out» and loads once signed in", async () => {
    const o = await person();
    await water(server, o);
    const p = await phone(o);
    p.net.signedIn = false;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "signed_out" });
    p.net.signedIn = true;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });
});

describe("the send loop (DT-66)", () => {
  it("a write on the phone goes to its outbox in the door's transaction, reaches the server, and the outbox empties", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    const rows = await water(p.db, o, 500);
    const box = await outbox(p.db, p.device, o);
    expect(box.map((c) => c.rows)).toEqual([JSON.parse(JSON.stringify(rows))]);
    await p.device.kick();
    expect(await outbox(p.db, p.device, o)).toEqual([]);
    const listed = await serverList(o);
    expect(listed.map((c) => [c.device, c.changeId])).toEqual([
      [p.device.id, box[0]!.changeId],
    ]);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    // «since» is read before the batch is stored: the mark reaches the phone's own change at
    // the next sync, which answers it as an id only
    expect(p.device.state).toEqual({ at: "synced", mark: 0, outbox: 0 });
    await p.device.kick();
    expect(p.device.state).toEqual({ at: "synced", mark: await maxSeq(o), outbox: 0 });
  });

  it("the server's write reaches the phone at its next sync", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await water(server, o);
    await food(server, o, "Riso");
    expect(await drawn(p.db, o)).not.toEqual(await drawn(server, o));
    await p.device.kick();
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    // its mark is kept in the device's row: the next send, and a reopened device, start there
    const mark = await maxSeq(o);
    expect(p.device.state).toMatchObject({ at: "synced", mark });
    await p.device.kick();
    expect(p.net.marks.at(-1)).toBe(mark);
    const again = new Device(
      p.db,
      overHttp((() => {
        throw new Error("no call at an open");
      }) as never),
    );
    await again.open();
    expect(again.state).toEqual({ at: "synced", mark, outbox: 0 });
  });

  it("a write made while a send is on its way goes at once after it, in the same sync", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o);
    p.net.during = () => water(p.db, o, 500);
    await p.device.kick();
    expect(p.net.sends).toBe(3);
    expect(await outbox(p.db, p.device, o)).toEqual([]);
    expect(await serverList(o)).toHaveLength(2);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("a row changed on both before a sync: the phone's, sent later, wins on both (the answer taken before the outbox is emptied)", async () => {
    const o = await person();
    const p = await phone(o);
    const made = await water(server, o);
    const id = String(made.find((c) => c.table === "entries")!.after[0]!["id"]);
    await p.device.kick();
    const note = (db: Db, text: string) => run(db, o, noteVerb, { id, note: text });
    const noteOf = async (db: Db) =>
      (
        await db.select({ n: s.entries.note }).from(s.entries).where(eq(s.entries.id, id))
      )[0]?.n;
    const a = await note(server, "server");
    const b = await note(p.db, "telefono");
    if (!a.ok || !b.ok) throw new Error(`edit refused: ${JSON.stringify([a, b])}`);
    await p.device.kick();
    expect([await noteOf(p.db), await noteOf(server)]).toEqual(["telefono", "telefono"]);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("offline: the outbox is kept and a retry is set; online again, it goes", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o);
    p.net.offline = true;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "waiting", why: "offline", outbox: 1 });
    await p.device.kick();
    expect(p.retries).toEqual([5_000, 10_000]);
    expect(await outbox(p.db, p.device, o)).toHaveLength(1);
    // two kicks during a send that fails: one send, one retry — never a loop of sends
    p.net.offline = false;
    p.net.fault = () => "lost";
    const sends = p.net.sends;
    await Promise.all([p.device.kick(), p.device.kick(), p.device.kick()]);
    expect(p.net.sends - sends).toBe(1);
    expect(p.retries).toHaveLength(3);
    p.net.fault = () => null;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("a good load starts the waits again from the first: a send lost after it waits 5 s, not 10", async () => {
    const o = await person();
    const p = await phone(o);
    p.net.offline = true;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "waiting", why: "offline" });
    p.net.offline = false;
    p.net.fault = () => "lost";
    await p.device.kick();
    expect(p.net.loads).toBe(1);
    expect(p.net.sends).toBe(1);
    expect(p.retries).toEqual([5_000, 5_000]);
  });

  it("a send landed with its answer lost is sent again and stored once", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o);
    p.net.fault = () => "answer-lost";
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "waiting", outbox: 1 });
    expect(await serverList(o)).toHaveLength(1);
    p.net.fault = () => null;
    await p.device.kick();
    expect(await serverList(o)).toHaveLength(1);
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("a send that lands after its writes were joined to the server's puts no old value back (DT-66)", async () => {
    const o = await person();
    const p = await phone(o);
    const made = await water(server, o);
    const id = String(made.find((c) => c.table === "entries")!.after[0]!["id"]);
    await p.device.kick();
    const note = (db: Db, text: string) => run(db, o, noteVerb, { id, note: text });
    const notes = async () =>
      Promise.all(
        [server, p.db].map(
          async (db) =>
            (
              await db
                .select({ n: s.entries.note })
                .from(s.entries)
                .where(eq(s.entries.id, id))
            )[0]?.n,
        ),
      );
    // «first» is held on its way; the phone, not answered, writes on, and so does the server
    await note(p.db, "first");
    p.net.fault = () => "late";
    await p.device.kick();
    p.net.fault = () => null;
    await note(p.db, "second");
    await note(server, "server");
    await p.device.kick();
    expect(await notes()).toEqual(["second", "second"]);
    const listed = await serverList(o);
    await p.net.land();
    expect(await notes()).toEqual(["second", "second"]);
    expect(await serverList(o)).toEqual(listed);
    await p.device.kick();
    await p.device.kick();
    expect(await notes()).toEqual(["second", "second"]);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("a cibo of one name made on both: the phone's goes aside, kept, and the rest is sent (Q-683 (a), over Q-594 (a))", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    await food(p.db, o, "Pane");
    const mine = await water(p.db, o);
    await food(server, o, "Pane");
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    const [kept, ...more] = await readAside(p.db, o);
    expect(more).toEqual([]);
    expect(kept!.why).toMatch(/^23505/);
    const made = kept!.rows.find((c) => c.table === "catalog_items")!.after[0]!;
    expect(made["name"]).toBe("Pane");
    const entries = await server.select().from(s.entries).where(ownedBy(s.entries, o));
    expect(entries.map((e) => e.id)).toEqual([
      mine.find((c) => c.table === "entries")!.after[0]!["id"],
    ]);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    // the next write goes as ever
    await water(p.db, o);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("a phone stopped by a refusal that names no change, the app opened again: every write still there, each stored once (Q-594 (a), W-237)", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    const mine = [await water(p.db, o), await water(p.db, o, 500)];
    const held = await drawn(p.db, o);
    const refusing = {
      sync: async () => ({ status: 409, body: { ok: false, refused: "conflict" } }),
      load: async () => ({ status: 500, body: null }),
    };
    const later = () => () => {};
    let sends = 0;
    for (let i = 0; i < 2; i++) {
      const again = new Device(
        p.db,
        { ...refusing, sync: () => (sends++, refusing.sync()) },
        { later },
      );
      await again.open();
      await again.kick();
      // a kick after a stop sends nothing
      await again.kick();
      expect([sends, again.state]).toMatchObject([i + 1, { at: "stopped", outbox: 2 }]);
      expect(await drawn(p.db, o)).toEqual(held);
    }
    const { transport } = network(o);
    const last = new Device(p.db, transport, { later });
    await last.open();
    await last.kick();
    expect(last.state).toMatchObject({ at: "synced", outbox: 0 });
    const ids = (
      await server
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(ownedBy(s.entries, o))
    ).map((e) => e.id);
    expect(ids.sort()).toEqual(
      mine.map((m) => m.find((c) => c.table === "entries")!.after[0]!["id"]).sort(),
    );
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  });

  it("another person signs in on this device: nothing of either goes to the other, the first one's unsent writes stay and go once he is back (W-237)", async () => {
    const [o, other] = [await person(), await person()];
    await water(server, o);
    await water(server, other);
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o, 500);
    const [here, his] = [await drawn(p.db, o), await drawn(server, other)];
    p.net.as = other;
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "not_owner", outbox: 1 });
    expect(p.net.loads).toBe(1);
    expect(p.device.owner()?.id).toBe(o.id);
    expect(await drawn(p.db, o)).toEqual(here);
    expect(await drawn(server, other)).toEqual(his);
    // the first one again, the app opened anew
    const { transport } = network(o);
    const again = new Device(p.db, transport, { later: () => () => {} });
    await again.open();
    await again.kick();
    expect(again.state).toMatchObject({ at: "synced", outbox: 0 });
    expect(await drawn(server, o)).toEqual(await drawn(p.db, o));
  });

  it("a load asked for again that brings another's rows is not taken (W-237)", async () => {
    const [o, other] = [await person(), await person()];
    await water(server, o);
    const p = await phone(o);
    await p.device.kick();
    const file = {
      format: V2_FORMAT,
      version: V2_VERSION,
      exportedAt: now.toISOString(),
      account: null,
      tables: Object.fromEntries(Object.keys(V2_TABLES).map((k) => [k, []])) as never,
      report: null as never,
    } as V2File;
    await replaceFile(server as never, file, o.id);
    await water(p.db, o, 500);
    const here = await drawn(p.db, o);
    // «reset» is answered to the first, then the other signs in, before the load
    p.net.during = async () => void (p.net.as = other);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "not_owner", outbox: 1 });
    expect(await drawn(p.db, o)).toEqual(here);
  });

  it("an answer the device cannot take (another's row, a table it does not know): it stops, its outbox whole, nothing written (W-237)", async () => {
    const o = await person();
    for (const table of ["entries", "a_table_of_tomorrow"]) {
      const p = await phone(o);
      await p.device.kick();
      await water(p.db, o);
      const here = await drawn(p.db, o);
      const row = { id: crypto.randomUUID(), userId: "another" };
      const changes = [
        {
          seq: 9_999,
          device: "server",
          changeId: crypto.randomUUID(),
          rows: [{ table, before: [], after: [row] }],
        },
      ];
      const answer = {
        ...{ ok: true, reset: false, mark: 9_999, changes, stored: [], behind: true },
        sent: { stored: 0, known: 0 },
      };
      const net = {
        sync: async () => ({ status: 200, body: answer }),
        load: async () => ({ status: 500, body: null }),
      };
      const device = new Device(p.db, net, { later: () => () => {} });
      await device.open();
      await device.kick();
      expect(device.state, table).toMatchObject({
        at: "stopped",
        why: "conflict",
        outbox: 1,
      });
      expect(await drawn(p.db, o), table).toEqual(here);
    }
  });

  it("a restore on the server answers «reset»: the phone loads everything again, its unsent change set aside (Q-590 (a))", async () => {
    const o = await person();
    await water(server, o);
    const p = await phone(o);
    await p.device.kick();
    await water(p.db, o, 500);
    const file: V2File = {
      format: V2_FORMAT,
      version: V2_VERSION,
      exportedAt: now.toISOString(),
      account: null,
      tables: Object.fromEntries(Object.keys(V2_TABLES).map((k) => [k, []])) as never,
      report: null as never,
    };
    await replaceFile(server as never, file, o.id);
    await water(server, o, 750);
    await p.device.kick();
    expect(p.net.loads).toBe(2);
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    // the restore wins; the glass is kept apart, and said
    const mark = await maxSeq(o);
    expect(p.device.state).toEqual({ at: "synced", mark, outbox: 0, aside: 1 });
  });

  it("a load again that fails, a kick during it: one load, one retry, «waiting» (Q-590 (a))", async () => {
    const o = await person();
    const p = await phone(o);
    await p.device.kick();
    // the server answers `reset`; the load again is lost, and a kick comes while it is on its way
    let loads = 0;
    const retries: number[] = [];
    const device: Device = new Device(
      p.db,
      {
        sync: async () => ({ status: 200, body: { ok: true, reset: true } }),
        load: async () => {
          if (++loads === 1) void device.kick();
          throw new TypeError("Failed to fetch");
        },
      },
      { later: (_run, ms) => (retries.push(ms), () => {}) },
    );
    await device.open();
    await device.kick();
    expect(loads).toBe(1);
    expect(retries).toEqual([5_000]);
    expect(device.state).toMatchObject({ at: "waiting", why: "offline", retryMs: 5_000 });
  });
});

describe("random writes on both, under losses, late sends and lost answers (DT-66; ADR-0069 trial 4)", () => {
  it("once every send has landed, the phone's tables and the server's are the same", async () => {
    const o = await person();
    const p = await phone(o);
    const r = seeded(18_127);
    const seen = {
      lost: 0,
      late: 0,
      answerLost: 0,
      offline: 0,
      wrote: 0,
      reverted: 0,
      conflicts: 0,
    };
    p.net.fault = () => {
      const x = r.next();
      if (x < 0.15) return (seen.lost++, "lost");
      if (x < 0.3) return (seen.late++, "late");
      if (x < 0.45) return (seen.answerLost++, "answer-lost");
      return null;
    };
    await p.device.kick();
    expect(p.net.loads).toBeGreaterThan(0);

    const verb = async (db: Db): Promise<Change[] | null> => {
      const choices = await readFoodChoices(db, o, TODAY);
      const ctx = { clock, now, today: TODAY, choices };
      const pick = r.int(0, 4);
      if (pick === 0) return water(db, o, r.pick([250, 500]));
      if (pick === 1) {
        const l = await logEstimate(
          db,
          o,
          { name: "Pizza", day: TODAY, minute: null },
          ctx,
        );
        return l.ok ? l.undo : null;
      }
      // a name per side: the same name made on both goes aside (its own test above)
      if (pick === 2 || !choices.length)
        return food(db, o, `${db === server ? "S" : "T"} ${r.int(1, 99_999)}`);
      const id = r.pick(choices).foodId;
      const v =
        pick === 3
          ? await act(db, o, "edit", "food", id, {
              values: { kcal: r.int(0, 900) },
            } as never)
          : await act(db, o, "archive", "food", id, {} as never);
      return v.ok ? v.undo : null;
    };

    for (let i = 0; i < 120; i++) {
      const op = r.next();
      if (op < 0.4) {
        const rows = await verb(p.db);
        if (!rows?.length) continue;
        seen.wrote++;
        if (r.next() < 0.3) {
          const back: Change[] = [];
          if ((await revert(p.db, o, rows, back)).ok) seen.reverted++;
        }
        // at once after a write
        await p.device.kick();
      } else if (op < 0.6) {
        if (await verb(server)) seen.wrote++;
      } else if (op < 0.7) {
        p.net.offline = true;
        seen.offline++;
        await p.device.kick();
        p.net.offline = false;
      } else if (op < 0.8) {
        await p.net.land(r);
      } else {
        // on show, online again, or the retry's timer
        await p.device.kick();
      }
      if (p.device.state.at === "stopped") seen.conflicts++;
      expect(p.device.state.at).not.toBe("stopped");
    }
    // everything lands, the phone syncs until its outbox is empty, then once more to pull
    p.net.fault = () => null;
    await p.net.land(r);
    for (let k = 0; k < 5 && (await outbox(p.db, p.device, o)).length; k++)
      await p.device.kick();
    await p.device.kick();
    expect(p.device.state).toEqual({ at: "synced", mark: await maxSeq(o), outbox: 0 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect(
      seen.lost && seen.late && seen.answerLost && seen.offline && seen.reverted,
    ).toBeTruthy();
    console.log(
      "[device property]",
      JSON.stringify({ ...seen, sends: p.net.sends, loads: p.net.loads }),
    );
  });
});
