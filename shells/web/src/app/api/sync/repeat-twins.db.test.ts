/**
 * «Ripeti» on a device and on the server before a sync (PL-44; DT-66, ADR-0070, W-237): the same
 * thing at the same hour is one repeat, the one there, on the days of both; anything else of that
 * name stays beside it, with a number. Nothing is set aside, so nothing typed on the entry is.
 * Made-up data; the other joins: `day.db.test.ts`, `twins.db.test.ts`.
 */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { logicalDay } from "@lifeos/core/engines/time";
import { addEntryLine, createEntry, setEntryNote } from "@lifeos/core/entries";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { readBlocks } from "@lifeos/core/plans/blocks";
import {
  readRepeat,
  repeatEntry,
  stopRepeat,
  type RepeatWhen,
} from "@lifeos/core/plans/repeat";
import { readAside } from "@lifeos/core/sync/outbox";
import { logEstimate } from "@lifeos/core/things/log";
import { act } from "@lifeos/core/verbs/index";
import { recorded } from "@lifeos/core/verbs/undo";
import { revert } from "@lifeos/core/verbs/writer";
import { drawn, ids, phone, type Phone } from "./test-phone";

const state = vi.hoisted(() => ({ db: null as unknown, session: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ getSession: async () => state.session }));
const { POST } = await import("./route");
const { GET } = await import("./load/route");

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
async function pizza(db: Db, o: Owner, name = "Pizza") {
  const choices = await readFoodChoices(db, o, TODAY);
  const ask = { name, day: TODAY, minute: null };
  const made = await logEstimate(db, o, ask, { clock, now, today: TODAY, choices });
  if (!made.ok) throw new Error("refused");
  return made.id;
}
/** A phone in step with the server, as many pasti «Pizza» of today on both. */
async function pizzas(n = 1) {
  const o = ownerFromVerifiedSession(
    await createTestUser(server as never, `repeat${++people}@example.test`),
  );
  await server.insert(s.settings).values({ userId: o.id, timezone: "Europe/Rome" });
  const id: string[] = [];
  for (let i = 0; i < n; i++) id.push(await pizza(server, o));
  const signIn = (x: Owner) => void (state.session = { user: { id: x.id } });
  const p = await phone(o, { POST, GET, signIn });
  closes.push(p.close);
  await p.device.kick();
  return { o, p, id: id[0]!, other: id[1]! };
}
const at8: RepeatWhen = { days: [2, 4], at: { minute: 480 } };
const at9: RepeatWhen = { days: [2, 4], at: { minute: 540 } };
async function repeat(db: Db, o: Owner, id: string, when = at8) {
  const ask = { id, when, amounts: false, today: TODAY, clock, at: now };
  const r = await repeatEntry(db, o, ask);
  if (!r.ok) throw new Error(r.refused);
  return r;
}
const stop = (db: Db, o: Owner, id: string) =>
  stopRepeat(db, o, { id, today: TODAY, clock, at: now });
/** Sent and taken: nothing aside, the two sides hold the same; the repeats there are. */
async function after(o: Owner, p: Phone) {
  await p.settle();
  expect(await readAside(p.db, o)).toEqual([]);
  expect(p.device.state).toMatchObject({ at: "synced", outbox: 0 });
  expect(await ids(p.db, o)).toEqual(await ids(server, o));
  expect(await drawn(p.db, o)).toEqual(await drawn(server, o));
  return readBlocks(server, o);
}
const entry = async (id: string) =>
  (await server.select().from(s.entries).where(eq(s.entries.id, id)))[0]!;
const addLine = (db: Db, o: Owner, id: string, name: string) =>
  addEntryLine(db, o, id, {
    ...{ itemId: null, productId: null, name, quantity: "20", unit: "g" },
    per100: { kcal: "100" },
  });
/** These pasti named «Pizza» on both, so their repeats are, whatever the foods. */
async function label(o: Owner, p: Phone, of: string[]) {
  const named = { userId: o.id, field: "label", text: "Pizza" };
  for (const db of [server, p.db])
    await db.insert(s.entryValues).values(of.map((entryId) => ({ ...named, entryId })));
}

