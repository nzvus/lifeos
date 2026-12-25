/**
 * The sync on two real databases, a phone's and the server's, with the committed migrations
 * (DT-66, DT-30; ADR-0070 «Amended», Q-570 (a), Q-586 (a), Q-590 (a); ADR-0069 trial 4;
 * change `2026-12-18-acqua-local`, slice 5): random verbs on both sides, the phone's batches lost,
 * sent twice and delivered out of order; once every change has arrived, the owner's tables are
 * the same on both, row for row.
 */
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { V2_FORMAT, V2_TABLES, V2_VERSION, type V2File } from "../account/export-file";
import { replaceFile } from "../account/load-file";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readFoodChoices } from "../food/catalog";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { recordTimings } from "../measures/timings";
import { logEstimate, logThing } from "../things/log";
import { defineVerb, run } from "../verbs/door";
import { act } from "../verbs/index";
import { ownerTables, seeded, type Seeded } from "../verbs/property";
import { revert, type Change } from "../verbs/writer";
import * as z from "zod";
import { changesSince, storeBatch, takeChanges, type Batch } from "./batch";
import { recordAs, SERVER } from "./list";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-03T09:00:00Z");
const TODAY = "2026-12-03";
const PHONE = "phone-1";

let server: Db;
let phone: Db;
let a: Owner;
let b: Owner;
const closes: (() => Promise<void>)[] = [];

beforeAll(async () => {
  const t1 = await createTestDb();
  const t2 = await createTestDb();
  closes.push(t1.close, t2.close);
  server = t1.db as unknown as Db;
  phone = t2.db as unknown as Db;
  a = ownerFromVerifiedSession(await createTestUser(t1.db, "a@example.test"));
  b = ownerFromVerifiedSession(await createTestUser(t1.db, "b@example.test"));
  // the same person on the phone: it holds his rows under his id; its writes go to its outbox
  await t2.db.insert(s.user).values({ id: a.id, name: "a", email: "a@example.test" });
  recordAs(phone, PHONE);
});
afterAll(async () => {
  for (const c of closes) await c();
});

/** One random verb on `db` (as `verbs/rows.db.test.ts`); the rows it answered, or null. */
async function verb(db: Db, r: Seeded, which: number[]): Promise<Change[] | null> {
  const choices = await readFoodChoices(db, a, TODAY);
  const ctx = { clock, now, today: TODAY, choices };
  const food = choices.length ? r.pick(choices).foodId : null;
  const day = r.pick([TODAY, "2026-12-01"]);
  const pick = r.pick(which);
  if (pick === 0) {
    const amount = r.pick([250, 500]);
    const l = await logThing(
      db,
      a,
      { key: "kind:water", day, minute: null, amount },
      ctx,
    );
    return l.ok ? l.undo : null;
  }
  if (pick === 1) {
    const l = await logEstimate(db, a, { name: "Pizza", day, minute: null }, ctx);
    return l.ok ? l.undo : null;
  }
  if (pick === 2 || !food) {
    if (!which.includes(2)) return null;
    const v = await act(db, a, "create", "food", null, {
      name: "Cibo " + r.int(1, 99_999),
      values: { kcal: r.int(0, 900), protein: 3 },
    } as never);
    return v.ok ? v.undo : null;
  }
  if (pick === 3) {
    const l = await logThing(db, a, { key: "item:" + food, day, minute: null }, ctx);
    return l.ok ? l.undo : null;
  }
  const v =
    pick === 4
      ? await act(db, a, "edit", "food", food, {
          values: { kcal: r.int(0, 900) },
        } as never)
      : await act(db, a, "archive", "food", food, {} as never);
  return v.ok ? v.undo : null;
}

/** The phone's outbox, oldest first: its own rows of `changes`. */
const outbox = () =>
  phone
    .select({ changeId: s.changes.changeId, rows: s.changes.rows })
    .from(s.changes)
    .where(and(ownedBy(s.changes, a), eq(s.changes.device, PHONE)))
    .orderBy(s.changes.seq);

