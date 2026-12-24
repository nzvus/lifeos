// The counts of `suspect-rows.ts` on made-up rows: each rule finds its own, and nothing is written.
import { expect, it } from "vitest";
import * as s from "../packages/core/src/db/schema";
import { createTestDb, createTestUser } from "../packages/core/src/db/test-db";
import { ownerFromVerifiedSession } from "../packages/core/src/identity/owner";
import { countSuspects } from "./suspect-rows";

it("counts the rows each fault may have left wrong", async () => {
  const { db, close } = await createTestDb();
  const a = ownerFromVerifiedSession(await createTestUser(db, "a@example.test"));
  const add = async (kind, startAt, values = {}, more = {}) => {
    const [e] = await db
      .insert(s.entries)
      .values({
        userId: a.id,
        kind,
        day: "2026-06-11",
        status: "done",
        startAt: startAt && new Date(startAt),
        ...more,
      })
      .returning();
    for (const [field, v] of Object.entries(values))
      await db.insert(s.entryValues).values({
        userId: a.id,
        entryId: e.id,
        field,
        ...(typeof v === "number" ? { num: String(v) } : { text: v }),
      });
    return e.id;
  };
  const made = (hm) => ({ createdAt: new Date(`2026-06-11T${hm}:00Z`) });
  await add("weigh_in", null, { weightKg: 80 }, made("01:00"));
  await add(
    "weigh_in",
    "2026-06-11T05:00Z",
    { weightKg: 76, waistCm: 90 },
    made("05:00"),
  );
  await add(
    "weigh_in",
    "2026-06-11T06:00Z",
    { weightKg: 80, waistCm: 90 },
    made("06:00"),
  );
  await add(
    "weigh_in",
    "2026-06-11T07:00Z",
    { weightKg: 77, waistCm: 89 },
    made("07:00"),
  );
  const nap = { endAt: new Date("2026-06-11T13:40Z") };
  await add("sleep", "2026-06-11T13:00Z", {}, { ...nap, source: "device" });
  await add("sleep", "2026-06-11T13:00Z", { bandRead: "{}" }, nap);
  // the same glass twice in a minute, and once later
  for (const hm of ["10:00", "10:01", "12:00"])
    await add("water", `2026-06-11T${hm}Z`, { ml: 500 }, made(hm));
  // a session ended three hours after its last set
  const session = await add(
    "session",
    "2026-06-11T16:00Z",
    {},
    { endAt: new Date("2026-06-11T20:00Z") },
  );
  const ex = await add("session_exercise", null, {}, { parentId: session });
  await db.insert(s.trainingSets).values({
    userId: a.id,
    entryId: ex,
    position: 0,
    done: true,
    endedAt: new Date("2026-06-11T17:00Z"),
  });
  const before = await db.select().from(s.entries);
  const got = await countSuspects(db, a);
  expect(Object.values(got)).toEqual([
    { waistCm: { rows: 3, maybe: 1 } },
    {},
    {},
    { sure: 1 },
    { maybe: 1 },
    { maybe: 1 },
    { rows: 1, maybe: 1 },
    { maybe: 1 },
  ]);
  expect(await db.select().from(s.entries)).toEqual(before);
  await close();
});
