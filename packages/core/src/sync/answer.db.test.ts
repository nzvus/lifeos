/**
 * The sync route's one call, `sync`, on two real databases (DT-66, DT-30; change
 * `2026-12-18-acqua-local`, slice 6): what changed since is read before the batch is stored, so
 * the device takes the answer while the batch is still in its outbox, then drops it — the later
 * arrival, its own, wins on both sides. A change the database refuses is answered, never thrown.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { storeBatch, sync, takeChanges } from "./batch";
import { recordAs } from "./list";

const DAY = "2026-12-18";
const now = new Date("2026-12-18T09:00:00Z");
const closes: (() => Promise<void>)[] = [];
afterAll(async () => {
  for (const c of closes) await c();
});

const createWater = defineVerb({
  name: "test.water",
  input: z.null(),
  write: async (w) => {
    const [e] = await w.add(s.entries, [
      { kind: "water", day: DAY, status: "done", startAt: now },
    ]);
    return e!.id;
  },
});
const note = defineVerb({
  name: "test.note",
  input: z.object({ id: z.string(), note: z.string() }),
  write: async (w, { id, note }) => {
    await w.change(s.entries, eq(s.entries.id, id), { note });
  },
});

describe("a sync answer taken by the device (DT-66)", () => {
  let srv: Db;
  let tel: Db;
  let o: Owner;
  beforeAll(async () => {
    const t1 = await createTestDb();
    const t2 = await createTestDb();
    closes.push(t1.close, t2.close);
    srv = t1.db as unknown as Db;
    tel = t2.db as unknown as Db;
    o = ownerFromVerifiedSession(await createTestUser(t1.db, "o@example.test"));
    await t2.db.insert(s.user).values({ id: o.id, name: "o", email: "o@example.test" });
    recordAs(tel, "phone-1");
  });

  const outbox = () =>
    tel
      .select({ changeId: s.changes.changeId, rows: s.changes.rows })
      .from(s.changes)
      .where(ownedBy(s.changes, o))
      .orderBy(s.changes.seq);
  const notes = async (id: string) => {
    const read = async (db: Db) =>
      (
        await db
          .select({ note: s.entries.note })
          .from(s.entries)
          .where(eq(s.entries.id, id))
      )[0]?.note;
    return [await read(tel), await read(srv)];
  };

  it("taken before the sent changes leave the outbox: the device's later write wins on both", async () => {
    let mark = 0;
    /** One sync as the route does it; `dropFirst`: the outbox emptied before the answer is taken. */
    const once = async (dropFirst: boolean) => {
      const sent = JSON.parse(JSON.stringify(await outbox())) as { changeId: string }[];
      const got = await sync(srv, o, { device: "phone-1", mark, changes: sent });
      if (!got.ok || got.reset) throw new Error("refused or reset");
      const ids = sent.map((c) => c.changeId);
      const drop = async () => {
        if (ids.length)
          await tel.delete(s.changes).where(inArray(s.changes.changeId, ids));
      };
      if (dropFirst) await drop();
      await takeChanges(tel, o, got);
      if (!dropFirst) await drop();
      mark = got.mark;
      expect(got.sent.stored + got.sent.known).toBe(sent.length);
    };
    const made = await run(srv, o, createWater, null);
    if (!made.ok) throw new Error("refused");
    await once(false);
    // the server writes first, the phone after: the phone's batch arrives later, so it wins
    await run(srv, o, note, { id: made.value, note: "server" });
    await run(tel, o, note, { id: made.value, note: "telefono" });
    await once(false);
    expect(await notes(made.value)).toEqual(["telefono", "telefono"]);
    await once(false);
    expect(await ownerTables(tel, o)).toEqual(await ownerTables(srv, o));
    // the same, the outbox emptied first: the server's older row overwrites the phone's — so not
    await run(srv, o, note, { id: made.value, note: "server 2" });
    await run(tel, o, note, { id: made.value, note: "telefono 2" });
    await once(true);
    expect(await notes(made.value)).toEqual(["server 2", "telefono 2"]);
  });
});

