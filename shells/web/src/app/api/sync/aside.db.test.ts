/**
 * A change the server or the join refuses is set aside alone, kept, and all the others are sent
 * (Q-683 (a), devices-8; DT-66, ADR-0070): devices and a server with the routes' real handlers
 * between them (`test-phone.ts`). Made-up data.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Device } from "@lifeos/app/device/device";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { setEntryNum, trashEntry } from "@lifeos/core/entries";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { readAside, type Aside } from "@lifeos/core/sync/outbox";
import { logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { revert, type Change } from "@lifeos/core/verbs/writer";
import { drawn, phone, type Phone, type Routes } from "./test-phone";

const state = vi.hoisted(() => ({
  db: null as unknown,
  session: null as { user: { id: string } } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");
const { GET } = await import("./load/route");
const routes: Routes = {
  POST,
  GET,
  signIn: (o) => void (state.session = { user: { id: o.id } }),
};

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-22T09:00:00Z");
const TODAY = "2026-12-22";

let server: Db;
const closes: (() => Promise<unknown>)[] = [];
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
/** A person on the server and a phone of his, loaded. */
async function begin(): Promise<{ o: Owner; p: Phone }> {
  const o = ownerFromVerifiedSession(
    await createTestUser(server as never, `a${++people}@example.test`),
  );
  const p = await phone(o, routes);
  closes.push(p.close);
  await p.device.kick();
  return { o, p };
}
async function glass(db: Db, o: Owner, amount = 250) {
  const l = await logThing(
    db,
    o,
    { key: "kind:water", day: TODAY, minute: null, amount },
    { clock, now, today: TODAY, choices: [] },
  );
  if (!l.ok) throw new Error("refused");
  return { id: l.id, rows: l.undo as Change[] };
}
/** The glasses there, by id, with their ml. */
async function glasses(db: Db, o: Owner) {
  const rows = await db
    .select({ id: s.entries.id, ml: s.entryValues.num })
    .from(s.entries)
    .innerJoin(s.entryValues, eq(s.entryValues.entryId, s.entries.id))
    .where(and(ownedBy(s.entries, o), eq(s.entries.kind, "water")));
  return Object.fromEntries(rows.map((r) => [r.id, Number(r.ml)]));
}

const food = async (db: Db, o: Owner, name: string) => {
  const v = await act(db, o, "create", "food", null, {
    name,
    values: { kcal: 100 },
  } as never);
  if (!v.ok || !v.undo) throw new Error("refused");
  const made = v.undo.find((c) => c.table === "catalog_items")!.after[0]!;
  return { id: String(made["id"]), rows: v.undo };
};
/** A cibo on the server that its list does not say: what the phone cannot know, so a refusal. */
const hidden = async (o: Owner, name: string) =>
  server.insert(s.catalogItems).values({ userId: o.id, catalog: "food", name });
const foods = async (db: Db, o: Owner) =>
  (await db.select().from(s.catalogItems).where(ownedBy(s.catalogItems, o)))
    .map((x) => x.name)
    .sort();
/** The rows of a table in what was set aside. */
const rowsIn = (a: Aside, table: string) =>
  a.rows.filter((c) => c.table === table).flatMap((c) => c.after);

