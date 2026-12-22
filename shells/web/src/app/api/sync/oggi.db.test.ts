/**
 * No row lost or doubled between devices and the server over what Oggi writes (DT-66; ADR-0070,
 * W-237 A1). The rule of today (ADR-0070 «Amended», `core/sync/batch.ts`): the changed rows
 * travel whole, and on one row the later arrival at the server wins, on every side; a change
 * the schema refuses stops the device's sends, its outbox kept whole (Q-594 (a)).
 *
 * The random runs keep off what the schema refuses — two sides adding a line to one pasto, one
 * side taking an entry away for good («Annulla» of an add) that another still writes under —
 * and hold everything else. What happens there is the last block's, a case each: the ones marked
 * `fails` are the findings of 22 Dec, for A3 to decide.
 */
import { and, eq, inArray, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { setClosure } from "@lifeos/core/day/closure";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { addDays, logicalDay } from "@lifeos/core/engines/time";
import {
  addEntryLine,
  createEntry,
  removeEntryLine,
  setEntryLineQuantity,
  setEntryNote,
  setEntryNum,
  setEntryServings,
  setEntryStatus,
  setEntryTime,
  trashEntry,
} from "@lifeos/core/entries";
import { saveDock } from "@lifeos/core/account/dock";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { logEstimate, logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { revert, revive, type Change } from "@lifeos/core/verbs/writer";
import { drawn, ids, phone, type Fault, type Phone, type Routes } from "./test-phone";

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
const TODAY = logicalDay(now, clock);

let server: Db;
const closes: (() => Promise<unknown>)[] = [];
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  closes.push(t.close);
  server = t.db as unknown as Db;
  state.db = server;
});
afterAll(async () => {
  for (const c of closes) await c();
});

let people = 0;
async function person(): Promise<Owner> {
  const o = ownerFromVerifiedSession(
    await createTestUser(server as never, `o${++people}@example.test`),
  );
  await server.insert(s.settings).values({ userId: o.id, timezone: "Europe/Rome" });
  return o;
}
async function phoneOf(o: Owner): Promise<Phone> {
  const p = await phone(o, routes);
  closes.push(p.close);
  return p;
}

/** The rows of the last write on this database, from its own list (what «Annulla» reverts). */
async function lastRows(db: Db, o: Owner): Promise<Change[]> {
  const all = await db.select().from(s.changes).where(ownedBy(s.changes, o));
  return (all.sort((a, b) => a.seq - b.seq).at(-1)?.rows ?? []).map((c) =>
    revive(c as Change),
  );
}

