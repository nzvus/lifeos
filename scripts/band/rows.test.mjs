// BD-44, W-233: the one command that takes the band's rows away leaves every other row as it was,
// and the band does not write them again. Made-up rows.
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { bandFacts } from "../../packages/core/src/band";
import { minutes, night, none, ROME } from "../../packages/core/src/band/test-band";
import { putBandVerb } from "../../packages/core/src/band/write";
import { entries } from "../../packages/core/src/db/schema";
import { createTestDb, createTestUser } from "../../packages/core/src/db/test-db";
import { ownerFromVerifiedSession } from "../../packages/core/src/identity/owner";
import { call } from "../../packages/core/src/verbs/door";
import { countBand, takeAway } from "./rows";

it("the band's rows go to the bin, the typed ones and another's stay, none comes back", async () => {
  const { db, close } = await createTestDb();
  const [a, b] = [
    ownerFromVerifiedSession(await createTestUser(db, "a@example.test")),
    ownerFromVerifiedSession(await createTestUser(db, "b@example.test")),
  ];
  const now = new Date("2026-06-13T10:00Z");
  const put = (o) =>
    call(db, o, putBandVerb, {
      now,
      facts: bandFacts(
        {
          ...none,
          minutes: minutes("2026-06-10T22:00Z", "2026-06-12T03:00Z", {
            "2026-06-11T06:10Z": 300,
          }),
          nights: [night("2026-06-10T21:00Z", "2026-06-11T05:00Z")],
        },
        { owner: o.id, clock: ROME },
      ),
    });
  await db
    .insert(entries)
    .values({ userId: a.id, kind: "steps", day: "2026-06-11", status: "done" });
  const typed = () => db.select().from(entries).where(eq(entries.source, "typed"));
  const before = await typed();
  await put(a);
  await put(b);
  const wrote = await countBand(db, a);
  expect(wrote).toMatchObject({ binned: 0, doubles: 0, typed: 1, typedChangedSince: 0 });
  expect(wrote.rows).toBeGreaterThan(1);
  expect(wrote.mostRowsADay).toBeLessThanOrEqual(14);

  await takeAway(db, a);
  expect(await countBand(db, a)).toMatchObject({ rows: 0, binned: wrote.rows, typed: 1 });
  expect((await countBand(db, b)).rows).toBe(wrote.rows);
  expect(await typed()).toEqual(before);
  await put(a);
  expect((await countBand(db, a)).rows).toBe(0);
  await close();
});
