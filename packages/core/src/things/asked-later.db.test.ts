// A thing only the user can measure or say, planned by hand from the add, or by the ring of an old
// type's blocco (W-283, MOD-12, PRD-22): planned it is its hour alone, done it is asked for; never
// the last number said again. As «Ripeti» has it (`plans/repeat-kind.ts`).
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt, type IsoDate } from "../engines/time";
import { createEntry, readEntry, setEntryNum, setEntryStatus } from "../entries";
import type { CheckedEntry } from "../entries/check";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { logThing, type LogAsk } from "./log";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const [YESTERDAY, TODAY, TOMORROW]: IsoDate[] = [
  "2026-12-26",
  "2026-12-27",
  "2026-12-28",
];
const [EIGHT, TEN, NOON] = [480, 600, 720];
const ctx = {
  ...{ clock, today: TODAY!, choices: [] },
  now: instantAt(TODAY!, TEN, clock),
};

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
beforeAll(async () => {
  const t = await createTestDb({ reads: "plain" });
  [db, close] = [t.db as unknown as Db, t.close];
});
afterAll(() => close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `asked${(n += 1)}@example.test`),
  );
});

const LAST: Record<string, CheckedEntry["values"]> = {
  weigh_in: [
    { field: "weightKg", num: "83.4" },
    { field: "waistCm", num: "91" },
  ],
  measurements: [{ field: "waistCm", num: "91" }],
  checkin: [
    { field: "mood", num: "4" },
    { field: "moment", text: "morning" },
  ],
  journal: [],
};
const KINDS = Object.keys(LAST);
const said = (kind: string, day: IsoDate, status: "done" | "planned") =>
  createEntry(
    db,
    a,
    {
      ...{ kind, day, status, values: LAST[kind]!, note: "come ieri", endAt: null },
      startAt: instantAt(day, EIGHT, clock),
    },
    ctx.now,
  );
const tap = async (kind: string, over: Partial<LogAsk>) => {
  const r = await logThing(
    db,
    a,
    { key: "kind:" + kind, day: TODAY!, minute: null, ...over },
    ctx,
  );
  if (!r.ok) throw new Error(r.refused);
  const e = (await readEntry(db, a, r.id))!;
  return { ...r, status: e.status, note: e.note, values: e.values, startAt: e.start };
};
/** Its state, and what it holds (the hour a tick moved it from is no value). */
const what = (e: { status: string; note: string; values: object }) => {
  const { plannedStart: _, ...values } = e.values as Record<string, unknown>;
  return [e.status, e.note, values];
};
const empty = (status: string) => [status, "", {}];

describe.each(KINDS)("%s", (kind) => {
  it.each([
    ["at an hour of a coming day", { day: TOMORROW!, minute: EIGHT }],
    ["on a coming day, no hour", { day: TOMORROW!, minute: null }],
    ["later today", { minute: NOON }],
  ])("planned by hand %s: its hour, no number of the last one", async (_, spot) => {
    await said(kind, YESTERDAY!, "done");
    const before = await ownerTables(db, a);
    const r = await tap(kind, spot);
    expect(what(r)).toEqual(empty("planned"));
    expect(r.startAt).toEqual(
      spot.minute === null
        ? null
        : instantAt("day" in spot ? spot.day : TODAY!, spot.minute, clock),
    );
    expect(await undo(db, a, r.undo)).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("ticked, it is done with nothing said", async () => {
    await said(kind, YESTERDAY!, "done");
    const { id } = await tap(kind, { minute: NOON });
    await setEntryStatus(db, a, id, "done", { at: ctx.now, today: TODAY! });
    expect(what((await readEntry(db, a, id))!)).toEqual(empty("done"));
  });

  it("the ring of its type's blocco: done now, and asked for", async () => {
    await said(kind, YESTERDAY!, "done");
    expect(what(await tap(kind, { minute: EIGHT, ring: true }))).toEqual(empty("done"));
  });
});

it("a first peso, never one before, is planned too: nothing has to be typed for its hour", async () => {
  const r = await tap("weigh_in", { day: TOMORROW!, minute: EIGHT });
  expect(what(r)).toEqual(empty("planned"));
});

it("what was typed with it, or is the blocco's own, stays", async () => {
  await said("weigh_in", YESTERDAY!, "done");
  const spot = { day: TOMORROW!, minute: EIGHT };
  expect((await tap("weigh_in", { ...spot, amount: 82 })).values).toEqual({
    weightKg: "82.0000",
  });
  const own = { ...spot, given: { fasted: "true" } };
  expect((await tap("weigh_in", own)).values).toEqual({ fasted: true });
});

it("an amount taken is no measure: a planned acqua keeps its ml", async () => {
  await tap("water", { amount: 330 });
  const r = await tap("water", { day: TOMORROW!, minute: EIGHT });
  expect(r).toMatchObject({ status: "planned", values: { ml: "330.0000" } });
});

it("a peso logged now, or inside the slack, is as before: the last kg, its box open on it", async () => {
  await said("weigh_in", YESTERDAY!, "done");
  for (const minute of [null, TEN + 20])
    expect(await tap("weigh_in", { minute })).toMatchObject({
      status: "done",
      values: { weightKg: "83.4000" },
    });
});

it("one planned before with a number holds it, ticked or not: nobody knows who put it there", async () => {
  const id = await said("weigh_in", TOMORROW!, "planned");
  const held = (await readEntry(db, a, id))!.values;
  const at = instantAt(TOMORROW!, NOON, clock);
  await setEntryStatus(db, a, id, "done", { at, today: TOMORROW! });
  expect(await readEntry(db, a, id)).toMatchObject({ status: "done", values: held });
  await setEntryNum(db, a, id, "weightKg", 82.9);
  expect((await readEntry(db, a, id))!.values["weightKg"]).toBe("82.9000");
});