/** What Oggi writes, by name: each on `db` as its page or worker would; false: nothing to do. */
type Write = (db: Db, o: Owner, r: Seeded, side: string) => Promise<unknown>;
/** The entries each side made (by id): only it touches their lines. */
const madeBy = new Map<string, string>();
const entry = async (db: Db, o: Owner, r: Seeded, kinds?: string[], side?: string) => {
  const rows = await db
    .select({ id: s.entries.id })
    .from(s.entries)
    .where(
      and(
        ownedBy(s.entries, o),
        isNull(s.entries.deletedAt),
        ...(kinds ? [inArray(s.entries.kind, kinds)] : []),
      ),
    );
  const ids = rows
    .map((x) => x.id)
    .filter((id) => !side || madeBy.get(id) === side)
    .sort();
  return ids.length ? r.pick(ids) : null;
};
const lineOf = async (db: Db, o: Owner, r: Seeded, side: string) => {
  const all = await db
    .select({ id: s.entryLines.id, entryId: s.entryLines.entryId })
    .from(s.entryLines)
    .where(ownedBy(s.entryLines, o));
  const rows = all.filter((l) => madeBy.get(l.entryId) === side);
  return rows.length ? r.pick(rows.sort((a, b) => a.id.localeCompare(b.id))) : null;
};
const ctx = async (db: Db, o: Owner) => ({
  clock,
  now,
  today: TODAY,
  choices: await readFoodChoices(db, o, TODAY),
});
const EATEN = ["meal", "intake"];
const WRITES: Record<string, Write> = {
  water: async (db, o, r) =>
    logThing(
      db,
      o,
      { key: "kind:water", day: TODAY, minute: null, amount: r.pick([250, 500]) },
      { clock, now, today: TODAY, choices: [] },
    ),
  steps: async (db, o, r) =>
    logThing(
      db,
      o,
      { key: "kind:steps", day: TODAY, minute: null, amount: r.int(100, 9000) },
      { clock, now, today: TODAY, choices: [] },
    ),
  food: async (db, o, r, side) =>
    act(db, o, "create", "food", null, {
      name: `${side} ${r.int(1, 99_999)}`,
      values: { kcal: r.int(1, 900), protein: 3 },
    } as never),
  pasto: async (db, o, r) => {
    const c = await ctx(db, o);
    if (!c.choices.length) return false;
    const key = "item:" + r.pick(c.choices.map((x) => x.key).sort());
    return logThing(db, o, { key, day: TODAY, minute: r.pick([null, 780]) }, c);
  },
  estimate: async (db, o) =>
    logEstimate(db, o, { name: "Pizza", day: TODAY, minute: null }, await ctx(db, o)),
  time: async (db, o, r) => {
    const id = await entry(db, o, r);
    return id && setEntryTime(db, o, id, r.pick([null, r.int(0, 1439)]), clock, now);
  },
  status: async (db, o, r) => {
    const id = await entry(db, o, r);
    const to = r.pick(["done", "planned", "skipped"] as const);
    return id && setEntryStatus(db, o, id, to, { at: now, today: TODAY });
  },
  ml: async (db, o, r) => {
    const id = await entry(db, o, r, ["water"]);
    return id && setEntryNum(db, o, id, "ml", r.int(100, 900));
  },
  servings: async (db, o, r) => {
    const id = await entry(db, o, r, EATEN);
    return id && setEntryServings(db, o, id, r.pick(["0.5", "2", "3"]));
  },
  note: async (db, o, r, side) => {
    const id = await entry(db, o, r);
    return id && setEntryNote(db, o, id, side + r.int(0, 99));
  },
  quantity: async (db, o, r, side) => {
    const l = await lineOf(db, o, r, side);
    return l && setEntryLineQuantity(db, o, l.entryId, l.id, r.int(1, 400));
  },
  addLine: async (db, o, r, side) => {
    const id = await entry(db, o, r, EATEN, side);
    return id && addLine(db, o, id, r.int(1, 300));
  },
  removeLine: async (db, o, r, side) => {
    const l = await lineOf(db, o, r, side);
    return l && removeEntryLine(db, o, l.entryId, l.id);
  },
  trash: async (db, o, r) => {
    const id = await entry(db, o, r);
    return id && trashEntry(db, o, id);
  },
  close: async (db, o, r) => {
    const state = r.pick(["complete", "partial", null] as const);
    await setClosure(db, o, addDays(TODAY, -r.int(0, 2)), state);
    return true;
  },
  dock: async (db, o, r) =>
    saveDock(db, o, { pins: [r.pick(["water", "steps"])], off: [], step: {} }),
  // of a change; an add's is `tapAndBack`, before another side can write under it
  annulla: async (db, o) => {
    const rows = await lastRows(db, o);
    if (!rows.length || rows.some((c) => c.before.length < c.after.length)) return false;
    return (await revert(db, o, rows)).ok;
  },
  tapAndBack: async (db, o, r, side) => {
    const made = await WRITES[r.pick(["water", "estimate", "food"])]!(db, o, r, side);
    return !!made && (await revert(db, o, await lastRows(db, o))).ok;
  },
};
const addLine = (db: Db, o: Owner, id: string, grams: number) =>
  addEntryLine(db, o, id, {
    itemId: null,
    productId: null,
    name: "Riga",
    quantity: String(grams),
    unit: "g",
    per100: { kcal: "100" },
  });

/** Random runs; more by hand: `SYNC_RUNS=40`. */
const RUNS = Number(process.env["SYNC_RUNS"] ?? 6);