it("one thing repeated on both, a note typed on the phone's: one repeat, the note there", async () => {
  const { o, p, id } = await pizzas();
  const theirs = await repeat(server, o, id);
  await repeat(p.db, o, id);
  await setEntryNote(p.db, o, id, "telefono");
  const all = await after(o, p);
  expect(all.map((b) => [b.id, b.name])).toEqual([[theirs.blockId, "Pizza"]]);
  expect(await entry(id)).toMatchObject({ note: "telefono", blockId: theirs.blockId });
  for (const db of [server, p.db])
    expect(await readRepeat(db, o, id, clock)).toMatchObject(at8);
});

it("two entries of the thing, one repeated on each side: one repeat, both notes there", async () => {
  const { o, p, id, other } = await pizzas(2);
  const theirs = await repeat(server, o, id);
  await setEntryNote(server, o, id, "server");
  await repeat(p.db, o, other);
  await setEntryNote(p.db, o, other, "telefono");
  expect((await after(o, p)).map((b) => b.id)).toEqual([theirs.blockId]);
  // one entry a day is the repeat's (`link`): the phone's is found by its thing
  expect(await entry(id)).toMatchObject({ note: "server", blockId: theirs.blockId });
  expect(await entry(other)).toMatchObject({ note: "telefono", blockId: null });
});

it("other days on each side: one repeat, on the days of both; of two notes the phone's", async () => {
  const { o, p, id } = await pizzas();
  await repeat(server, o, id);
  await setEntryNote(server, o, id, "server");
  await repeat(p.db, o, id, { ...at8, days: [4, 6] });
  await setEntryNote(p.db, o, id, "telefono");
  const all = await after(o, p);
  expect(all.map((b) => b.recurrence)).toEqual([{ type: "weekdays", days: [2, 4, 6] }]);
  expect((await entry(id)).note).toBe("telefono");
});

it("a line typed on the phone before its repeat, of one name: one repeat, the line in its pasto", async () => {
  const { o, p, id } = await pizzas();
  await label(o, p, [id]);
  await repeat(server, o, id);
  const line = await addLine(p.db, o, id, "Olio");
  await repeat(p.db, o, id);
  expect(await after(o, p)).toHaveLength(1);
  expect((await ids(server, o))["entry_lines"]).toContain(line);
});

it("another hour on each side: both stay, the phone's with a number and the thing's title", async () => {
  const { o, p, id } = await pizzas();
  await repeat(server, o, id);
  const mine = await repeat(p.db, o, id, at9);
  const all = await after(o, p);
  expect(all.map((b) => [b.name, b.title, b.when])).toEqual([
    ["Pizza", undefined, { kind: "time", atMin: 480 }],
    ["Pizza 2", "Pizza", { kind: "time", atMin: 540 }],
  ]);
  expect((await entry(id)).blockId).toBe(mine.blockId);
});

it("the entry repeated there repeated here at another hour, its day taken by the other: two", async () => {
  const { o, p, id, other } = await pizzas(2);
  const theirs = await repeat(server, o, id);
  // the one that comes to the day is written before the one that leaves it
  await repeat(p.db, o, other);
  const mine = await repeat(p.db, o, id, at9);
  expect(await after(o, p)).toHaveLength(2);
  expect((await entry(other)).blockId).toBe(theirs.blockId);
  expect((await entry(id)).blockId).toBe(mine.blockId);
});

it("two repeats on each side, made in the other order: two, each at its hour", async () => {
  const { o, p, id, other } = await pizzas(2);
  await repeat(server, o, id);
  await repeat(server, o, other, at9);
  await repeat(p.db, o, other, at9);
  await repeat(p.db, o, id);
  const all = await after(o, p);
  expect(all.map((b) => b.when)).toEqual([
    { kind: "time", atMin: 480 },
    { kind: "time", atMin: 540 },
  ]);
});

it("another thing of the same name at the same hour: not joined, both stay", async () => {
  const { o, p, id, other } = await pizzas(2);
  await addLine(server, o, other, "Olio");
  await p.device.kick();
  await label(o, p, [id, other]);
  await repeat(server, o, id);
  const mine = await repeat(p.db, o, other);
  const all = await after(o, p);
  expect(all.map((b) => [b.name, b.lines!.length])).toEqual([
    ["Pizza", 1],
    ["Pizza 2", 2],
  ]);
  expect((await entry(other)).blockId).toBe(mine.blockId);
});

