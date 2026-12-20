/**
 * Slice 5f of change 2026-12-19-read-door (PAT-114, MOD-56, PRD-31; Q-616 (a); floors.md 5): Oggi
 * reads the Piano's input of today once. `writeDayPlanAnd` hands back the input it read, as a read
 * after its writes would answer it: the writes touch only today's entries, and of the input that
 * is `written` (the blocchi on the day, a trashed entry included), so the blocchi it wrote join it,
 * and those another tab wrote first. `planRows` takes it (`planInputWith` reads only the ciclo
 * steps' objects it lacks); a day not today reads its own, as before.
 *
 * The old path is the code itself, line for line: `writeDayPlan` (now `writeDayPlanAnd`'s count)
 * then `planRows` with no input (`readPlanInput` after the writes). On random Piani of two people
 * (blocchi of every when and recurrence, rotations with an archived object, types with and
 * without the defaults to write, blocchi «nel ciclo»; `seedEntries` for the days before; random
 * ciclo steps whose object is a blocco's, his routine held by no blocco, the other person's, or
 * no row; voci of the day trashed or logged by hand before), 60 argument sets — each day met
 * more than once, so a later set finds the day written — give: the handed input equal to the one
 * read after the writes (blocks and history in their order; items and written as sets, looked up
 * only by id), `planRows`' rows equal **unsorted**, the statements exact (the cut: 0, or 1 when a
 * step's object is not in the input), his rows only (counted from the tables). On some sets two
 * tabs write at once: each one's input equal to the read after both. A difference is reported,
 * never tolerated. This copy lives for this step only.
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { loadDays, readClock } from "@lifeos/core/day";
import { addDays, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import { createRecipe } from "@lifeos/core/food/recipes";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import {
  planInputWith,
  readPlanInput,
  setBlockWhat,
  writeDayPlanAnd,
  type CycleStepDue,
  type DayBlocksInput,
} from "@lifeos/core/plans";
import { FIRST, SPAN, seedEntries } from "@lifeos/core/read/seed";
import { act } from "@lifeos/core/verbs";
import { seeded, strayId, type Seeded } from "@lifeos/core/verbs/property";
import { planRows } from "./plan-rows";

type Person = {
  owner: Owner;
  clock: DayClock;
  /** His blocchi «nel ciclo» and his routines (some held by no blocco). */
  inCycle: string[];
  routines: string[];
  heldByBlocks: string[];
};