describe("a drink undone on one device and changed on the other (devices-8)", () => {
  /** A glass in step on both, then undone on the server. */
  const undone = async () => {
    const { o, p } = await begin();
    const first = await glass(server, o);
    await p.device.kick();
    expect(await revert(server, o, first.rows)).toEqual({ ok: true });
    return { o, p, id: first.id };
  };

  it("the new glass is stored, the drink stays undone, its new ml are kept on the phone", async () => {
    const { o, p, id } = await undone();
    await setEntryNum(p.db, o, id, "ml", 400);
    const next = await glass(p.db, o, 500);
    await p.device.kick();
    expect(await glasses(server, o)).toEqual({ [next.id]: 500 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    const [kept, ...more] = await readAside(p.db, o);
    expect(more).toEqual([]);
    expect(rowsIn(kept!, "entry_values").map((r) => Number(r["num"]))).toEqual([400]);
    expect(kept!.why).toContain(id);
    // what is written after it goes as ever
    await glass(p.db, o, 250);
    await p.device.kick();
    expect(Object.keys(await glasses(server, o))).toHaveLength(2);
    expect(await readAside(p.db, o)).toHaveLength(1);
  });

  it("two changes of it, a glass between them: both aside, the glass sent", async () => {
    const { o, p, id } = await undone();
    await setEntryNum(p.db, o, id, "ml", 400);
    const next = await glass(p.db, o, 500);
    await setEntryNum(p.db, o, id, "ml", 450);
    await p.device.kick();
    expect(await glasses(server, o)).toEqual({ [next.id]: 500 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    const ml = (await readAside(p.db, o)).flatMap((a) => rowsIn(a, "entry_values"));
    expect(ml.map((r) => Number(r["num"]))).toEqual([400, 450]);
  });

  it("undone after the phone's writes were joined once and not heard: that drink alone goes aside", async () => {
    const { o, p } = await begin();
    const first = await glass(server, o);
    await p.device.kick();
    await setEntryNum(p.db, o, first.id, "ml", 400);
    const mine = [await glass(p.db, o, 100), await glass(p.db, o, 200)];
    const theirs = await glass(server, o, 300);
    let sends = 0;
    p.net.fault = () => (sends++ ? "lost" : null);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "waiting" });
    expect(await revert(server, o, first.rows)).toEqual({ ok: true });
    await p.settle();
    expect(await glasses(server, o)).toEqual({
      [mine[0]!.id]: 100,
      [mine[1]!.id]: 200,
      [theirs.id]: 300,
    });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect(await readAside(p.db, o)).toHaveLength(1);
  });

  it("three refused in one sync, glasses between them: each aside for its own reason, the glasses sent", async () => {
    const { o, p } = await begin();
    const theirs = [await glass(server, o), await glass(server, o, 300)];
    await p.device.kick();
    for (const g of theirs) expect(await revert(server, o, g.rows)).toEqual({ ok: true });
    await food(server, o, "Pane");
    await setEntryNum(p.db, o, theirs[1]!.id, "ml", 410);
    const mine = [await glass(p.db, o, 100)];
    await food(p.db, o, "Pane");
    mine.push(await glass(p.db, o, 200));
    await setEntryNum(p.db, o, theirs[0]!.id, "ml", 420);
    await p.device.kick();
    expect(await glasses(server, o)).toEqual({ [mine[0]!.id]: 100, [mine[1]!.id]: 200 });
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 3 });
    // each with the reason that is its own, whatever the order they were found in
    const kept = await readAside(p.db, o);
    const of = (text: string) => kept.filter((a) => a.why.includes(text));
    for (const g of theirs)
      expect(of(g.id).flatMap((a) => rowsIn(a, "entry_values"))).toMatchObject([
        { entryId: g.id },
      ]);
    expect(of("23505").flatMap((a) => rowsIn(a, "catalog_items"))).toMatchObject([
      { name: "Pane" },
    ]);
  });

  it("changed and then undone here too: gone on both, nothing to set aside", async () => {
    const { o, p, id } = await undone();
    await setEntryNum(p.db, o, id, "ml", 400);
    await trashEntry(p.db, o, id);
    await p.device.kick();
    expect(await glasses(server, o)).toEqual({});
    expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
    expect(p.device.state).toEqual({ at: "synced", mark: expect.any(Number), outbox: 0 });
    expect(await readAside(p.db, o)).toEqual([]);
  });
});