it("a name the database lets two have, a cibo's and a repeat taken away: not joined", async () => {
  const { o, p, id } = await pizzas();
  await act(server, o, "create", "food", null, {
    name: "Pizza",
    values: { kcal: 250, protein: 3 },
  } as never);
  const gone = await repeat(server, o, id);
  const bin = await act(server, o, "delete", "block", gone.blockId, {} as never);
  expect(bin).toMatchObject({ ok: true });
  const mine = await repeat(p.db, o, id);
  const all = await after(o, p);
  expect(all.map((b) => [b.id, b.name])).toEqual([[mine.blockId, "Pizza"]]);
  const foods = and(ownedBy(s.catalogItems, o), eq(s.catalogItems.catalog, "food"));
  expect(await server.select().from(s.catalogItems).where(foods)).toHaveLength(1);
});

it("repeated and stopped on the phone, repeated there: the one there stays", async () => {
  const { o, p, id } = await pizzas();
  const theirs = await repeat(server, o, id);
  await repeat(p.db, o, id, { ...at8, days: [6] });
  await stop(p.db, o, id);
  const all = await after(o, p);
  expect(all.map((b) => [b.id, b.recurrence])).toEqual([
    [theirs.blockId, { type: "weekdays", days: [2, 4] }],
  ]);
});

it("repeated and stopped there, repeated on the phone: the phone's stays", async () => {
  const { o, p, id } = await pizzas();
  await repeat(server, o, id);
  await stop(server, o, id);
  const mine = await repeat(p.db, o, id);
  expect((await after(o, p)).map((b) => b.id)).toEqual([mine.blockId]);
  expect(await readRepeat(p.db, o, id, clock)).toMatchObject(at8);
});

it("a repeat undone there and made again, a note typed on its entry here: one, the note there", async () => {
  const { o, p, id } = await pizzas();
  const first = await recorded(() => repeat(server, o, id));
  await p.device.kick();
  expect(await revert(server, o, first.changes)).toEqual({ ok: true });
  const again = await repeat(server, o, id);
  await setEntryNote(p.db, o, id, "telefono");
  expect((await after(o, p)).map((b) => b.id)).toEqual([again.blockId]);
  expect(await entry(id)).toMatchObject({ note: "telefono", blockId: again.blockId });
});

it.each([
  ["joined", at8],
  ["numbered", at9],
])("«Annulla» after the join (%s): refused, nothing changed", async (_, when) => {
  const { o, p, id } = await pizzas();
  await repeat(server, o, id);
  const mine = await recorded(() => repeat(p.db, o, id, when));
  await setEntryNote(p.db, o, id, "telefono");
  const all = await after(o, p);
  expect(await revert(p.db, o, mine.changes)).toEqual({
    ok: false,
    refused: "changed",
  });
  expect(await after(o, p)).toEqual(all);
});

it("«Annulla» there after the join: answered, and the phone's note stays", async () => {
  const { o, p, id } = await pizzas();
  const theirs = await recorded(() => repeat(server, o, id));
  await repeat(p.db, o, id, { ...at8, days: [6] });
  await setEntryNote(p.db, o, id, "telefono");
  await after(o, p);
  expect(await revert(server, o, theirs.changes)).toEqual({
    ok: false,
    refused: "changed",
  });
  await after(o, p);
  expect((await entry(id)).note).toBe("telefono");
});

it("a kind alone repeated on each side at one hour is one repeat; at two, two (W-283)", async () => {
  const { o, p } = await pizzas();
  const water = async (db: Db, ml: string) =>
    createEntry(db, o, {
      ...{ kind: "water", day: TODAY, status: "done", startAt: now, endAt: null },
      ...{ note: "", values: [{ field: "ml", num: ml }] },
    });
  const theirs = await repeat(server, o, await water(server, "500"));
  await repeat(p.db, o, await water(p.db, "250"), { ...at8, days: [4, 6] });
  const all = await after(o, p);
  expect(all.map((b) => [b.id, b.recurrence])).toEqual([
    [theirs.blockId, { type: "weekdays", days: [2, 4, 6] }],
  ]);
  await repeat(p.db, o, await water(p.db, "250"), at9);
  expect(await after(o, p)).toHaveLength(2);
});