describe("two databases equal after random verbs under losses, repeats and reorders (DT-66)", () => {
  it("every change arrived once: the phone's tables and the server's the same (ADR-0069 trial 4)", async () => {
    const r = seeded(18_125);
    let mark = 0;
    const flying: Batch[] = [];
    const seen = {
      sent: 0,
      lost: 0,
      repeats: 0,
      reorders: 0,
      known: 0,
      pulls: 0,
      wrote: 0,
    };

    /** A batch reaches the server; `answered`: the phone hears it and empties those changes. */
    const deliver = async (batch: Batch, answered: boolean) => {
      const got = await storeBatch(server, a, JSON.parse(JSON.stringify(batch)));
      if (!got.ok) throw new Error(`refused: ${got.refused} ${got.detail}`);
      seen.known += got.known;
      if (!answered || !batch.changes.length) return;
      await phone.delete(s.changes).where(
        and(
          ownedBy(s.changes, a),
          eq(s.changes.device, PHONE),
          inArray(
            s.changes.changeId,
            batch.changes.map((c) => c.changeId),
          ),
        ),
      );
    };
    const pull = async () => {
      const since = await changesSince(server, a, PHONE, mark);
      if (since.reset) throw new Error("reset with no load");
      await takeChanges(phone, a, since);
      mark = since.mark;
      seen.pulls++;
    };
    const batch = async (): Promise<Batch> => ({
      device: PHONE,
      changes: await outbox(),
    });
    /** Every batch in the air lands, the outbox goes until empty, the phone pulls: then equal. */
    const settle = async (what: string) => {
      while (flying.length)
        await deliver(flying.splice(r.int(0, flying.length - 1), 1)[0]!, true);
      for (let b = await batch(); b.changes.length; b = await batch())
        await deliver(b, true);
      await pull();
      expect(await ownerTables(phone, a), what).toEqual(await ownerTables(server, a));
    };

    for (let i = 0; i < 150; i++) {
      const op = r.next();
      if (op < 0.45) {
        // the phone: every kind of verb, its «Annulla» and the «Annulla» of that, at once
        const rows = await verb(phone, r, [0, 1, 2, 3, 4, 5]);
        if (!rows?.length) continue;
        seen.wrote++;
        const fate = r.next();
        if (fate < 0.5) continue;
        const back: Change[] = [];
        expect(await revert(phone, a, rows, back)).toEqual({ ok: true });
        if (fate < 0.8) continue;
        expect(await revert(phone, a, back)).toEqual({ ok: true });
        continue;
      }
      if (op < 0.65) {
        // the server: water, a stima, a food's kcal changed — rows the phone also writes
        if (await verb(server, r, [0, 1, 4])) seen.wrote++;
        continue;
      }
      const out = await batch();
      if (out.changes.length) {
        seen.sent++;
        const fate = r.next();
        if (fate < 0.2) seen.lost++;
        else if (fate < 0.4)
          flying.push(out); // late: lands after later batches
        else if (fate < 0.55)
          await deliver(out, false); // stored, the answer lost
        else {
          await deliver(out, true);
          if (fate < 0.7) {
            flying.push(out); // the same batch again, later
            seen.repeats++;
          }
        }
      }
      if (flying.length && r.next() < 0.4) {
        await deliver(flying.splice(r.int(0, flying.length - 1), 1)[0]!, r.next() < 0.5);
        seen.reorders++;
      }
      if (r.next() < 0.7) await pull();
      if (i % 30 === 29) await settle(`settled at ${i}`);
    }
    await settle("at the end");
    expect(await outbox()).toEqual([]);
    // the trial covered what it claims
    expect(seen.wrote, "verbs that wrote").toBeGreaterThan(30);
    expect(seen.lost, "batches lost").toBeGreaterThan(2);
    expect(seen.repeats + seen.reorders, "repeats and reorders").toBeGreaterThan(4);
    expect(seen.known, "changes that came twice, skipped").toBeGreaterThan(4);
  }, 180_000);
});

