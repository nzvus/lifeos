// W-286, ADR-0068: a targets row keeps «Valore per euro»'s reference for each of its days, given it
// once; no path that writes the row loses it, and what does not know the key reads the row as before.
import { and, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { V2_FORMAT, V2_VERSION, type V2File } from "../account/export-file";
import { replaceFile } from "../account/load-file";
import { setClosure } from "../day/closure";
import { readRangeDecisions, targetsOn, type TargetDecision } from "../day/targets";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { addDays, type IsoDate } from "../engines/time";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { storeBatch } from "../sync/batch";
import { ownerRows } from "../sync/load";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert, revive, type Change } from "../verbs/writer";
import { weekCostsReader } from "./costs";
import {
  ensureWeekTargets,
  fillValueRefs,
  fillValueRefsVerb,
  recomputeWeekTargetsVerb,
} from "./ensure";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const TODAY = "2026-12-24";
const MONDAY = "2026-12-21";
const AUTO = { source: "auto", expenditureKcal: 2600, trendKg: 76, bmr: 1700 };
const CHECK_IN = {
  ...{ kcal: "2400", protein: "150", carbs: "300", fat: "70", fibre: "34" },
  shifts: [{ day: "2026-12-16", shiftKcal: 200 }],
};

let db: Db;
let client: Awaited<ReturnType<typeof createTestDb>>["client"];
let close: () => Promise<void>;
let a: Owner;
let b: Owner;

const rowsOf = (o: Owner) =>
  db
    .select({
      kind: s.decisions.kind,
      day: s.decisions.day,
      payload: s.decisions.payload,
    })
    .from(s.decisions)
    .where(ownedBy(s.decisions, o))
    .orderBy(s.decisions.day, s.decisions.kind) as unknown as Promise<TargetDecision[]>;
const refsOf = async (o: Owner, day: IsoDate) =>
  (await rowsOf(o)).find((r) => r.day === day && r.kind === "week_targets")?.payload[
    "valueRef"
  ];
const lines = (o: Owner) => db.select().from(s.changes).where(ownedBy(s.changes, o));
const read = (o: Owner, from: IsoDate, to: IsoDate) =>
  readRangeDecisions(db, o, from, to, undefined, weekCostsReader(db, o, TODAY));
/** What a page does: the rows it read that lack a reference, given one by `n`. */
const fill = async (o: Owner, n: number, from = MONDAY, to: IsoDate = TODAY) =>
  fillValueRefs(
    db,
    o,
    (await read(o, from, to)).lacking,
    (t) => n + (t.fibre ?? 0) / 100,
    TODAY,
  );
/** The statements `act` sends, a transaction's own among them. */
async function statements(act: () => Promise<unknown>) {
  const seen = [vi.spyOn(client, "query"), vi.spyOn(client, "transaction")];
  await act();
  const n = seen.reduce((sum, x) => sum + x.mock.calls.length, 0);
  for (const x of seen) x.mockRestore();
  return n;
}

// a database a test: each read checks again every answer given before (`db/conditional.ts`)
afterEach(() => close());
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  ({ client, close } = t);
  const user = async (name: string) =>
    ownerFromVerifiedSession(await createTestUser(t.db, `${name}@example.test`));
  [a, b] = [await user("a"), await user("b")];
  for (const { id: userId } of [a, b])
    await db.insert(s.decisions).values([
      { userId, kind: "week_targets", day: "2026-12-14", payload: CHECK_IN },
      { userId, kind: "week_targets", day: MONDAY, payload: AUTO },
      { userId, kind: "day_targets", day: "2026-12-22", payload: { kcal: "2000" } },
      // an old «Cambia la giornata»: no numbers, so no targets of its own
      { userId, kind: "day_targets", day: "2026-12-23", payload: { note: "x" } },
      { userId, kind: "day_closed", day: MONDAY, payload: { state: "complete" } },
    ]);
});

