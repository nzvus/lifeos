// Two commands at the same moment (W-287), as far as one connection can say: a command that finds
// what it read is no more so runs again whole; a row put back never lands on one it did not read.
// The meeting itself takes two connections: `scripts/race/pairs.ts`.
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as z from "zod";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { Stale } from "../db/whole";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { defineVerb, run } from "./door";
import { Writer } from "./writer";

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
  expect(await w.putBack(settings, [was], [])).toBe(0);
  expect(await born()).toEqual([1980]);
  expect(await w.putBack(settings, [was], [row!])).toBe(1);
  expect(await born()).toEqual([1970]);
});
