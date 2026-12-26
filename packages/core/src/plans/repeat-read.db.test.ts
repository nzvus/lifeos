// What «Ripeti» sends to the database, held at its number (W-280 (5); `scripts/floors.json`, the
// three rows of `repeat-actions.ts`): the transaction's BEGIN and COMMIT, and what the page asks, are not in it.
import { drizzle } from "drizzle-orm/pglite";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { run } from "../verbs/door";
import { seeded, strayId } from "../verbs/property";
import {
  readRepeat,
  repeatEntryVerb,
  stopRepeatVerb,
  type Asked,
  type RepeatWhen,
} from "./repeat";
import { clock, NOW, TODAY } from "./test-repeat-days";

const { catalogItems, entries, entryLines } = schema;

it("what each sends: the panel 1 statement, a new repeat 8, a stop 5", async () => {
  const t = await createTestDb({ reads: "plain" });
  const sent: string[] = [];
  const logger = { logQuery: (q: string) => void sent.push(q) };
  const db = drizzle(t.client, { schema, logger }) as unknown as Db;
  const owner = ownerFromVerifiedSession(
    await createTestUser(db as never, "n@example.test"),
  );
  const own = { userId: owner.id };
  const [food] = await db
    .insert(catalogItems)
    .values({ ...own, catalog: "food", name: "Pane" })
    .returning();
  const [e] = await db
    .insert(entries)
    .values({ ...own, kind: "meal", day: TODAY, status: "done" })
    .returning();
  const line = { itemId: food!.id, name: "Pane", quantity: "50", unit: "g" };
  await db.insert(entryLines).values({ ...own, entryId: e!.id, position: 0, ...line });
  const p = { id: e!.id, clock, at: NOW, today: TODAY };
  const when: RepeatWhen = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 480 } };
  const counted = async (ask: () => Promise<unknown>) => {
    sent.length = 0;
    await ask();
    return sent.length;
  };
  const by = (n: number) => ({ id: strayId(seeded(n)), lost: [] });
  const go =
    (verb: typeof repeatEntryVerb | typeof stopRepeatVerb, input: { asked: Asked }) =>
    () =>
      run(db, owner, verb as typeof stopRepeatVerb, input, { changeId: input.asked.id });
  // the lock, the read, the free name; the blocco, its parts, its values, the entry, the change
  const save = { ...p, when, amounts: false, asked: by(1) };
  expect(await counted(go(repeatEntryVerb, save))).toBe(8);
  expect(await counted(() => readRepeat(db, owner, e!.id, clock))).toBe(1);
  expect(await readRepeat(db, owner, e!.id, clock)).toMatchObject(when);
  // the lock, the read, its rows still planned; the blocco, the change
  expect(await counted(go(stopRepeatVerb, { ...p, asked: by(2) }))).toBe(5);
  // and none of it before the entry's owner is asked for: another's is one read, no more
  expect(await counted(() => readRepeat(db, owner, strayId(seeded(9)), clock))).toBe(1);
  await t.close();
});