describe("a day's «valore» reference, kept by the row its targets come from", () => {
  it("each day reads its own number of its row; what else the row says is the same", async () => {
    const before = await rowsOf(a);
    await fill(a, 1, "2026-12-14");
    const after = await rowsOf(a);
    for (const [i, r] of after.entries()) {
      const { valueRef, ...rest } = r.payload;
      expect(rest).toEqual(before[i]!.payload);
      const span = { "2026-12-14": 7, [MONDAY]: 7, "2026-12-22": 1 }[r.day];
      if (String(r.kind) === "day_closed" || !span) expect(valueRef).toBeUndefined();
      else expect(valueRef).toHaveLength(span);
    }
    for (let d: IsoDate = "2026-12-14"; d <= "2026-12-27"; d = addDays(d, 1)) {
      const { valueRef, ...now } = targetsOn(after, d)!;
      // what a build from before this reads: the named keys, nothing else
      expect(now).toEqual(targetsOn(before, d));
      expect(valueRef).toBe(1 + (now.fibre ?? 0) / 100);
    }
    expect((await read(a, "2026-12-14", TODAY)).lacking).toEqual([]);
  });

  it("a page that read one week gives every row of the past its number, each by its own days", async () => {
    const before = await rowsOf(a);
    const others = await ownerTables(db, b);
    await db.insert(s.decisions).values([
      {
        userId: a.id,
        kind: "day_targets",
        day: "2026-09-29",
        payload: { kcal: "1500", fibre: "21" },
      },
      {
        userId: a.id,
        kind: "week_targets",
        day: "2026-10-05",
        payload: { ...AUTO, expenditureKcal: 3000 },
      },
    ]);
    const said = (await lines(a)).length;
    await fill(a, 1);
    const after = await rowsOf(a);
    const has = after.filter((r) => r.payload["valueRef"]).map((r) => r.day);
    expect(has).toEqual(["2026-09-29", "2026-10-05", "2026-12-14", MONDAY, "2026-12-22"]);
    for (const d of ["2026-09-29", "2026-10-05", "2026-10-11", "2026-12-16", MONDAY]) {
      const t = targetsOn(after, d)!;
      expect(t.valueRef, d).toBe(1 + t.fibre! / 100);
    }
    // one write, one line; the check-in's own numbers and the other person as they were
    expect(await lines(a)).toHaveLength(said + 1);
    const { valueRef: _ref, ...week } = after.find(
      (r) => r.day === "2026-12-14",
    )!.payload;
    expect(week).toEqual(before.find((r) => r.day === "2026-12-14")!.payload);
    expect(await ownerTables(db, b)).toEqual(others);
  });

  it("a number stored is never replaced, nor another key, row or person", async () => {
    const others = await ownerTables(db, b);
    // two servers that read the same lack
    const { lacking } = await read(a, MONDAY, TODAY);
    await fillValueRefs(db, a, lacking, () => 2, TODAY);
    const first = await rowsOf(a);
    const said = (await lines(a)).length;
    await fillValueRefs(db, a, lacking, () => 3, TODAY);
    expect(await rowsOf(a)).toEqual(first);
    expect(await lines(a)).toHaveLength(said);
    expect(await refsOf(a, MONDAY)).toEqual(Array(7).fill(2));
    expect(await ownerTables(db, b)).toEqual(others);
  });

  it("nothing lacking, or nothing known yet: no statement", async () => {
    const { lacking } = await read(a, MONDAY, TODAY);
    expect(
      await statements(() => fillValueRefs(db, a, lacking, () => undefined, TODAY)),
    ).toBe(0);
    await fillValueRefs(db, a, lacking, () => 2, TODAY);
    const full = (await read(a, MONDAY, TODAY)).lacking;
    expect(await statements(() => fillValueRefs(db, a, full, () => 3, TODAY))).toBe(0);
  });

  it("a fill that fails breaks no page, leaves nothing and logs no value", async () => {
    const { lacking } = await read(a, MONDAY, TODAY);
    const before = await ownerTables(db, a);
    await db.execute(sql`create function no() returns trigger language plpgsql as
      $$ begin raise exception 'down'; end $$`);
    await db.execute(sql`create trigger no before update on decisions
      for each row execute function no()`);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await fillValueRefs(db, a, lacking, () => 2, TODAY);
    expect(log.mock.calls).toEqual([["[valueRef] not stored:", "P0001"]]);
    log.mockRestore();
    expect(await ownerTables(db, a)).toEqual(before);
  });
});

