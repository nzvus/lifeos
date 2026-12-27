/**
 * No row lost or doubled between devices and the server over what Oggi writes (DT-66; ADR-0070,
 * W-237 A1, A3). What two sides wrote on one pasto is joined on the device (`core/sync/rebase.ts`,
 * Q-647 (a)): the changed pasto stays, two lines added both stay, of one field the later arrival at
 * the server wins, on every side. What no rule joins, and a change of a drink undone on another
 * side, is set aside alone, kept on its device, and the rest goes (Q-683 (a); `aside.db.test.ts`).
 *
 * The random runs draw every write and every act of Oggi (`oggi/day-acts.ts`), and the undo of any
 * of them, on two devices and the server, each on whatever its database holds; sends are lost,
 * repeated and out of order, and a device stays offline for long spells.
 */
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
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
import { toLibrary } from "@lifeos/core/food/to-library";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { readAside } from "@lifeos/core/sync/outbox";
import { logEstimate, logThing } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { seeded, type Seeded } from "@lifeos/core/verbs/property";
import { revert, revive, type Change } from "@lifeos/core/verbs/writer";
import { ACTS, DRAWS, furnish, placeOf, runAct } from "./test-acts";
import { readRepeat, repeatEntry } from "@lifeos/core/plans/repeat";
import type { Place } from "../../(app)/oggi/day-acts";
import { crossDrink, heldThenJoined, there } from "./test-cross";
import { seededServer } from "./test-ids";
import { drawn, ids, phone, type Fault, type Phone, type Routes } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, session: null as unknown }));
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
  state.db = server = t.db as unknown as Db;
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
const entry = async (db: Db, o: Owner, r: Seeded, kinds?: string[]) => {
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
  const ids = rows.map((x) => x.id).sort();
  return ids.length ? r.pick(ids) : null;
};
const lineOf = async (db: Db, o: Owner, r: Seeded) => {
  const rows = await db
    .select({ id: s.entryLines.id, entryId: s.entryLines.entryId })
    .from(s.entryLines)
    .where(ownedBy(s.entryLines, o));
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
  meal: async (db, o, r) => {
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
    // null: it had none before; only undefined is a refusal
    return (
      !!id && (await setEntryServings(db, o, id, r.pick(["0.5", "2", "3"]))) !== undefined
    );
  },
  note: async (db, o, r, side) => {
    const id = await entry(db, o, r);
    return id && setEntryNote(db, o, id, side + r.int(0, 99));
  },
  quantity: async (db, o, r) => {
    const l = await lineOf(db, o, r);
    return l && setEntryLineQuantity(db, o, l.entryId, l.id, r.int(1, 400));
  },
  addLine: async (db, o, r) => {
    const id = await entry(db, o, r, EATEN);
    return id && addLine(db, o, id, r.int(1, 300));
  },
  removeLine: async (db, o, r) => {
    const l = await lineOf(db, o, r);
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
  // of the side's last write, an add too
  undo: async (db, o) => {
    const rows = await lastRows(db, o);
    if (!rows.length) return false;
    return (await revert(db, o, rows)).ok;
  },
  tapAndBack: async (db, o, r, side) => {
    const made = await WRITES[r.pick(["water", "estimate", "food"])]!(db, o, r, side);
    return !!made && (await revert(db, o, await lastRows(db, o))).ok;
  },
};
// every act of the page, on what the database holds; its «Annulla» any time later (`act:undo`)
const undos = new WeakMap<Db, { of: string; held: Change[][] }>();
/** One person at a time on a database: another's start afresh. */
const undosOf = (db: Db, o: Owner) => {
  const had = undos.get(db);
  if (had?.of === o.id) return had.held;
  const held: Change[][] = [];
  undos.set(db, { of: o.id, held });
  return held;
};
for (const name of ACTS)
  WRITES[`act:${name}`] = async (db, o, r) => {
    const args = await DRAWS[name](db, o, r, TODAY);
    if (!args) return false;
    const held = undosOf(db, o);
    const before = await db.$count(s.changes, ownedBy(s.changes, o));
    const keep: Place["keep"] = async (write) => {
      const value = await write();
      // a device's list is squashed by a merge between writes, never during one
      if ((await db.$count(s.changes, ownedBy(s.changes, o))) > before)
        held.push(await lastRows(db, o));
      return { value, undo: null };
    };
    await runAct(await placeOf(db, o, now, keep), name, args);
    return (
      name === "entryBand" ||
      name === "readEntryRepeat" ||
      (await db.$count(s.changes, ownedBy(s.changes, o))) > before
    );
  };
WRITES["act:undo"] = async (db, o, r) => {
  const held = undosOf(db, o);
  if (!held.length) return false;
  const [rows] = held.splice(r.int(0, held.length - 1), 1);
  return (await revert(db, o, rows!)).ok;
};
const plainKeep: Place["keep"] = async (write) => ({ value: await write(), undo: null });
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
      await seededServer(seed, server, (db) => void (state.db = server = db));
      const o = await person();
      await furnish(server, o, TODAY);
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
      const offline = new Map<Phone, number>();
      const deck: string[] = [];
      // every entry and line ever there, and those some write took away
      const [ever, taken] = [new Set((await there(server, o)).keys()), new Set<string>()];
      const under = new Map<string, string>();
      for (let i = 0; i < 160; i++) {
        if (i % 40 === 20) {
          const p = r.pick(phones);
          const id = await crossDrink(server, o, p, r);
          if (id) {
            taken.add(id);
            saw("crossDrink");
            log.push(`S:undone ${p === phones[0] ? "T" : "U"}:ml`);
          }
        }
        if (i % 40 === 5) {
          const p = r.pick(phones);
          if (await heldThenJoined(server, o, p, r)) saw("heldThenJoined");
          log.push(`${p === phones[0] ? "T" : "U"}:held`);
        }
        const x = r.next();
        if (x < 0.72) {
          const side = r.pick(sides);
          // each write in turn, shuffled again when all were drawn: none is left out by chance
          if (!deck.length) deck.push(...Object.keys(WRITES).sort(() => r.next() - 0.5));
          const name = deck.pop()!;
          const before = await there(side.db, o);
          const got = await WRITES[name]!(side.db, o, r, side.name);
          // the value before may be empty text: only a refusal is none
          const did = got !== false && got !== null;
          const left = await there(side.db, o);
          for (const id of left.keys()) ever.add(id);
          for (const id of before.keys()) if (!left.has(id)) taken.add(id);
          // the lines a pasto had where it was taken away go with it
          for (const [id, of] of before) if (of && !left.has(of)) under.set(id, of);
          log.push(`${side.name}:${name}${did ? "" : "-"}`);
          if (did) saw(name);
        } else if (x < 0.78) await r.pick(phones).net.land((n) => r.int(0, n - 1));
        else {
          const p = r.pick(phones);
          if (i < (offline.get(p) ?? 0)) continue;
          if (r.next() < 0.08) {
            offline.set(p, i + r.int(30, 70));
            saw("offline");
            continue;
          }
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
      // none lost: what is no longer there, a write on some side took away
      const end = await there(server, o);
      // a line that was in its pasto when that was taken away is gone with it («…a line added
      // here and then the bin: gone on both», below); a pasto that is there has each line the
      // server ever held. Not held: the pasto deleted there, binned here with a line never sent,
      // and brought back by a third side, comes without that line
      const list = await server.select().from(s.changes).where(ownedBy(s.changes, o));
      const held = new Set(
        list.flatMap((c) =>
          (c.rows as Change[]).flatMap((x) => x.after.map((y) => y["id"])),
        ),
      );
      const went = (id: string) =>
        under.has(id) && (!end.has(under.get(id)!) || !held.has(id));
      const lost = [...ever].filter((id) => !end.has(id) && !taken.has(id) && !went(id));
      expect(lost, log.join(" ")).toEqual([]);
      // set aside: only what changed a drink undone on another side, its rows kept whole
      for (const p of phones)
        for (const a of await readAside(p.db, o)) {
          saw("aside");
          const drinks = a.rows.flatMap((c) =>
            [...c.before, ...c.after].map((x) =>
              String(c.table === "entries" ? x["id"] : x["entryId"]),
            ),
          );
          expect(drinks.length).toBeGreaterThan(0);
          // each undone for good somewhere (put back since by an «Annulla» of that, it may be there)
          const went = list.flatMap((c) =>
            (c.rows as Change[]).flatMap((x) => {
              const left = new Set(x.after.map((y) => y["id"]));
              return x.before.map((y) => y["id"]).filter((id) => !left.has(id));
            }),
          );
          const still = drinks.filter((id) => !went.includes(id));
          expect(still, `${a.why}\n${log.join(" ")}`).toEqual([]);
          const were = list
            .flatMap((c) => c.rows as Change[])
            .filter((c) => c.table === "entries")
            .flatMap((c) => c.after)
            .filter((x) => drinks.includes(String(x["id"])));
          expect(new Set(were.map((x) => x["kind"]))).toEqual(new Set(["water"]));
        }
      for (const p of phones) await p.close();
      for (const [k, n] of Object.entries(seen)) met[k] = (met[k] ?? 0) + n;
    },
  );

  it("the runs held every write and every fault", () => {
    console.log("[oggi sync]", JSON.stringify(met));
    const all = [
      ...Object.keys(WRITES),
      ...["lost", "late", "answer-lost", "offline", "aside", "heldThenJoined"],
    ];
    expect(all.filter((k) => !met[k])).toEqual([]);
  });
});