describe("slice 5f: the Piano's input of today read once, the rows as before (PAT-114, PRD-31)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: Person[] = [];

  beforeAll(async () => {
    const t = await createTestDb({ reads: "plain" });
    db = t.db as never as Db;
    close = t.close;
    const query = t.client.query.bind(t.client);
    t.client.query = ((...args: Parameters<typeof query>) => {
      statements += 1;
      return query(...args);
    }) as typeof t.client.query;
    for (const [email, n] of [
      ["a@example.invalid", 71],
      ["b@example.invalid", 72],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      await db.insert(s.settings).values({ userId: owner.id, timezone: "Europe/Rome" });
      await seedEntries(db, owner, seeded(n), 200);
      people.push(await seedPlan(db, owner, seeded(n + 10)));
    }
  }, 120_000);
  afterAll(() => close());

  it("60 argument sets: the handed input and the rows equal, fewer statements, his rows only", async () => {
    const r = seeded(5);
    const met = {
      wrote: 0,
      none: 0,
      twoTabs: 0,
      clash: 0,
      missingRead: 0,
      stepsHeld: 0,
      noSteps: 0,
      trashed: 0,
      rows: 0,
      writtenGrew: 0,
    };
    for (let set = 0; set < 60; set++) {
      const who = r.pick(people);
      const other = people.find((p) => p !== who)!;
      const day = addDays(FIRST, r.int(20, Math.min(SPAN - 1, 30)));
      // what the day holds before the read: a previsto trashed («Togli»), a voce of his own
      const before = await db
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(
          and(
            eq(s.entries.userId, who.owner.id),
            eq(s.entries.day, day),
            isNotNull(s.entries.blockId),
          ),
        );
      if (before.length > 0 && r.int(0, 2) === 0) {
        await db
          .update(s.entries)
          .set({ deletedAt: new Date() })
          .where(eq(s.entries.id, r.pick(before).id));
        met.trashed++;
      }
      if (r.int(0, 3) === 0)
        await db.insert(s.entries).values({
          userId: who.owner.id,
          kind: "session",
          day,
          status: r.pick(["done", "planned", "skipped"] as const),
          itemId: r.pick(who.routines),
        });
      const cycles: CycleStepDue[] = Array.from({ length: r.int(0, 3) }, (_, i) => ({
        cycleId: `c${set}-${i}`,
        cycle: "Ciclo " + i,
        label: r.word(),
        rest: r.int(0, 5) === 0,
        position: i,
        itemId: r.pick([
          null,
          r.pick(who.routines),
          r.pick(who.heldByBlocks),
          r.pick(other.routines),
          strayId(r),
        ]),
        blockIds: r.int(0, 2) === 0 ? [r.pick(who.inCycle)] : [],
        at: {},
        late: false,
        skipped: r.int(0, 5) === 0,
        next: null,
      }));
      const stepItems = cycles
        .filter((c) => !c.rest && !c.skipped)
        .flatMap((c) => (c.itemId ? [c.itemId] : []));
      if (stepItems.length === 0) met.noSteps++;
      const nowMinute = r.pick([null, r.int(0, 1439)]);
      const writtenBefore = (await readPlanInput(db, who.owner, day, who.clock)).written;

      // the cut's writes: one tab, or two at once
      const tabs = r.int(0, 3) === 0 ? 2 : 1;
      const handed = await Promise.all(
        Array.from({ length: tabs }, () =>
          writeDayPlanAnd(db, who.owner, day, who.clock),
        ),
      );
      const wrote = handed.reduce((n, h) => n + h.wrote, 0);
      if (wrote > 0) met.wrote++;
      else met.none++;
      if (tabs === 2) met.twoTabs++;
      // a tab whose input grew by more than it wrote met the other's row (the unique index)
      if (handed.some((h) => h.input.written.size - writtenBefore.size > h.wrote))
        met.clash++;

      // the old path: what a read after the writes answers
      const read = await readPlanInput(db, who.owner, day, who.clock, stepItems);
      if (read.written.size > writtenBefore.size) met.writtenGrew++;
      const [theDay] = await loadDays(db, who.owner, day, day);
      const items = [...theDay!.timed, ...theDay!.untimed];
      const args = { day, clock: who.clock, entries: items, cycles, nowMinute };
      let n0 = statements;
      const self = await planRows(db, who.owner, args);
      const selfStatements = statements - n0;

      for (const h of handed) {
        const missing = stepItems.some((id) => !h.input.items.has(id));
        if (missing) met.missingRead++;
        else if (stepItems.length > 0) met.stepsHeld++;
        n0 = statements;
        const given = await planInputWith(db, who.owner, h.input, stepItems);
        expect(statements - n0, `set ${set}: the steps' read`).toBe(missing ? 1 : 0);
        expectSameInput(given, read, `set ${set} (${tabs} tab)`);
        n0 = statements;
        const cut = await planRows(db, who.owner, { ...args, input: h.input });
        const cutStatements = statements - n0;
        expect(cut, `set ${set}: the rows`).toEqual(self);
        expect(cutStatements, `set ${set}: statements`).toBe(missing ? 1 : 0);
        expect(selfStatements, `set ${set}: the old path reads`).toBeGreaterThanOrEqual(
          3,
        );
        await expectHisOnly(db, who.owner, h.input, `set ${set}`);
      }
      if (self.length > 0) met.rows++;
    }
    // every case met, more than once
    for (const [k, v] of Object.entries(met)) expect(v, k).toBeGreaterThan(1);
  }, 300_000);

  it("a day not today: planRows reads its own input, as before", async () => {
    const who = people[0]!;
    const day = addDays(FIRST, SPAN + 3);
    const args = { day, clock: who.clock, entries: [], cycles: [], nowMinute: null };
    const n0 = statements;
    const rows = await planRows(db, who.owner, args);
    expect(statements - n0).toBeGreaterThanOrEqual(3);
    const read = await readPlanInput(db, who.owner, day, who.clock);
    expect(await planRows(db, who.owner, { ...args, input: read })).toEqual(rows);
  });
});

/** The handed input against the one read after the writes. */
function expectSameInput(given: DayBlocksInput, read: DayBlocksInput, at: string) {
  expect(given.blocks, at + ": blocks").toEqual(read.blocks);
  expect(given.history, at + ": history").toEqual(read.history);
  // looked up by id only (`.get`, `.has`): equal as sets of entries
  expect(new Map(given.items), at + ": items").toEqual(new Map(read.items));
  expect([...given.items.keys()].sort(), at + ": items' ids").toEqual(
    [...read.items.keys()].sort(),
  );
  expect([...given.written].sort(), at + ": written").toEqual([...read.written].sort());
}

/** Every id the input holds is his, counted from the tables. */
async function expectHisOnly(db: Db, owner: Owner, input: DayBlocksInput, at: string) {
  const mine = new Set(
    (
      await db
        .select({ id: s.catalogItems.id })
        .from(s.catalogItems)
        .where(eq(s.catalogItems.userId, owner.id))
    ).map((x) => x.id),
  );
  const myEntries = new Set(
    (
      await db
        .select({ id: s.entries.id })
        .from(s.entries)
        .where(eq(s.entries.userId, owner.id))
    ).map((x) => x.id),
  );
  for (const b of input.blocks) expect(mine.has(b.id), at + ": a blocco").toBe(true);
  for (const id of input.items.keys()) expect(mine.has(id), at + ": an item").toBe(true);
  for (const v of input.history) expect(myEntries.has(v.id), at + ": a voce").toBe(true);
  for (const id of input.written) expect(mine.has(id), at + ": written").toBe(true);
}

