// A tracker of the user's own archived: its repeat stops, said, and starts again with it, as any other
// thing's (W-286; PL-03, PL-40, PL-70, `archived-repeat.db.test.ts`); one put by hand on a day stays.
import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { createEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { buildUserKind, createUserKind, userKindId } from "../kinds/user";
import { act, undo } from "../verbs";
import { readBlocks, setBlockWhat } from "./blocks";
import { repeatEntry } from "./repeat";
import { at8, clock, NOW, on, p, repeatBed, TODAY } from "./test-repeat";
import { planOn, readPlanDay, writeDayPlan } from "./write-day";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let key: string;
let id: string;
const { item, rows } = repeatBed(() => ({ db, a, food: "" }));

const tracker = async (owner: Owner, name: string) => {
  const input = { name, family: "habit", shape: "instant", fields: [] };
  const made = buildUserKind(input, new Set());
  if (!made.ok) throw new Error("tracker");
  return createUserKind(db, owner, made.row as never);
};
afterEach(() => close());
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(db as never, "tracker@example.test"));
  key = await tracker(a, "Stretching");
  id = (await userKindId(db, a, key))!;
});

/** A blocco of these, as its Composer makes one. */
const blockOf = async (name: string, recurrence: string, ...what: string[]) => {
  const block = await item("block", name);
  await db.insert(s.catalogValues).values(
    Object.entries({ area: "Corpo", recurrence }).map(([field, text]) => ({
      ...{ userId: a.id, itemId: block, field, text },
    })),
  );
  const [kind] = what;
  expect(await setBlockWhat(db, a, block, { kind: kind! })).toBe("ok");
  return block;
};
const DAILY = '{"type":"daily"}';
/** What a coming day plans, and what it writes when it comes. */
const comes = async (day: IsoDate) => {
  const { held, input } = await readPlanDay(db, a, day, clock);
  const shown = planOn(day, held, input).length;
  await writeDayPlan(db, a, day, clock);
  return [shown, (await rows(day)).length];
};
const bin = async (verb: "archive" | "restore" = "archive") => {
  const r = await act(db, a, verb, "tracker", id, {});
  if (!r.ok) throw new Error(r.refused);
  return r;
};
const stored = async () => [
  await db.select().from(s.kinds).where(eq(s.kinds.userId, a.id)),
  await db.select().from(s.catalogItems).where(eq(s.catalogItems.userId, a.id)),
  await db.select().from(s.catalogValues).where(eq(s.catalogValues.userId, a.id)),
];
const byHand = (day: IsoDate) =>
  createEntry(
    db,
    a,
    {
      ...{ kind: key, day, status: "planned", note: "", values: [] },
      ...{ startAt: instantAt(day, 600, clock), endAt: null },
    },
    NOW,
  );

it("its repeat stops, said, shown and written alike; «Annulla» and «Ripristina» start it again", async () => {
  await blockOf("Ogni mattina", DAILY, key);
  expect(await comes(on(1))).toEqual([1, 1]);
  const live = await stored();
  const gone = await bin();
  expect(gone.stops).toBe(true);
  expect(await comes(on(2))).toEqual([0, 0]);
  expect(await undo(db, a, gone.undo!)).toMatchObject({ ok: true });
  expect(await stored()).toEqual(live);
  expect(await comes(on(3))).toEqual([1, 1]);
  await bin();
  expect(await comes(on(4))).toEqual([0, 0]);
  expect((await bin("restore")).stops).toBeUndefined();
  expect(await comes(on(5))).toEqual([1, 1]);
  // what the days held stays
  expect(await rows(on(1))).toHaveLength(1);
});

it("one put by hand on a day to come stays, and can be ticked", async () => {
  const hand = await byHand(on(3));
  expect((await bin()).stops).toBeUndefined();
  expect((await rows(on(3))).map((r) => [r.id, r.status])).toEqual([[hand, "planned"]]);
  expect(await comes(on(3))).toEqual([0, 1]);
});

it("in a ciclo: its blocco is gone with it, no repeat is said, and comes back", async () => {
  const block = await blockOf("Nel ciclo", '{"type":"inCycle"}', key);
  expect((await readBlocks(db, a)).map((b) => b.id)).toEqual([block]);
  expect((await bin()).stops).toBeUndefined();
  expect(await readBlocks(db, a)).toEqual([]);
  await bin("restore");
  expect((await readBlocks(db, a)).map((b) => b.id)).toEqual([block]);
});

it("another tracker's, a built-in kind's and another person's go on", async () => {
  const other = await tracker(a, "Lettura");
  await blockOf("Lettura", DAILY, other);
  await blockOf("Acqua", DAILY, "water");
  const b = ownerFromVerifiedSession(
    await createTestUser(db as never, "else@example.test"),
  );
  await tracker(b, "Stretching");
  await blockOf("Stretching", DAILY, key);
  const theirs = (await userKindId(db, b, key))!;
  expect(await act(db, b, "archive", "tracker", theirs, {})).toMatchObject({ ok: true });
  expect(await readBlocks(db, a)).toHaveLength(3);
  expect((await bin()).stops).toBe(true);
  expect((await readBlocks(db, a)).map((x) => x.name)).toEqual(["Acqua", "Lettura"]);
  expect(await act(db, b, "archive", "tracker", id, {})).toMatchObject({
    refused: "not_found",
  });
  const own = and(eq(s.kinds.userId, a.id), eq(s.kinds.id, id));
  expect((await db.select().from(s.kinds).where(own))[0]!.archivedAt).not.toBeNull();
});

it("it is never deleted, repeated or not: archived only (PA-18)", async () => {
  await blockOf("Ogni mattina", DAILY, key);
  for (const verb of ["archive", "restore"] as const) {
    expect(await act(db, a, "delete", "tracker", id, {})).toMatchObject({
      refused: "verb_not_allowed",
    });
    await bin(verb);
  }
  expect(await comes(on(1))).toEqual([1, 1]);
});

it("«Ripeti» is not offered on one: nothing to stop there", async () => {
  const hand = await byHand(TODAY);
  const r = await repeatEntry(db, a, { id: hand, when: at8, amounts: false, ...p });
  expect(r).toEqual({ ok: false, refused: "cannot" });
});