/** One phone in step with the server, a pasto of one line on both; its id. */
async function withMeal() {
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

describe("one entry written on both sides before a sync: the changed pasto stays (Q-647 (a))", () => {
  it("edited there and trashed here: the changed pasto stays on both (Q-647 (a)); no row goes", async () => {
    const { o, p, id } = await withMeal();
    await setEntryNote(server, o, id, "server");
    await trashEntry(p.db, o, id);
    await p.settle();
    await expectEqual(o, [p], "trash and edit");
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect([e!.deletedAt !== null, e!.note]).toEqual([false, "server"]);
  });

  it("trashed there and edited here: the edit, sent later, brings it back on both", async () => {
    const { o, p, id } = await withMeal();
    await trashEntry(server, o, id);
    await setEntryNote(p.db, o, id, "telefono");
    await p.settle();
    await expectEqual(o, [p], "edit after trash");
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect([e!.deletedAt, e!.note]).toEqual([null, "telefono"]);
  });
});

describe("what two sides do to one pasto (the findings of 22 Dec, W-237 A1; Q-647 (a))", () => {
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

  it("a line added to one pasto on both: both stay, the phone's after the server's", async () => {
    const { o, p, id } = await withMeal();
    const theirs = await line(server, o, id, 10);
    const mine = await line(p.db, o, id, 20);
    await after(o, p);
    const lines = await server
      .select({ id: s.entryLines.id, position: s.entryLines.position })
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, id));
    const at = new Map(lines.map((l) => [l.id, l.position]));
    expect(lines).toHaveLength(3);
    expect(at.get(mine)!).toBeGreaterThan(at.get(theirs)!);
  });

  it("the Piano of today written on both: one entry of its blocco, nothing aside (PL-40)", async () => {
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
    await after(o, p);
    expect(await readAside(p.db, o)).toEqual([]);
    const all = await server.select().from(s.entries).where(ownedBy(s.entries, o));
    expect(all).toMatchObject([{ blockId: block!.id, status: "planned" }]);
  });

  it("one thing repeated on both: one repeat, the foods stay (PL-44, Q-647 (a))", async () => {
    const { o, p, id } = await withMeal();
    const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
    const when = { days: [2, 4], at: { minute: 480 } };
    const ask = { id, when, amounts: false, today: TODAY, clock, at: now };
    for (const db of [server, p.db])
      expect(await repeatEntry(db, o, ask)).toMatchObject({ ok: true, did: "made" });
    const mine = await line(p.db, o, id, 20);
    await after(o, p);
    expect(await readAside(p.db, o)).toEqual([]);
    expect((await ids(server, o))["entry_lines"]).toContain(mine);
    expect(await readRepeat(p.db, o, id, clock)).toMatchObject(when);
  });

  it("a day taken out here, that repeat's row written there: the entry goes, nothing aside (PL-44)", async () => {
    const o = await person();
    const [food] = await server
      .insert(s.catalogItems)
      .values({ userId: o.id, catalog: "food", name: "Avena" })
      .returning({ id: s.catalogItems.id });
    const oats = (day: typeof TODAY, status: "done" | "planned") => ({
      ...{ kind: "meal", day, status, startAt: null, endAt: null, note: "", values: [] },
      lines: [
        {
          ...{ itemId: food!.id, productId: null, name: "Avena", quantity: "60" },
          ...{ unit: "g", per100: { kcal: "370" } },
        },
      ],
    });
    const day = addDays(TODAY, 1);
    const made = await repeatEntry(server, o, {
      id: await createEntry(server, o, oats(TODAY, "done")),
      when: { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 480 } },
      ...{ amounts: false, today: TODAY, clock, at: now },
    });
    const own = await createEntry(server, o, oats(day, "planned"));
    const p = await phoneOf(o);
    await p.device.kick();
    const blockId = made.ok ? made.blockId : "";
    await createEntry(server, o, { ...oats(day, "planned"), blockId });
    await trashEntry(p.db, o, own);
    const mine = async (db: Db) =>
      (await db.select().from(s.entries).where(eq(s.entries.id, own)))[0]!;
    expect((await mine(p.db)).blockId).toBe(blockId);
    await after(o, p);
    expect(await readAside(p.db, o)).toEqual([]);
    const there = await mine(server);
    expect([there.deletedAt !== null, there.blockId]).toEqual([true, null]);
  });

  it("the same, the server's line gone again: the phone's is sent once, and more comes down", async () => {
    const { o, p, id } = await withMeal();
    await removeEntryLine(server, o, id, await line(server, o, id, 10));
    const mine = await line(p.db, o, id, 20);
    await after(o, p);
    expect((await ids(server, o))["entry_lines"]).toContain(mine);
    await setEntryNote(server, o, id, "dal server");
    await after(o, p);
    const [e] = await p.db.select().from(s.entries).where(eq(s.entries.id, id));
    expect(e!.note).toBe("dal server");
  });

  it("a line added and taken away there, one added here: the phone takes the server's changes", async () => {
    const { o, p, id } = await withMeal();
    await removeEntryLine(server, o, id, await line(server, o, id, 10));
    await line(p.db, o, id, 20);
    await after(o, p);
  });

  it("a pasto taken back there («Annulla»), a value changed here: the phone's write lands", async () => {
    const { o, p, id, rows } = await withMeal();
    expect(await revert(server, o, rows)).toEqual({ ok: true });
    await setEntryServings(p.db, o, id, "2");
    await after(o, p);
    // it is there on both, with what was changed
    expect((await ids(server, o))["entries"]).toEqual([id]);
  });

  it("a pasto taken back here («Annulla»), a line added there: the phone takes the change", async () => {
    const { o, p, id, rows } = await withMeal();
    await line(server, o, id, 10);
    expect(await revert(p.db, o, rows)).toEqual({ ok: true });
    await after(o, p);
    expect((await ids(server, o))["entries"]).toEqual([id]);
  });

  it("a pasto taken back there («Annulla»), a line added here and then the bin: gone on both", async () => {
    const { o, p, id, rows } = await withMeal();
    expect(await revert(server, o, rows)).toEqual({ ok: true });
    await line(p.db, o, id, 20);
    await trashEntry(p.db, o, id);
    await after(o, p);
    expect((await ids(server, o))["entries"] ?? []).toEqual([]);
  });

  it("a pasto saved in the Elenco on both under one name: one, and both pasti name it", async () => {
    const { o, p, id } = await withMeal();
    const made = [await toLibrary(server, o, id), await toLibrary(p.db, o, id)];
    expect(made).toEqual([expect.anything(), expect.anything()]);
    await after(o, p);
    const saved = await server
      .select({ id: s.catalogItems.id })
      .from(s.catalogItems)
      .where(and(ownedBy(s.catalogItems, o), eq(s.catalogItems.catalog, "recipe")));
    expect(saved).toHaveLength(1);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect(e!.itemId).toBe(saved[0]!.id);
  });

  it("a pasto saved on both under one name, here a line of another pasto too: one, and the line names it", async () => {
    const { o, p, id } = await withMeal();
    const there = await toLibrary(server, o, id);
    const made = await toLibrary(p.db, o, id);
    if (!there.ok || !made.ok) throw new Error("refused");
    const other = await logEstimate(
      p.db,
      o,
      { name: "Panino", day: TODAY, minute: null },
      await ctx(p.db, o),
    );
    if (!other.ok) throw new Error("refused");
    await addEntryLine(p.db, o, other.id, {
      itemId: made.itemId,
      productId: null,
      name: "Pizza",
      quantity: "50",
      unit: "g",
      per100: { kcal: "100" },
    });
    await after(o, p);
    const l = and(ownedBy(s.entryLines, o), eq(s.entryLines.entryId, other.id));
    const lines = await server.select().from(s.entryLines).where(l);
    expect(lines.map((x) => x.itemId)).toContain(there.itemId);
  });

  it("a saved pasto taken away and saved again here, unsent, while the server wrote: taken", async () => {
    const { o, p, id } = await withMeal();
    await toLibrary(server, o, id);
    await p.device.kick();
    const first = await server.select().from(s.changes).where(ownedBy(s.changes, o));
    const saved = first.sort((a, b) => a.seq - b.seq).at(-1)!;
    const back = saved.rows.map((c) => revive(c as Change));
    expect(await revert(p.db, o, back)).toEqual({ ok: true });
    await toLibrary(p.db, o, id);
    await setEntryNote(server, o, id, "server");
    await after(o, p);
  });

  it("a pasto and the one it saved in the Elenco taken back here, its line changed there: both stay", async () => {
    const { o, p, id, rows } = await withMeal();
    await toLibrary(p.db, o, id);
    const made = await lastRows(p.db, o);
    await p.device.kick();
    expect(await revert(p.db, o, made)).toEqual({ ok: true });
    expect(await revert(p.db, o, rows)).toEqual({ ok: true });
    const l = and(ownedBy(s.entryLines, o), eq(s.entryLines.entryId, id));
    const [one] = await server.select().from(s.entryLines).where(l);
    await setEntryLineQuantity(server, o, id, one!.id, 345);
    await after(o, p);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    const saved = eq(s.catalogItems.id, e!.itemId!);
    expect(await server.select().from(s.catalogItems).where(saved)).toHaveLength(1);
  });

  it("a saved pasto taken away here and another saved under its name, unsent: the new one is there", async () => {
    const { o, p, id } = await withMeal();
    await toLibrary(p.db, o, id);
    const first = await lastRows(p.db, o);
    await p.device.kick();
    expect(await revert(p.db, o, first)).toEqual({ ok: true });
    const pizza = { name: "Pizza", day: TODAY, minute: null };
    const other = await logEstimate(p.db, o, pizza, await ctx(p.db, o));
    if (!other.ok) throw new Error("refused");
    const made = await toLibrary(p.db, o, other.id);
    if (!made.ok) throw new Error("refused");
    await WRITES["water"]!(server, o, seeded(1), "S");
    await after(o, p);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, other.id));
    expect(e!.itemId).toBe(made.itemId);
  });

  it("a saved pasto taken away here, joined and not heard, then its entry changed there: it stays with its ingredients", async () => {
    const o = await person();
    await furnish(server, o, TODAY);
    const p = await phoneOf(o);
    await p.device.kick();
    const planned = and(eq(s.entries.kind, "meal"), eq(s.entries.status, "planned"));
    const [e] = await server
      .select()
      .from(s.entries)
      .where(and(ownedBy(s.entries, o), planned));
    const made = await toLibrary(p.db, o, e!.id);
    if (!made.ok) throw new Error("refused");
    const saved = await lastRows(p.db, o);
    await p.device.kick();
    expect(await revert(p.db, o, saved)).toEqual({ ok: true });
    // the server wrote meanwhile: the phone joins, and what it sends then is lost
    await WRITES["water"]!(server, o, seeded(1), "S");
    let sends = 0;
    p.net.fault = () => (sends++ ? "lost" : null);
    await p.device.kick();
    expect(sends).toBe(2);
    await setEntryNote(server, o, e!.id, "server");
    await after(o, p);
    const parts = eq(s.catalogParts.itemId, made.itemId);
    for (const db of [server, p.db])
      expect(await db.select().from(s.catalogParts).where(parts)).toHaveLength(1);
  });

  it("a pasto taken away there with the one it saved, that name saved again, a line added here: back, on the one there", async () => {
    const { o, p, id, rows } = await withMeal();
    await toLibrary(server, o, id);
    const saved = await lastRows(server, o);
    const there = await phoneOf(o);
    for (const x of [p, there]) await x.device.kick();
    // both taken away by another device in one change: joined to a glass of the server's
    expect(await revert(there.db, o, saved)).toEqual({ ok: true });
    expect(await revert(there.db, o, rows)).toEqual({ ok: true });
    await WRITES["water"]!(server, o, seeded(1), "S");
    await there.settle();
    const pizza = { name: "Pizza", day: TODAY, minute: null };
    const other = await logEstimate(server, o, pizza, await ctx(server, o));
    if (!other.ok) throw new Error("refused");
    const made = await toLibrary(server, o, other.id);
    if (!made.ok) throw new Error("refused");
    await addLine(p.db, o, id, 50);
    await after(o, p);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect(e!.itemId).toBe(made.itemId);
  });

  it("one pasto changed on both, a field each: both changes stay (Q-647 (a))", async () => {
    const { o, p, id } = await withMeal();
    await setEntryNote(server, o, id, "server");
    await setEntryStatus(p.db, o, id, "skipped", { at: now, today: TODAY });
    await after(o, p);
    const [e] = await server.select().from(s.entries).where(eq(s.entries.id, id));
    expect([e!.note, e!.status]).toEqual(["server", "skipped"]);
  });

  it("a planned blocco ticked offline and on the server too: the sync goes on", async () => {
    const o = await person();
    await furnish(server, o, TODAY);
    const p = await phoneOf(o);
    await p.device.kick();
    const [planned] = await server
      .select()
      .from(s.entries)
      .where(and(ownedBy(s.entries, o), isNotNull(s.entries.blockId)));
    // its entry was there: the same row on both, done once
    for (const [db, at] of [
      [server, now],
      [p.db, new Date(+now + 60_000)],
    ] as const)
      expect(
        await runAct(await placeOf(db, o, at, plainKeep), "changeStatus", [
          planned!.id,
          "done",
        ]),
      ).toMatchObject({ was: "planned" });
    await after(o, p);
    // a day whose entry the server had not written yet: the device picks the blocco's thing, the
    // server writes the Piano's entry and ticks it
    const day = addDays(TODAY, 1);
    await runAct(await placeOf(p.db, o, now, plainKeep), "logPick", [
      "kind:water",
      day,
      780,
      planned!.blockId,
    ]);
    const { id: _id, createdAt: _c, updatedAt: _u, ...row } = planned!;
    const [theirs] = await server
      .insert(s.entries)
      .values({ ...row, day, status: "planned" })
      .returning();
    await runAct(await placeOf(server, o, now, plainKeep), "changeStatus", [
      theirs!.id,
      "done",
    ]);
    await after(o, p);
    const there = await server
      .select({ blockId: s.entries.blockId })
      .from(s.entries)
      .where(and(ownedBy(s.entries, o), eq(s.entries.day, day)));
    // both kept, one of them the blocco's: he takes one away if he wants
    expect(there.map((e) => e.blockId !== null).sort()).toEqual([false, true]);
  });
});