/** A random Piano of one person: blocchi of every kind, when and recurrence. */
async function seedPlan(db: Db, owner: Owner, r: Seeded): Promise<Person> {
  const { clock } = await readClock(db, owner);
  const item = async (catalog: string, name: string) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: owner.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    return row!.id;
  };
  const oats = await item("food", "Avena");
  const recipes: string[] = [];
  for (let i = 0; i < 3; i++)
    recipes.push(
      await createRecipe(db, owner, "Pasto " + i, [
        {
          itemId: oats,
          productId: null,
          name: "Avena",
          quantity: String(r.int(20, 90)),
          unit: "g",
          per100: {},
        },
      ]),
    );
  const routines: string[] = [];
  for (let i = 0; i < 4; i++) routines.push(await item("routine", "Scheda " + i));
  const route = await item("route", "Casa → palestra");
  const recurrences = [
    '{"type":"daily"}',
    '{"type":"daily"}',
    JSON.stringify({ type: "weekdays", days: [r.int(1, 7), r.int(1, 7)] }),
    JSON.stringify({ type: "everyN", n: r.int(2, 4), start: FIRST }),
    JSON.stringify({ type: "timesPerWeek", n: 3 }),
    JSON.stringify({ type: "onDates", dates: [addDays(FIRST, r.int(20, 30))] }),
  ];
  const blocks: string[] = [];
  const inCycle: string[] = [];
  const held = new Set<string>();
  const block = async (what: Parameters<typeof setBlockWhat>[3], cycle = false) => {
    const when = r.pick(["time", "time", "wake", "bed", "after", "before", "none"]);
    const values: Record<string, string | number> = {
      area: "Oggi",
      recurrence: cycle ? '{"type":"inCycle"}' : r.pick(recurrences),
    };
    // no when: PL-12's default time decides
    if (when !== "none") values["when"] = when;
    if (when === "time")
      values["at"] = `${String(r.int(6, 22)).padStart(2, "0")}:${r.pick(["00", "30"])}`;
    if (when === "after" || when === "before") {
      if (blocks.length > 0) values["anchor"] = r.pick(blocks);
      values["offsetMin"] = r.int(5, 60);
    }
    if (when === "wake" || when === "bed") values["offsetMin"] = r.int(0, 90);
    if (r.int(0, 2) === 0) values["durationMin"] = r.int(10, 90);
    const got = await act(db, owner, "create", "block", null, {
      name: "Blocco " + blocks.length,
      values,
    });
    if (!got.ok) throw new Error(got.refused);
    const ok = await setBlockWhat(db, owner, got.id, what);
    if (ok !== "ok") throw new Error("blocco " + ok);
    if ("items" in what) for (const x of what.items) held.add(x.id);
    blocks.push(got.id);
    if (cycle) inCycle.push(got.id);
  };
  // a meal, a routine, a rotation, a route, types with and without what they need written
  await block({ items: [{ id: r.pick(recipes), quantity: r.int(1, 2) }] });
  await block({ items: [{ id: recipes[1]!, quantity: null }] });
  await block({ items: [{ id: routines[0]!, quantity: null }] });
  await block({
    items: [
      { id: routines[1]!, quantity: null },
      { id: routines[2]!, quantity: null },
    ],
  });
  await block({ items: [{ id: route, quantity: null }] });
  await block({ kind: "activity", defaults: { category: "study" } });
  await block({ kind: "activity", defaults: { category: "sport" } });
  await block({ kind: "water", defaults: { ml: "500" } });
  await block({ kind: "water" });
  await block({ kind: "steps" });
  // «nel ciclo»: a routine, a meal, and one anchored to another
  await block({ items: [{ id: routines[0]!, quantity: null }] }, true);
  await block({ items: [{ id: recipes[2]!, quantity: 1 }] }, true);
  await block({ kind: "activity", defaults: { category: "study" } }, true);
  // a rotation's object archived: it leaves the rotation (PL-02)
  await db
    .update(s.catalogItems)
    .set({ archivedAt: new Date() })
    .where(eq(s.catalogItems.id, routines[2]!));
  // a few days before done from his routines and meals: the rotations' turn, the default times
  for (let i = 0; i < 25; i++) {
    const d: IsoDate = addDays(FIRST, r.int(0, SPAN - 1));
    await db.insert(s.entries).values({
      userId: owner.id,
      kind: r.int(0, 1) === 0 ? "session" : "meal",
      day: d,
      status: r.pick(["done", "done", "planned", "skipped"] as const),
      itemId: r.pick([...routines, ...recipes]),
      startAt: new Date(`${d}T${String(r.int(6, 20)).padStart(2, "0")}:00:00Z`),
    });
  }
  return {
    owner,
    clock,
    inCycle,
    routines: [...routines, routines[3]!],
    heldByBlocks: [...held],
  };
}