describe("every path that writes a targets row keeps it", () => {
  it("the week made again: «Ricalcola», another page's making", async () => {
    await fill(a, 1);
    const kept = await refsOf(a, MONDAY);
    const week = { ...AUTO, expenditureKcal: 2900 };
    const ran = await run(db, a, recomputeWeekTargetsVerb, { monday: MONDAY, week });
    expect(ran.ok && ran.value).toEqual({ ...week, valueRef: kept });
    expect(await refsOf(a, MONDAY)).toEqual(kept);
    await ensureWeekTargets(db, a, TODAY, clock);
    expect(await refsOf(a, MONDAY)).toEqual(kept);
    // a week with none is made with none, and is given one after
    const other = await run(db, b, recomputeWeekTargetsVerb, { monday: MONDAY, week });
    expect(other.ok && other.value).toEqual(week);
  });

  it("«Annulla»: a week made again before it had one is not put back over it", async () => {
    const week = { ...AUTO, expenditureKcal: 2900 };
    const made = await run(db, a, recomputeWeekTargetsVerb, { monday: MONDAY, week });
    await fill(a, 1);
    const kept = await refsOf(a, MONDAY);
    const refused = await revert(db, a, made.ok ? made.changes : []);
    expect(refused).toEqual({ ok: false, refused: "changed" });
    expect(await refsOf(a, MONDAY)).toEqual(kept);
    // another decision's undo does not touch it
    await setClosure(db, a, TODAY, "complete");
    const [last] = (await lines(a)).sort((x, y) => y.seq - x.seq);
    expect(await revert(db, a, (last!.rows as Change[]).map(revive))).toEqual({
      ok: true,
    });
    expect(await refsOf(a, MONDAY)).toEqual(kept);
  });

  it("a device's batch of another decision leaves it", async () => {
    const [week] = await db
      .select()
      .from(s.decisions)
      .where(and(ownedBy(s.decisions, a), eq(s.decisions.day, "2026-12-14")));
    await fill(a, 1, "2026-12-14");
    const kept = await refsOf(a, "2026-12-14");
    const day = {
      ...week!,
      kind: "day_closed",
      day: TODAY,
      payload: { state: "partial" },
    };
    const got = await storeBatch(db, a, {
      device: "phone",
      changes: [
        {
          changeId: crypto.randomUUID(),
          rows: [{ table: "decisions", before: [], after: [day] }],
        },
      ],
    });
    expect(got).toMatchObject({ ok: true, stored: 1 });
    expect(await refsOf(a, "2026-12-14")).toEqual(kept);
  });

  it("a file loaded: with the numbers it keeps them; an old one is given that day's", async () => {
    const file = (tables: unknown) =>
      ({
        ...{ format: V2_FORMAT, version: V2_VERSION, exportedAt: "", account: null },
        ...{ tables, report: {} },
      }) as unknown as V2File;
    const old = file(await ownerRows(db, a));
    await fill(a, 1, "2026-12-14");
    const kept = await rowsOf(a);
    const now = file(await ownerRows(db, a));
    await replaceFile(db as never, now, a.id);
    expect(await rowsOf(a)).toEqual(kept);
    await replaceFile(db as never, old, a.id);
    expect(await refsOf(a, MONDAY)).toBeUndefined();
    await fill(a, 5, "2026-12-14");
    expect(((await refsOf(a, MONDAY)) as number[])[0]).toBeGreaterThan(5);
  });
});

it("the verb takes numbers over nothing alone", async () => {
  for (const refs of [[], [0], [-1], Array(8).fill(1)]) {
    const rows = [{ kind: "week_targets", day: MONDAY, refs }];
    expect(await run(db, a, fillValueRefsVerb, { rows })).toMatchObject({ ok: false });
  }
});
