/**
 * `readMuscleDays` (Q-631 (a), TR-50's costanza): the days each main muscle was trained, counted
 * again by hand from the tables, on random sessions of two people — his rows only.
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { FIRST, SPAN, seedTraining } from "../read/seed";
import { seeded } from "../verbs/property";
import { HISTORY_DAYS, readExercises, readMuscleDays } from "./index";

describe("readMuscleDays", () => {
  let db: Db;
  let close: () => Promise<void>;
  const them: Owner[] = [];

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as never as Db;
    close = t.close;
    for (const [i, name] of ["a", "b"].entries()) {
      const who = ownerFromVerifiedSession(
        await createTestUser(t.db, name + "@example.test"),
      );
      await seedTraining(db, who, seeded(631 + i), 90);
      them.push(who);
    }
  }, 300_000);
  afterAll(() => close());

  it("the days of each exercise's main muscle, by any exercise but a cardio, equal to the tables counted by hand", async () => {
    let some = 0;
    const answers: string[] = [];
    for (const who of them) {
      const mine = <T extends { userId: string }>(rows: T[]) =>
        rows.filter((r) => r.userId === who.id);
      const sets = mine(await db.select().from(s.trainingSets));
      const worked = new Set(
        sets.filter((x) => x.done && !x.warmup).map((x) => x.entryId),
      );
      const done = mine(await db.select().from(s.entries)).filter(
        (e) =>
          e.kind === "session_exercise" &&
          e.status === "done" &&
          !e.deletedAt &&
          worked.has(e.id),
      );
      const values = mine(await db.select().from(s.catalogValues));
      const field = (id: string | null, f: string) =>
        values.find((v) => v.itemId === id && v.field === f)?.text ?? null;
      const main = (id: string | null) =>
        field(id, "kind") === "cardio"
          ? null
          : (field(id, "muscleGroups")?.split(",")[0]?.trim() ?? null);
      const catalog = await readExercises(db, who);
      for (let n = 0; n < SPAN; n += 2) {
        const day = addDays(FIRST as IsoDate, n);
        const of = await readMuscleDays(db, who, day, catalog);
        const from = addDays(day, -(HISTORY_DAYS + 28));
        for (const e of catalog) {
          const got = of(e.id);
          const m = main(e.id);
          if (m === null) {
            expect(got).toBeNull();
            continue;
          }
          const want = [
            ...new Set(
              done
                .filter((x) => main(x.itemId) === m && x.day >= from && x.day <= day)
                .map((x) => x.day),
            ),
          ].sort();
          expect([...got!.days].sort()).toEqual(want);
          if (want.length) {
            // the log's first day, a cardio's too: before it nothing is known
            expect(got!.first).toBe(done.map((x) => x.day).sort()[0]);
            some += 1;
          }
        }
        answers.push(JSON.stringify(of(catalog.find((e) => e.name === "Panca")!.id)));
      }
      expect((await readMuscleDays(db, who, FIRST as IsoDate, catalog))(undefined)).toBe(
        null,
      );
    }
    expect(some).toBeGreaterThan(20);
    // two people, two logs
    expect(answers.slice(0, answers.length / 2)).not.toEqual(
      answers.slice(answers.length / 2),
    );
  });

  it("another person's muscles and days never come (DT-30)", async () => {
    const [a, b] = them as [Owner, Owner];
    const last = addDays(FIRST as IsoDate, SPAN);
    const before = await readMuscleDays(db, a, last, await readExercises(db, a));
    await db.delete(s.entries).where(eq(s.entries.userId, b.id));
    const catalog = await readExercises(db, a);
    const after = await readMuscleDays(db, a, last, catalog);
    for (const e of catalog) expect(after(e.id)).toEqual(before(e.id));
    const none = await readMuscleDays(db, b, last, await readExercises(db, b));
    for (const e of await readExercises(db, b))
      expect(none(e.id)?.days ?? []).toEqual([]);
  });
});