describe("a row changed on both sides before a sync: the later arrival wins, on both (DT-66; proposal «Decided here» 2)", () => {
  const note = defineVerb({
    name: "test.note",
    input: z.object({ id: z.string(), note: z.string() }),
    write: async (w, { id, note }) => {
      await w.change(s.entries, eq(s.entries.id, id), { note });
    },
  });

  it("the phone's change sent after the server's wins; the server's sent after the phone's wins", async () => {
    const t1 = await createTestDb();
    const t2 = await createTestDb();
    closes.push(t1.close, t2.close);
    const srv = t1.db as unknown as Db;
    const tel = t2.db as unknown as Db;
    const o = ownerFromVerifiedSession(await createTestUser(t1.db, "o@example.test"));
    await t2.db.insert(s.user).values({ id: o.id, name: "o", email: "o@example.test" });
    recordAs(tel, "phone-9");
    let mark = 0;
    const pull = async () => {
      const since = await changesSince(srv, o, "phone-9", mark);
      if (since.reset) throw new Error("reset");
      await takeChanges(tel, o, since);
      mark = since.mark;
    };
    const send = async () => {
      const out = await tel
        .select({ changeId: s.changes.changeId, rows: s.changes.rows })
        .from(s.changes)
        .where(ownedBy(s.changes, o))
        .orderBy(s.changes.seq);
      const got = await storeBatch(
        srv,
        o,
        JSON.parse(JSON.stringify({ device: "phone-9", changes: out })),
      );
      expect(got.ok).toBe(true);
    };
    const notes = async () => {
      const read = (db: Db) =>
        db.select({ note: s.entries.note }).from(s.entries).where(ownedBy(s.entries, o));
      return [(await read(tel))[0]?.note, (await read(srv))[0]?.note];
    };
    const made = await run(srv, o, createWater, null);
    if (!made.ok) throw new Error("refused");
    const id = made.value;
    await pull();
    // the phone writes first, its batch is lost; the server writes; the phone pulls, then sends
    await run(tel, o, note, { id, note: "telefono" });
    await run(srv, o, note, { id, note: "server" });
    await pull();
    expect(await notes(), "the phone keeps its own, still to send").toEqual([
      "telefono",
      "server",
    ]);
    await send();
    await pull();
    expect(await notes()).toEqual(["telefono", "telefono"]);
    // the server writes first; the phone writes and sends, the answer heard; then it pulls
    await run(srv, o, note, { id, note: "server 2" });
    await run(tel, o, note, { id, note: "telefono 2" });
    await send();
    await pull();
    expect(await notes()).toEqual(["telefono 2", "telefono 2"]);
    // the phone sends first; the server writes after: the server's wins on both
    await run(tel, o, note, { id, note: "telefono 3" });
    await send();
    await run(srv, o, note, { id, note: "server 3" });
    await pull();
    expect(await notes()).toEqual(["server 3", "server 3"]);
    expect(await ownerTables(tel, o)).toEqual(await ownerTables(srv, o));
  });
});

