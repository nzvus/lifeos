// Two commands at the same moment (W-287), as far as one connection can say: a command that finds
// what it read is no more so runs again whole; a row put back never lands on one it did not read.
// The meeting itself takes two connections: `scripts/race/pairs.ts`.
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import { entries, entryValues, settings } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { Stale } from "../db/whole";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { applyRows } from "../sync/batch";
import { defineVerb, run } from "./door";
import { revert, Writer } from "./writer";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());

const born = async () =>
  (await db.select().from(settings).where(eq(settings.userId, a.id))).map(
    (r) => r.birthYear,
  );

/** Says a year, then finds what it read stale `times` times. */
const saying = (birthYear: number, times: number) => {
  let left = times;
  return defineVerb({
    name: "say",
    input: z.object({}),
    write: async (w) => {
      await w.put(settings, { birthYear }, { birthYear });
      if (left-- > 0) throw new Stale("read again");
    },
  });
};

it("a command that read what is no more so runs again, whole; three times at most", async () => {
  const ran = await run(db, a, saying(1980, 2), {});
  // the one change is the last run's: the two before left nothing, no «before» of theirs
  expect(ran).toMatchObject({ ok: true, changes: [{ before: [], after: [{}] }] });
  expect(await born()).toEqual([1980]);
  await expect(run(db, a, saying(1990, 3), {})).rejects.toBeInstanceOf(Stale);
  expect(await born()).toEqual([1980]);
});

it("a row put back is not set over one its caller did not find there", async () => {
  const w = new Writer(db, a);
  const [row] = await db.select().from(settings).where(eq(settings.userId, a.id));
  const was = { ...row!, birthYear: 1970 };
  const putBack = async (before: NonNullable<typeof row>[]) => {
    await w.putBackLater(settings, [was], before);
    await w.send();
    return w.changes.flatMap((c) => c.after).length;
  };
  expect(await putBack([])).toBe(0);
  expect(await born()).toEqual([1980]);
  expect(await putBack([row!])).toBe(1);
  expect(await born()).toEqual([1970]);
});

/** An entry with 8,000 values: more than PGlite, the phone's too, takes in one statement. */
async function many() {
  const [e] = await db
    .insert(entries)
    .values({ userId: a.id, kind: "meal", day: "2026-11-11", status: "done" })
    .returning();
  const own = { userId: a.id, entryId: e!.id };
  const all = Array.from({ length: 8000 }, (_, i) => ({
    ...own,
    field: `f${i}`,
    num: String(i),
  }));
  for (let i = 0; i < all.length; i += 4000)
    await db.insert(entryValues).values(all.slice(i, i + 4000));
  const its = eq(entryValues.entryId, e!.id);
  const values = () =>
    db.select().from(entryValues).where(its).orderBy(entryValues.field);
  return { its, values };
}

it.each([
  ["8,000 values changed", 8000],
  ["7,200 values changed and 800 taken out", 7200],
])(
  "the undo of %s",
  async (_, left) => {
    const { its, values } = await many();
    const was = await values();
    const last = and(its, sql`${entryValues.field} like '%9'`)!;
    const verb = defineVerb({
      name: "seven",
      input: z.object({}),
      write: async (w) => {
        if (left < 8000) await w.drop(entryValues, last);
        await w.change(entryValues, its, { num: "7" });
      },
    });
    const ran = await run(db, a, verb, {});
    if (!ran.ok) throw new Error(ran.detail);
    expect(await values()).toHaveLength(left);
    expect(await revert(db, a, ran.changes)).toEqual({ ok: true });
    expect(await values()).toEqual(was);
  },
  60_000,
);

it("another device's change of 8,000 values is written whole", async () => {
  const { values } = await many();
  const before = await values();
  const after = before.map((r) => ({ ...r, num: "7.0000" }));
  await applyRows(db, a, [{ table: "entry_values", before, after }]);
  expect(await values()).toEqual(after);
}, 60_000);
