// What «Ripeti» sends to the database, held at its number (W-280 (5); `scripts/floors.json`, the
// three rows of `repeat-actions.ts`): the transaction's BEGIN and COMMIT, and what the page asks,
// are not in it.
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { IsoDate } from "../engines/time";
import { ownerFromVerifiedSession } from "../identity/owner";
import { seeded, strayId } from "../verbs/property";
import { readRepeat, repeatEntry, stopRepeat } from "./repeat";

const { catalogItems, entries, entryLines } = schema;
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const today = "2026-11-11" as IsoDate;

it("what each sends: the panel 1, a new repeat 3, a change of it 5, a stop 4; another's entry 1", async () => {
  const t = await createTestDb({ reads: "plain" });
  const sent: string[] = [];
  const logger = { logQuery: (q: string) => void sent.push(q) };
  const db = drizzle(t.client, { schema, logger }) as unknown as Db;
  const user = async (name: string) =>
    ownerFromVerifiedSession(await createTestUser(db as never, name + "@example.test"));
  const [owner, other] = [await user("a"), await user("b")];
  const own = { userId: owner.id };
  const [food] = await db
    .insert(catalogItems)
    .values({ ...own, catalog: "food", name: "Pane" })
    .returning();
  const line = { ...own, itemId: food!.id, name: "Pane", quantity: "50", unit: "g" };
  const meal = async () => {
    const [e] = await db
      .insert(entries)
      .values({ ...own, kind: "meal", day: today, status: "done" })
      .returning();
    await db.insert(entryLines).values({ ...line, entryId: e!.id, position: 0 });
    return e!.id;
  };
  const [id, twin] = [await meal(), await meal()];
  const counted = async (ask: () => Promise<unknown>) => {
    sent.length = 0;
    const got = await ask();
    return [sent.length, got];
  };
  const r = seeded(280);
  const by = () => ({ id: strayId(r), lost: [] });
  const p = { clock, at: new Date("2026-11-11T19:00:00.000Z"), today };
  const save = (minute: number, asked = by()) => {
    const when = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute } };
    return () => repeatEntry(db, owner, { ...p, id, when, amounts: false, asked });
  };
  const panel = (who = owner, of = id) => counted(() => readRepeat(db, who, of, clock));
  expect(await panel()).toEqual([1, null]);
  // the lock, the read, what it names held; the blocco, its parts, its values, the entry and the
  // change in one
  expect(await counted(save(480))).toEqual([3, expect.objectContaining({ did: "made" })]);
  expect(await panel()).toEqual([1, expect.objectContaining({ at: { minute: 480 } })]);
  // the same foods on another entry, of no blocco: found with no other read
  expect(await panel(owner, twin)).toEqual([1, null]);
  expect(await panel(other)).toEqual([1, null]);
  // the lock, the read; its values dropped and written in one, its rows still planned, the change
  expect(await counted(save(540))).toEqual([
    5,
    expect.objectContaining({ did: "changed" }),
  ]);
  expect(await panel()).toEqual([1, expect.objectContaining({ at: { minute: 540 } })]);
  // the lock, the read; its rows held, so a set being saved is seen (W-287); the blocco, those rows
  // and the change in one
  expect(await counted(() => stopRepeat(db, owner, { ...p, id, asked: by() }))).toEqual([
    4,
    [],
  ]);
  await t.close();
});