describe("a batch stored (DT-66, DT-30)", () => {
  /** A water voce on the server; its entry row as the phone would send it back. */
  async function water() {
    const l = await logThing(
      server,
      a,
      { key: "kind:water", day: TODAY, minute: null, amount: 250 },
      { clock, now, today: TODAY, choices: [] },
    );
    if (!l.ok) throw new Error("water refused");
    const entry = l.undo.find((c) => c.table === "entries")!.after[0]!;
    return JSON.parse(JSON.stringify(entry)) as Record<string, unknown>;
  }
  const listed = (o: Owner) =>
    server.select().from(s.changes).where(ownedBy(s.changes, o)).orderBy(s.changes.seq);
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  it("a second person's rows, a table not his, a key of another's row: refused whole, nothing stored (DT-30)", async () => {
    const mine = await water();
    // b's own row: the key a forged row of a's would take over
    const made = await run(server, b, createWater, null);
    if (!made.ok) throw new Error("refused");
    const theirs = { ...mine, id: made.value, userId: b.id };
    const before = [await ownerTables(server, a), await ownerTables(server, b)];
    const lists = [await listed(a), await listed(b)];
    const one = (rows: Change[]) => ({
      device: "phone-2",
      changes: [
        { changeId: uuid(1), rows: [{ table: "entries", before: [], after: [mine] }] },
        { changeId: uuid(2), rows },
      ],
    });
    for (const rows of [
      [{ table: "entries", before: [], after: [theirs] }],
      [{ table: "entries", before: [theirs], after: [] }],
      [{ table: "user", before: [], after: [{ ...mine }] }],
      [{ table: "changes", before: [], after: [{ ...mine }] }],
      [{ table: "entries", before: [], after: [{ ...theirs, userId: a.id }] }],
    ]) {
      const got = await storeBatch(server, a, one(rows));
      expect(got.ok, JSON.stringify(rows[0]!.table)).toBe(false);
      if (!got.ok) expect(got.refused).toBe("not_owner");
    }
    expect(await storeBatch(server, a, { device: "", changes: [] })).toMatchObject({
      ok: false,
      refused: "invalid",
    });
    expect([await ownerTables(server, a), await ownerTables(server, b)]).toEqual(before);
    expect([await listed(a), await listed(b)]).toEqual(lists);
  });

  it("an «after» set as the phone wrote it: updated_at kept, not the column's $onUpdate (DT-66)", async () => {
    const row = await water();
    const old = "2026-01-02T03:04:05.000Z";
    const sent = { ...row, note: "dal telefono", updatedAt: old };
    const got = await storeBatch(server, a, {
      device: "phone-2",
      changes: [
        {
          changeId: uuid(10),
          rows: [{ table: "entries", before: [row], after: [sent] }],
        },
      ],
    });
    expect(got).toEqual({ ok: true, stored: 1, known: 0 });
    const [now] = await server
      .select()
      .from(s.entries)
      .where(and(ownedBy(s.entries, a), eq(s.entries.id, String(row["id"]))));
    expect(now!.note).toBe("dal telefono");
    expect(now!.updatedAt.toISOString()).toBe(old);
    expect(now!.createdAt.toISOString()).toBe(row["createdAt"]);
  });

  it("a key the row does not carry (recorded before a migration) is left as it is, never the column's default", async () => {
    const row = await water();
    const send = (n: number, after: Record<string, unknown>[]) =>
      storeBatch(server, a, {
        device: "phone-2",
        changes: [{ changeId: uuid(n), rows: [{ table: "entries", before: [], after }] }],
      });
    const read = async (id: unknown) =>
      (
        await server
          .select()
          .from(s.entries)
          .where(and(ownedBy(s.entries, a), eq(s.entries.id, String(id))))
      )[0]!;
    const later = { ...row, note: "scritta dopo", source: "quick" };
    expect(await send(120, [later])).toMatchObject({ ok: true });
    // the build before knew neither: one row without them, one whole beside it, one new
    const { note: _n, source: _s, ...old } = row;
    const whole = await water();
    const made = { ...old, id: uuid(900) };
    expect(
      await send(121, [
        { ...old, day: "2026-01-05" },
        { ...whole, note: "intera" },
        made,
      ]),
    ).toMatchObject({ ok: true, stored: 1 });
    expect(await read(row["id"])).toMatchObject({
      day: "2026-01-05",
      note: "scritta dopo",
      source: "quick",
    });
    expect((await read(whole["id"])).note).toBe("intera");
    expect((await read(made.id)).note).toBe("");
  });

  it("a known device + change id is skipped: stored once (DT-66)", async () => {
    const row = await water();
    const batch = {
      device: "phone-2",
      changes: [
        {
          changeId: uuid(20),
          rows: [{ table: "entries", before: [row], after: [{ ...row, note: "una" }] }],
        },
      ],
    };
    expect(await storeBatch(server, a, batch)).toEqual({ ok: true, stored: 1, known: 0 });
    // the entry changed since on the server; the repeat must not set it back
    await server
      .update(s.entries)
      .set({ note: "due" })
      .where(and(ownedBy(s.entries, a), eq(s.entries.id, String(row["id"]))));
    const tables = await ownerTables(server, a);
    const list = await listed(a);
    expect(await storeBatch(server, a, batch)).toEqual({ ok: true, stored: 0, known: 1 });
    expect(await ownerTables(server, a)).toEqual(tables);
    expect(await listed(a)).toEqual(list);
    expect(list.filter((c) => c.changeId === uuid(20))).toHaveLength(1);
  });

  it("what changed since a mark: the owner's only, in the server's order; the asker's own as ids, a row it wrote later left out (DT-66)", async () => {
    const start = await changesSince(server, a, "phone-2", 0);
    if (start.reset) throw new Error("reset at 0");
    const mark = start.mark;
    const none = { reset: false, mark, changes: [], stored: [] };
    expect(await changesSince(server, a, "phone-2", mark)).toEqual(none);
    // b writes: a sees nothing of it
    await run(server, b, createWater, null);
    expect(await changesSince(server, a, "phone-2", mark)).toEqual(none);
    await water();
    const row = await water();
    const set = { table: "entries", before: [row], after: [{ ...row, note: "mia" }] };
    await storeBatch(server, a, {
      device: "phone-2",
      changes: [{ changeId: uuid(30), rows: [set] }],
    });
    // another device: all three, in the server's order
    const all = await changesSince(server, a, "phone-3", mark);
    if (all.reset) throw new Error("reset");
    expect(all.changes.map((c) => c.device)).toEqual([SERVER, SERVER, "phone-2"]);
    const seqs = all.changes.map((c) => c.seq);
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    expect(seqs[0]).toBeGreaterThan(mark);
    expect(all.mark).toBe(seqs.at(-1));
    expect(all.stored).toEqual([]);
    expect(all.changes[2]!.rows).toEqual([set]);
    expect(all.changes[1]!.rows.map((c) => c.table)).toEqual(["entries", "entry_values"]);
    // phone-2: its own as an id; the entry it set later left out of the server's water
    const mine = await changesSince(server, a, "phone-2", mark);
    if (mine.reset) throw new Error("reset");
    expect(mine.stored).toEqual([uuid(30)]);
    expect(mine.mark).toBe(all.mark);
    expect(mine.changes[0]).toEqual(all.changes[0]);
    expect(mine.changes[1]!.rows).toEqual([all.changes[1]!.rows[1]]);
    expect(mine.changes).toHaveLength(2);
    // a mark past what b can see is not b's: b is told to load again
    expect(await changesSince(server, b, "phone-2", all.mark)).toEqual({
      reset: true,
    });
  });

  it("a load of an export empties the owner's list: a device's mark is gone, it loads again (Q-590 (a))", async () => {
    const since = await changesSince(server, a, "phone-3", 0);
    if (since.reset) throw new Error("reset at 0");
    expect(since.changes.length).toBeGreaterThan(0);
    const listB = await listed(b);
    const tables = Object.fromEntries(Object.keys(V2_TABLES).map((k) => [k, []]));
    const file = {
      format: V2_FORMAT,
      version: V2_VERSION,
      exportedAt: now.toISOString(),
      account: null,
      tables,
      report: { from: {}, counts: {}, dropped: [], estimates: 0, notes: [] },
    } as unknown as V2File;
    await replaceFile(server as never, file, a.id);
    expect(await listed(a)).toEqual([]);
    expect(await listed(b)).toEqual(listB);
    expect(await changesSince(server, a, "phone-3", since.mark)).toEqual({ reset: true });
    // a device with no mark yet reads the list from its start: empty
    expect(await changesSince(server, a, "phone-3", 0)).toEqual({
      reset: false,
      mark: 0,
      changes: [],
      stored: [],
    });
  });
});

