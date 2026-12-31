/**
 * W-183 (2): what «Finisci» asks of the database, counted: one write a table, sent as one
 * statement, and the line in the list of changes with it where the Writer may. The line goes on its
 * own after a number added (its foreign key: `verbs/writer.ts` `checked`).
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { setEntryStatus } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { call } from "../verbs/door";
import { revert, type Change } from "../verbs/writer";
import { logActivity } from "./activity";
import { finishSession, reopenSession, saveSet, startSession } from "./index";
import { finishSessionVerb } from "./session";

const DAY = "2026-10-16";
const at = (hm: string) => new Date(`${DAY}T${hm}:00Z`);
const SET = {
  ...{ reps: 8, loadKg: "60", loadEntry: "total" as const },
  ...{ rir: null, durationS: null, warmup: false },
};

const asked: string[] = [];
let t: Awaited<ReturnType<typeof createTestDb>>;
let db: Db;
let a: Owner;
let [bench, row, routine] = ["", "", ""];
let n = 0;
beforeAll(async () => {
  t = await createTestDb({ reads: "plain" });
  const logger = { logQuery: (q: string) => void asked.push(q) };
  db = drizzle(t.client, { schema: s, logger }) as unknown as Db;
});
afterAll(() => t.close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(await createTestUser(t.db, `a${(n += 1)}@example.test`));
  const item = async (catalog: string, name: string) => {
    const [x] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name })
      .returning();
    return x!.id;
  };
  bench = await item("exercise", "Panca");
  row = await item("exercise", "Rematore");
  routine = await item("routine", "Spinta");
});

/** A session at 16:00, these exercises, a set saved on the first `sets` of them. */
async function begun(exerciseIds: string[], sets = 0, routineId: string | null = null) {
  const id = await startSession(db, a, {
    ...{ day: DAY, startAt: at("16:00"), routineId, exerciseIds },
  });
  for (const x of (await partsOf(id)).slice(0, sets))
    await saveSet(db, a, x.id, 0, SET, at("16:20"));
  return id;
}
const partsOf = (id: string) =>
  db.select().from(s.entries).where(eq(s.entries.parentId, id));
const statuses = async (id: string) => {
  const [e] = await db.select().from(s.entries).where(eq(s.entries.id, id));
  const parts = await partsOf(id);
  const status = (item: string) => parts.find((x) => x.itemId === item)?.status;
  return [e!.status, status(bench), status(row)].filter((x) => x !== undefined);
};

/** What a «Finisci» asks: its reads, its writes, the BEGIN and COMMIT of its transactions. */
async function finish(id: string, end = "17:00") {
  const begin = vi.spyOn(t.client, "transaction");
  asked.length = 0;
  const into: Change[] = [];
  const input = { sessionId: id, endAt: at(end) };
  expect(await call(db, a, finishSessionVerb, input, into)).toBe(true);
  const write = asked.filter((q) => /^(with|insert|update|delete)\b/i.test(q.trim()));
  const frame = begin.mock.calls.length * 2;
  begin.mockRestore();
  return { asks: [asked.length - write.length, write.length, frame], into };
}

it("a first «Finisci»: 2 reads, the writes as one and the line, whatever is in the session", async () => {
  const cases: [string, string, string[]][] = [
    ["a set in each", await begun([bench, row], 2), ["done", "done", "done"]],
    ["one untouched", await begun([bench, row], 1), ["done", "done", "skipped"]],
    ["no set", await begun([bench, row]), ["done", "skipped", "skipped"]],
    ["no exercise", await begun([]), ["done"]],
    ["a routine's", await begun([bench, row], 1, routine), ["done", "done", "skipped"]],
  ];
  for (const [name, id, left] of cases) {
    expect([name, (await finish(id)).asks]).toEqual([name, [2, 2, 2]]);
    expect([name, await statuses(id)]).toEqual([name, left]);
  }
});

it("its minutes there already, or no start: the line goes with the writes", async () => {
  const run = async (status: "done" | "planned") => {
    const activity = { minutes: 30, km: 5, rpe: null };
    const what = { exerciseId: bench, label: "Corsa", activity, status };
    return logActivity(db, a, { day: DAY, end: at("16:30"), ...what });
  };
  // a run done, finished again: its end is asked against its sets
  const done = await run("done");
  expect((await finish(done)).asks).toEqual([3, 1, 2]);
  expect(await statuses(done)).toEqual(["done", "done"]);
  const again = await begun([bench], 1);
  await finishSession(db, a, again, at("17:00"));
  expect((await finish(again, "18:00")).asks).toEqual([3, 1, 2]);
  const noStart = await startSession(db, a, {
    ...{ day: DAY, startAt: null, routineId: null, exerciseIds: [bench] },
  });
  expect((await finish(noStart)).asks).toEqual([2, 1, 2]);
});

it("reopened, then finished: the end kept aside goes, the minutes come, in the one statement", async () => {
  const id = await begun([bench], 1);
  await finishSession(db, a, id, at("17:00"));
  await reopenSession(db, a, id);
  const values = () =>
    db
      .select({ field: s.entryValues.field, num: s.entryValues.num })
      .from(s.entryValues)
      .where(eq(s.entryValues.entryId, id));
  const { asks, into } = await finish(id, "18:00");
  expect(asks).toEqual([3, 2, 2]);
  expect(await values()).toEqual([{ field: "durationMin", num: "60.0000" }]);
  expect(await revert(db, a, into)).toEqual({ ok: true });
  expect(await values()).toEqual([{ field: "finishedAt", num: null }]);
  expect(await statuses(id)).toEqual(["planned", "planned"]);
});

it("both there (reopened, ticked done, a set landed late): one goes, the other is set", async () => {
  const id = await begun([bench], 1);
  await finishSession(db, a, id, at("17:00"));
  await reopenSession(db, a, id);
  await db.insert(s.entryValues).values({
    ...{ userId: a.id, entryId: id, field: "durationMin", num: "5" },
  });
  await setEntryStatus(db, a, id, "done");
  // two writes of one table: a statement cannot write it twice, so the line goes with the second
  const { asks, into } = await finish(id, "18:00");
  expect(asks).toEqual([3, 2, 2]);
  const left = await db.select().from(s.entryValues).where(eq(s.entryValues.entryId, id));
  expect(left.map((v) => [v.field, v.num])).toEqual([["durationMin", "60.0000"]]);
  expect(into.map((c) => c.table)).toEqual(["entries", "entry_values", "entry_values"]);
});
