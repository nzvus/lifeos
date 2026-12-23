// W-233: the band's facts fit the tables as they are (no migration): `source` «device», the new
// fields as rows of `entry_values`; written twice by the plan, nothing doubles. Made-up rows.
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { entries, entryValues } from "../db/schema";
import { createTestDb, createTestUser, type TestDb } from "../db/test-db";
import {
  planBand,
  bandFacts,
  rowsOfFact,
  SEAL,
  type BandRows,
  type StoredEntry,
} from ".";

let db: TestDb;
let close: () => Promise<void>;
let userId: string;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
  userId = await createTestUser(db, "band@example.test");
});
afterAll(() => close());

const bed = Date.parse("2026-06-10T21:00Z");
const midnight = Date.parse("2026-06-10T22:00Z");
const rows: BandRows = {
  devices: [{ device: 1, key: "made-up" }],
  minutes: Array.from({ length: 600 }, (_, i) => ({
    device: 1,
    at: midnight / 1000 + i * 60,
    steps: i % 97 === 0 ? 12 : 0,
  })),
  days: [
    {
      device: 1,
      at: midnight,
      zone: 8,
      steps: 84,
      hrRest: 55,
      hrMean: 70,
      hrMax: 120,
      hrMin: 50,
      stressMean: 30,
      spo2Mean: 97,
    },
  ],
  nights: [
    {
      device: 1,
      at: bed,
      bed,
      wake: bed + 8 * 3_600_000,
      ended: 1,
      deepMin: 100,
      lightMin: 250,
      remMin: 120,
      awakeMin: 10,
    },
  ],
};

async function stored(): Promise<StoredEntry[]> {
  const list = await db.select().from(entries).where(eq(entries.userId, userId));
  const values = await db
    .select()
    .from(entryValues)
    .where(eq(entryValues.userId, userId));
  return list.map((e) => {
    const own = values.filter((v) => v.entryId === e.id);
    return {
      ...e,
      deleted: e.deletedAt !== null,
      values: Object.fromEntries(
        own.flatMap((v) => (v.num === null ? [] : [[v.field, Number(v.num)]])),
      ),
      seal: own.find((v) => v.field === SEAL)?.text ?? null,
    };
  });
}

it("every fact is stored and read back as the band said it; read again, all the same", async () => {
  const facts = bandFacts(rows, {
    owner: userId,
    clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  });
  const { add } = planBand(facts, await stored());
  expect(add).toEqual(facts);
  expect(new Set(facts.map((f) => f.kind))).toEqual(
    new Set(["steps", "sleep", "vitals"]),
  );
  for (const f of add) {
    const { entry, values } = rowsOfFact(f);
    await db.insert(entries).values({ ...entry, userId });
    await db.insert(entryValues).values(values.map((v) => ({ ...v, userId })));
  }
  const again = planBand(facts, await stored());
  expect(again).toMatchObject({ add: [], change: [], left: [], bin: [] });
  expect(again.same).toHaveLength(facts.length);
  const [n] = await db.select({ n: sql<number>`count(*)::int` }).from(entries);
  expect(n!.n).toBe(facts.length);
});
