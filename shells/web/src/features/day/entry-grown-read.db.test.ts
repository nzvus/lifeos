import { afterAll, beforeAll, expect, it } from "vitest";
import { item } from "@lifeos/core/day/test-day";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { counting, createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import type { Goal } from "@lifeos/core/goals";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { readEntryGrown } from "./entry-grown-read";

const DAY = "2026-11-27";
let db: Db;
let close: () => Promise<void>;
let owner: Owner;
let sent: ReturnType<typeof counting>;

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  sent = counting(t.client);
  owner = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  for (const [kind, day, field, num] of [
    ["steps", "2026-11-28", "steps", "1"],
    ["steps", DAY, "steps", "4200"],
    ["steps", DAY, "steps", "9000"],
    ["steps", "2026-08-30", "steps", "7000"], // the 90th day back, the day itself the first
    ["steps", "2026-08-29", "steps", "1"],
    ["trip", DAY, "distanceKm", "5.5"],
    ["trip", DAY, "walkingM", "800"],
    ["meal", DAY, "servings", "2"],
  ] as const) {
    const [e] = await db
      .insert(s.entries)
      .values({ userId: owner.id, kind, day, status: "done" })
      .returning({ id: s.entries.id });
    await db
      .insert(s.entryValues)
      .values({ userId: owner.id, entryId: e!.id, field, num });
  }
});
afterAll(() => close());

const goal = (source: string, over: Partial<Goal> = {}): Goal => ({
  ...{ id: source, source, metric: {}, target: "at_least", value: 1 },
  ...{ low: null, high: null, by: null, since: "2026-10-01" },
  ...over,
});
const day = ["steps", "meal", "trip", "checkin", "steps", "water"].map((k) => item(k));

it("the day's types with no builder of their own: 90 days of each one's number, in one read (read-door 5c)", async () => {
  sent.n = 0;
  const { date, histories } = await readEntryGrown(db, owner, day, null, DAY);
  expect(sent.n).toBe(1);
  expect(date).toBe(DAY);
  expect([...histories]).toEqual([
    [
      "steps",
      [
        { day: "2026-08-30", n: 7000 },
        { day: DAY, n: 9000 },
      ],
    ],
    ["trip", [{ day: DAY, n: 5.5 }]],
    ["checkin", []],
    ["water", []],
  ]);
  await readEntryGrown(db, owner, [item("meal")], null, DAY);
  expect(sent.n).toBe(1);
});

it("its aim: his «at least» goal on the type that holds a number, on weekdays when it says so", async () => {
  const goals = [
    goal("steps", { target: "reach", value: 5 }),
    goal("steps", { value: 8000, metric: { days: "weekdays" } }),
    goal("trip", { value: 3 }),
    goal("checkin", { target: "at_most" }),
    goal("water", { value: null }),
  ];
  const { aims } = await readEntryGrown(db, owner, day, goals, DAY);
  expect([...aims]).toEqual([
    ["steps", { value: 8000, weekdaysOnly: true }],
    ["trip", { value: 3, weekdaysOnly: false }],
    ["checkin", null],
    ["water", null],
  ]);
  const none = await readEntryGrown(db, owner, day, null, DAY);
  expect([...none.aims.values()]).toEqual([null, null, null, null]);
});