/** Every side equal: each table row by row, by id none missing and none twice. */
async function expectEqual(o: Owner, phones: Phone[], what: string) {
  const all = await ids(server, o);
  for (const [t, list] of Object.entries(all))
    expect(new Set(list).size, `${what}: ${t}, an id twice`).toBe(list.length);
  for (const p of phones) {
    expect(await ids(p.db, o), what).toEqual(all);
    expect(await drawn(p.db, o), what).toEqual(await drawn(server, o));
  }
}

describe("two devices and the server write what Oggi writes (DT-66, ADR-0070)", () => {
  const met: Record<string, number> = {};
  it.each(Array.from({ length: RUNS }, (_, i) => i + 1))(
    "random run %i",
    async (seed) => {
      const o = await person();
      const r = seeded(2_237 + seed);
      const phones = [await phone(o, routes), await phone(o, routes)];
      const seen: Record<string, number> = {};
      const saw = (k: string) => (seen[k] = (seen[k] ?? 0) + 1);
      const fault = (): Fault => {
        const x = r.next();
        const f = x < 0.15 ? "lost" : x < 0.3 ? "late" : x < 0.45 ? "answer-lost" : null;
        if (f) saw(f);
        return f;
      };
      for (const p of phones) {
        await p.device.kick();
        p.net.fault = fault;
      }
      const sides = [
        { db: server, name: "S" },
        { db: phones[0]!.db, name: "T" },
        { db: phones[1]!.db, name: "U" },
      ];
      const log: string[] = [];
      for (let i = 0; i < 160; i++) {
        const x = r.next();
        if (x < 0.72) {
          const side = r.pick(sides);
          const name = r.pick(Object.keys(WRITES));
          const did = await WRITES[name]!(side.db, o, r, side.name);
          log.push(`${side.name}:${name}${did ? "" : "-"}`);
          if (did) saw(name);
          const mine = await side.db
            .select({ id: s.entries.id })
            .from(s.entries)
            .where(ownedBy(s.entries, o));
          for (const { id } of mine) if (!madeBy.has(id)) madeBy.set(id, side.name);
        } else if (x < 0.78) await r.pick(phones).net.land((n) => r.int(0, n - 1));
        else {
          const p = r.pick(phones);
          log.push(`${p === phones[0] ? "T" : "U"}:kick`);
          await p.device.kick().catch((e) => {
            throw new Error(`${log.join(" ")}\n${String(e?.cause ?? e)}`);
          });
          expect(
            p.device.state.at,
            `${JSON.stringify(p.device.state)}\n${log.join(" ")}`,
          ).not.toBe("stopped");
        }
      }
      for (const p of phones) await p.settle();
      for (const p of phones) await p.device.kick();
      for (const p of phones)
        expect(p.device.state, log.join(" ")).toMatchObject({ at: "synced", outbox: 0 });
      await expectEqual(o, phones, log.join(" "));
      for (const p of phones) await p.close();
      for (const [k, n] of Object.entries(seen)) met[k] = (met[k] ?? 0) + n;
    },
  );

  it("the runs held every write and every fault", () => {
    console.log("[oggi sync]", JSON.stringify(met));
    const all = [...Object.keys(WRITES), "lost", "late", "answer-lost"];
    expect(all.filter((k) => !met[k])).toEqual([]);
  });
});

/** One phone in step with the server, a pasto of one line on both; its id. */
async function withPasto() {
  const o = await person();
  const p = await phoneOf(o);
  const made = await logEstimate(
    server,
    o,
    { name: "Pizza", day: TODAY, minute: null },
    await ctx(server, o),
  );
  if (!made.ok) throw new Error("refused");
  await p.device.kick();
  return { o, p, id: made.id, rows: made.undo };
}

