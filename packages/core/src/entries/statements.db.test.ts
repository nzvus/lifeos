// PRD-31, W-183: a value or an hour saved on a voce costs the statements it cost before a device
// wrote rows (main at fbf03304, counted by this same test there): whose row it is comes with the
// read already made.
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setEntryNum, updateEntry } from "./index";
import { setEntryTime } from "./times";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let statements = 0;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: () => void (statements += 1) };
  db = drizzle(t.client, { schema, logger }) as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());

const CASES = [
  ["water", "ml", 250],
  ["steps", "steps", 900],
  ["sleep", "quality", 4],
  ["checkin", "mood", 3],
] as const;

it.each(CASES)("%s: a number, an hour, its sheet", async (kind, field, value) => {
  const { entries } = schema;
  const start = new Date("2026-06-11T06:00Z");
  const end = kind === "sleep" ? new Date("2026-06-11T07:00Z") : null;
  const [row] = await db
    .insert(entries)
    .values({
      userId: a.id,
      kind,
      day: "2026-06-11",
      status: "done",
      startAt: start,
      endAt: end,
    })
    .returning({ id: entries.id });
  const cost = async (save: () => Promise<unknown>) => {
    const was = statements;
    const done = await save();
    expect(done).not.toBeUndefined();
    expect(done).not.toBe(false);
    return statements - was;
  };
  const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
  const e = {
    kind,
    day: "2026-06-11" as const,
    status: "done" as const,
    startAt: start,
    endAt: end,
    note: "",
    values: [{ field, num: String(value) }],
  };
  expect({
    number: await cost(() => setEntryNum(db, a, row!.id, field, value)),
    hour: await cost(() => setEntryTime(db, a, row!.id, 600, clock, start)),
    sheet: await cost(() => updateEntry(db, a, row!.id, e, [field])),
  }).toEqual({ number: 5, hour: 3, sheet: 5 });
  await db.delete(entries).where(eq(entries.id, row!.id));
});