describe("a change the server refuses goes aside alone (Q-683 (a))", () => {
  /** What the phone holds is the server's, but for the cibo its list never said. */
  const inStep = async (o: Owner, p: Phone, of: string) => {
    expect(await glasses(p.db, o)).toEqual(await glasses(server, o));
    expect([...(await foods(p.db, o)), of].sort()).toEqual(await foods(server, o));
  };

  it("one among ten others: the ten are stored in the same sync, by their own ids", async () => {
    const { o, p } = await begin();
    await hidden(o, "Pane");
    for (let i = 1; i <= 5; i++) await glass(p.db, o, i * 100);
    await food(p.db, o, "Pane");
    for (let i = 6; i <= 10; i++) await glass(p.db, o, i * 100);
    const box = (await p.outbox()).sort((a, b) => a.seq - b.seq).map((c) => c.changeId);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    expect(Object.keys(await glasses(server, o))).toHaveLength(10);
    await inStep(o, p, "Pane");
    const stored = await server.select().from(s.changes).where(ownedBy(s.changes, o));
    // sent by the ids they had: one still on its way is stored once
    expect(stored.sort((a, b) => a.seq - b.seq).map((c) => c.changeId)).toEqual(
      box.filter((_, i) => i !== 5),
    );
    const [kept] = await readAside(p.db, o);
    expect(kept).toMatchObject({ changeId: box[5], why: /^conflict: 23505/ });
    expect(rowsIn(kept!, "catalog_items")).toMatchObject([{ name: "Pane" }]);
  });

  it("a later change on the refused row goes with it, one on another row does not", async () => {
    const { o, p } = await begin();
    await hidden(o, "Pane");
    const bread = await food(p.db, o, "Pane");
    await food(p.db, o, "Riso");
    const edit = { values: { kcal: 250 } } as never;
    expect(await act(p.db, o, "edit", "food", bread.id, edit)).toMatchObject({
      ok: true,
    });
    await glass(p.db, o);
    await p.device.kick();
    expect(await foods(server, o)).toEqual(["Pane", "Riso"]);
    await inStep(o, p, "Pane");
    const kept = await readAside(p.db, o);
    expect(kept.map((a) => a.why)).toEqual([
      expect.stringMatching(/^conflict: 23505/),
      `after ${kept[0]!.changeId}`,
    ]);
  });

  it("refused once its writes were joined to the server's: the others still go", async () => {
    const { o, p } = await begin();
    await hidden(o, "Pane");
    const mine = [await glass(p.db, o, 100), await glass(p.db, o, 200)];
    await food(p.db, o, "Pane");
    await food(p.db, o, "Riso");
    const theirs = await glass(server, o, 300);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    expect(Object.keys(await glasses(server, o)).sort()).toEqual(
      [...mine, theirs].map((g) => g.id).sort(),
    );
    await inStep(o, p, "Pane");
    expect(await foods(server, o)).toEqual(["Pane", "Riso"]);
  });

  it("a refusal that names no change of the phone's stops it, the outbox whole (Q-594 (a))", async () => {
    const { o, p } = await begin();
    await glass(p.db, o);
    for (const changeId of [undefined, crypto.randomUUID()]) {
      const body = { ok: false, refused: "conflict", detail: "made up", changeId };
      const net = {
        sync: async () => ({ status: 409, body }),
        load: async () => ({ status: 500, body: null }),
      };
      const device = new Device(p.db, net, { later: () => () => {} });
      await device.open();
      await device.kick();
      expect(device.state).toEqual({
        ...{ at: "stopped", why: "conflict", detail: "made up", outbox: 1 },
      });
      expect(await readAside(p.db, o)).toEqual([]);
    }
  });

  it("what is aside outlives a restore on the server and another's sign-in, and is counted at the next open", async () => {
    const { o, p } = await begin();
    await hidden(o, "Pane");
    await food(p.db, o, "Pane");
    await glass(p.db, o);
    await p.device.kick();
    const kept = await readAside(p.db, o);
    expect(kept).toHaveLength(1);
    // its mark past the start, so an emptied list is told from a new one
    await p.device.kick();
    // the list emptied, as a load of an export leaves it: `reset`, everything loaded again
    await server.delete(s.changes).where(ownedBy(s.changes, o));
    await glass(p.db, o);
    await p.device.kick();
    await p.device.kick();
    // the glass not sent joins it (ADR-0070 «turned off, what waits is still sent»)
    expect(p.device.state).toMatchObject({ at: "synced", aside: 2 });
    expect(await foods(p.db, o)).toEqual(["Pane"]);
    const both = await readAside(p.db, o);
    expect([both[0], both.length, both[1]!.why]).toEqual([kept[0], 2, "reset"]);
    const other = {
      sync: async () => ({ status: 403, body: { ok: false, refused: "not_owner" } }),
      load: async () => ({ status: 500, body: null }),
    };
    const again = new Device(p.db, other, { later: () => () => {} });
    await again.open();
    expect(again.state).toMatchObject({ at: "synced", aside: 2 });
    await again.kick();
    expect(again.state).toMatchObject({ at: "stopped", why: "not_owner", aside: 2 });
    expect(await readAside(p.db, o)).toEqual(both);
  });
});

describe("the server restored with changes still to send (Q-590 (a), ADR-0070)", () => {
  it("its rows win; what was not sent is set aside, never dropped", async () => {
    const { o, p } = await begin();
    const first = await glass(p.db, o, 250);
    // twice: its mark past the start, so an emptied list is told from a new one
    await p.device.kick();
    await p.device.kick();
    const late = await glass(p.db, o, 500);
    // the list emptied, as a dump put back leaves it (`replaceTables`)
    await server.delete(s.changes).where(eq(s.changes.userId, o.id));
    await p.device.kick();
    expect(await glasses(server, o)).toEqual({ [first.id]: 250 });
    expect(await glasses(p.db, o)).toEqual({ [first.id]: 250 });
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0, aside: 1 });
    const [kept, ...more] = await readAside(p.db, o);
    expect([kept!.why, more]).toEqual(["reset", []]);
    expect(rowsIn(kept!, "entries").map((r) => r["id"])).toEqual([late.id]);
  });
});