describe("one entry written on both sides before a sync: the later arrival wins (ADR-0070)", () => {
  it("edited there and trashed here: the trash, sent later, wins on both; no row goes", async () => {
    const { o, p, id } = await withPasto();
    await setEntryNote(server, o, id, "server");
    await trashEntry(p.db, o, id);
    await p.settle();
    await expectEqual(o, [p], "trash after edit");
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect([e!.deletedAt !== null, e!.note]).toEqual([true, ""]);
  });

  it("trashed there and edited here: the edit, sent later, brings it back on both", async () => {
    const { o, p, id } = await withPasto();
    await trashEntry(server, o, id);
    await setEntryNote(p.db, o, id, "telefono");
    await p.settle();
    await expectEqual(o, [p], "edit after trash");
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect([e!.deletedAt, e!.note]).toEqual([null, "telefono"]);
  });
});

describe("what the schema refuses: findings of 22 Dec (W-237 A1; for A3)", () => {
  const line = async (db: Db, o: Owner, id: string, grams: number) => {
    const made = await addLine(db, o, id, grams);
    if (!made) throw new Error("line refused");
    return made;
  };
  const after = async (o: Owner, p: Phone) => {
    await p.settle();
    expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
    await expectEqual(o, [p], "after");
  };

  it("a line added to one pasto on both: refused `conflict`, the phone stops, both rows kept (Q-594 (a))", async () => {
    const { o, p, id } = await withPasto();
    await line(server, o, id, 10);
    const mine = await line(p.db, o, id, 20);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "conflict", outbox: 1 });
    expect((await ids(p.db, o))["entry_lines"]).toContain(mine);
    // opened again it stops again: nothing of the phone's goes until someone decides
    await p.device.open();
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "conflict", outbox: 1 });
  });

  it("the Piano of today written on both: refused, so the device only reads it (`day-load.ts`)", async () => {
    const o = await person();
    const [block] = await server
      .insert(s.catalogItems)
      .values({ userId: o.id, catalog: "block", name: "Blocco" })
      .returning({ id: s.catalogItems.id });
    const p = await phoneOf(o);
    await p.device.kick();
    for (const db of [server, p.db])
      await createEntry(db, o, {
        kind: "water",
        day: TODAY,
        status: "planned",
        startAt: null,
        endAt: null,
        note: "",
        values: [],
        blockId: block!.id,
      } as never);
    await p.device.kick();
    expect(p.device.state).toMatchObject({ at: "stopped", why: "conflict" });
  });

  it("the same, seen from the phone: the take throws, its row is on the server, it stays «syncing»", async () => {
    const { o, p, id } = await withPasto();
    await removeEntryLine(server, o, id, await line(server, o, id, 10));
    const mine = await line(p.db, o, id, 20);
    for (let k = 0; k < 2; k++) {
      await expect(p.device.kick()).rejects.toThrow("entry_lines");
      expect(p.device.state.at).toBe("syncing");
    }
    // nothing lost or doubled: sent again each time, stored once; but nothing more comes down
    expect((await ids(server, o))["entry_lines"]).toContain(mine);
    expect(await p.outbox()).toHaveLength(1);
    await setEntryNote(server, o, id, "dal server");
    await expect(p.device.kick()).rejects.toThrow("entry_lines");
    const [e] = await p.db.select().from(s.entries).where(eq(s.entries.id, id));
    expect(e!.note).toBe("");
  });

  it.fails(
    "a line added and taken away there, one added here: the phone takes the server's changes",
    async () => {
      const { o, p, id } = await withPasto();
      await removeEntryLine(server, o, id, await line(server, o, id, 10));
      await line(p.db, o, id, 20);
      await after(o, p);
    },
  );

  it.fails(
    "a pasto taken back there («Annulla»), a value changed here: the phone's write lands",
    async () => {
      const { o, p, id, rows } = await withPasto();
      expect(await revert(server, o, rows)).toEqual({ ok: true });
      await setEntryServings(p.db, o, id, "2");
      await after(o, p);
    },
  );

  it.fails(
    "a pasto taken back here («Annulla»), a line added there: the phone takes the change",
    async () => {
      const { o, p, id, rows } = await withPasto();
      await line(server, o, id, 10);
      expect(await revert(p.db, o, rows)).toEqual({ ok: true });
      await after(o, p);
    },
  );
});
