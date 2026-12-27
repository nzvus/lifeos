/** A session ends no earlier than a set that lands after its «Finisci» (W-279 (3), TR-07). */
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEntry } from "../entries";
import { ownerFromVerifiedSession } from "../identity/owner";
import { addSet, finishSession, reopenSession, startSession } from "./index";
const at = (hm: string) => new Date(`2026-10-16T${hm}:00Z`);
const SET = {
  reps: 8,
  loadKg: "60",
  rir: null,
  durationS: null,
  warmup: false,
  loadEntry: "total" as const,
};
it.each([true, false])(
  "a set done before «Finisci», landed after it: the session does not end before it (reopened: %s)",
  async (again) => {
    const t = await createTestDb();
    const db = t.db as unknown as Db;
    const a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [x] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "exercise", name: "Panca" })
      .returning();
    const id = await startSession(db, a, {
      day: "2026-10-16",
      startAt: at("16:00"),
      routineId: null,
      exerciseIds: [x!.id],
    });
    const ex = (await readEntry(db, a, id))!.children[0]!.id;
    await addSet(db, a, crypto.randomUUID(), ex, 0, SET, at("17:00"));
    if (again) {
      await finishSession(db, a, id, at("17:10"));
      await reopenSession(db, a, id);
    }
    await finishSession(db, a, id, at("20:00"));
    await addSet(db, a, crypto.randomUUID(), ex, 1, SET, at("19:50"));
    const [e] = await db.select().from(s.entries).where(eq(s.entries.id, id));
    const ends = again ? "19:50" : "20:00";
    const min = (await readEntry(db, a, id))!.values["durationMin"];
    await t.close();
    // after «Riprendi» the late set's own end; else the hour of «Finisci», which is later
    expect([e!.endAt, Number(min)]).toEqual([at(ends), again ? 230 : 240]);
  },
);