describe("a batch made before another place's change (`sync`'s mark)", () => {
  /** A water, noted by «phone-1», by the server, then by «phone-1» again, all stored. */
  const crossed = async (email: string) => {
    const t = await createTestDb();
    closes.push(t.close);
    const db = t.db as unknown as Db;
    const o = ownerFromVerifiedSession(await createTestUser(t.db, email));
    const made = await run(db, o, createWater, null);
    if (!made.ok) throw new Error("refused");
    const all = () => db.select().from(s.entries).where(ownedBy(s.entries, o));
    const [e] = JSON.parse(JSON.stringify(await all())) as Record<string, unknown>[];
    const send = (n: number, text: string) => ({
      changeId: `00000000-0000-4000-8000-00000000000${n}`,
      rows: [{ table: "entries", before: [e!], after: [{ ...e!, note: text }] }],
    });
    const { mark } = (await sync(db, o, { device: "phone-1", mark: 0, changes: [] })) as {
      mark: number;
    };
    await run(db, o, note, { id: made.value, note: "server" });
    await storeBatch(db, o, { device: "phone-1", changes: [send(2, "second")] });
    const noted = async () => (await all())[0]!.note;
    const late = { device: "phone-1", mark, changes: [send(1, "first")] };
    return { db, o, late, noted };
  };

  it("from a device that joins: «behind», though its own later write hides that change; nothing stored", async () => {
    const { db, o, late, noted } = await crossed("j@example.test");
    const got = await sync(db, o, { ...late, joins: true });
    expect(got).toMatchObject({ ok: true, behind: true, changes: [] });
    expect(got).toMatchObject({ stored: [expect.stringMatching(/2$/)] });
    expect(await noted()).toBe("second");
    // the mark it is given is past that change: the same batch, joined, is stored
    const { mark } = got as { mark: number };
    const again = await sync(db, o, { ...late, mark, joins: true });
    expect(again).toMatchObject({ ok: true, sent: { stored: 1, known: 0 } });
  });

  it("from a build that does not join: stored as it came, as ever", async () => {
    const { db, o, late, noted } = await crossed("o@example.test");
    const got = await sync(db, o, late);
    expect(got).toMatchObject({ ok: true, sent: { stored: 1, known: 0 } });
    expect(got).not.toHaveProperty("behind");
    expect(await noted()).toBe("first");
  });
});

describe("a change the database refuses is answered, not thrown (DT-66; ADR-0070's tripwire)", () => {
  it("a key to a row the server does not hold: «conflict» with its id, nothing of the batch stored", async () => {
    const t = await createTestDb();
    closes.push(t.close);
    const db = t.db as unknown as Db;
    const o = ownerFromVerifiedSession(await createTestUser(t.db, "k@example.test"));
    const made = await run(db, o, createWater, null);
    if (!made.ok) throw new Error("refused");
    const tables = await ownerTables(db, o);
    const line = {
      userId: o.id,
      entryId: "00000000-0000-4000-8000-000000000009",
      field: "ml",
      num: 250,
      text: null,
      bool: null,
    };
    const got = await storeBatch(db, o, {
      device: "phone-1",
      changes: [
        {
          changeId: "00000000-0000-4000-8000-000000000001",
          rows: [{ table: "entry_values", before: [], after: [line] }],
        },
      ],
    });
    expect(got).toMatchObject({
      ok: false,
      refused: "conflict",
      changeId: "00000000-0000-4000-8000-000000000001",
    });
    if (!got.ok) expect(got.detail).toMatch(/^23503 .*entry_values_entry_fk/);
    expect(await ownerTables(db, o)).toEqual(tables);
    expect(
      await db.select().from(s.changes).where(eq(s.changes.device, "phone-1")),
    ).toEqual([]);
  });
});