const createWater = defineVerb({
  name: "test.water",
  input: z.null(),
  write: async (w) => {
    const [e] = await w.add(s.entries, [
      { kind: "water", day: TODAY, status: "done", startAt: now },
    ]);
    return e!.id;
  },
});

describe("the server's door writes its rows to the list in the same transaction (DT-66, PAT-24)", () => {
  it("a write: one row of the list, the server's, holding the rows it answered", async () => {
    const before = await changesSince(server, b, "phone-3", 0);
    if (before.reset) throw new Error("reset at 0");
    const ran = await run(server, b, createWater, null);
    if (!ran.ok) throw new Error("refused");
    const since = await changesSince(server, b, "phone-3", before.mark);
    if (since.reset) throw new Error("reset");
    expect(since.changes).toHaveLength(1);
    expect(since.changes[0]!.device).toBe(SERVER);
    expect(since.changes[0]!.rows).toEqual(JSON.parse(JSON.stringify(ran.changes)));
    // «Annulla» too: its rows are a change of the list
    expect(await revert(server, b, ran.changes)).toEqual({ ok: true });
    const back = await changesSince(server, b, "phone-3", since.mark);
    if (back.reset) throw new Error("reset");
    expect(back.changes).toHaveLength(1);
    expect(back.changes[0]!.rows[0]!.before).toEqual(
      JSON.parse(JSON.stringify(ran.changes[0]!.after)),
    );
  });

  it("a write that fails leaves no row in the list, nor in his tables", async () => {
    const failing = defineVerb({
      name: "test.fails",
      input: z.null(),
      write: async (w) => {
        await w.add(s.entries, [
          { kind: "water", day: TODAY, status: "done", startAt: now },
        ]);
        throw new Error("after its write");
      },
    });
    const tables = await ownerTables(server, b);
    const before = await changesSince(server, b, "phone-3", 0);
    await expect(run(server, b, failing, null)).rejects.toThrow(/after its write/);
    expect(await ownerTables(server, b)).toEqual(tables);
    expect(await changesSince(server, b, "phone-3", 0)).toEqual(before);
  });

  it("a write that changes nothing adds nothing", async () => {
    const quiet = defineVerb({
      name: "test.quiet",
      input: z.null(),
      write: async () => 1,
    });
    const before = await changesSince(server, b, "phone-3", 0);
    expect((await run(server, b, quiet, null)).ok).toBe(true);
    expect(await changesSince(server, b, "phone-3", 0)).toEqual(before);
  });

  it("the timings are written and stay off the list: no device draws them (Q-592 (a))", async () => {
    const before = await changesSince(server, b, "phone-3", 0);
    const had = (await ownerTables(server, b)).timings!.length;
    const one = {
      at: now.getTime(),
      kind: "load" as const,
      path: "/oggi",
      ms: 120,
      bytes: null,
    };
    expect(await recordTimings(server, b, [{ ...one, device: "phone" as const }])).toBe(
      1,
    );
    expect((await ownerTables(server, b)).timings!.length).toBe(had + 1);
    expect(await changesSince(server, b, "phone-3", 0)).toEqual(before);
  });
});
