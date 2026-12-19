/**
 * Slice 3d of change 2026-12-19-read-door (PAT-114, MOD-56, DT-10, DT-30; floors.md 5):
 * `readDays` takes the door's rows whole (`read/rows.ts` `columns: ["whole"]`, `read/whole.ts`):
 * its entries, values, lines, sets, links and money, and the lines' values, in one statement. Its
 * old body is pasted whole below as it was before the slice (`oldReadDays`, with `splitDay`); on
 * random voci of two people, 60 random argument sets (1, 7, 14 days and others; the clock known
 * or read) give equal `DayRows`, key by key — `Date`s and number texts included — never more
 * statements than the old, never another person's row. The old SQL had no `ORDER BY`: the row
 * lists are compared sorted by their JSON text; their one caller, `composeDay`, is compared
 * unsorted (the day it draws). A difference is reported, never tolerated. These copies live for
 * this step only (the change's step 5).
 */
import { and, getTableColumns, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryLinks,
  entryValues,
  moneyMovements,
  trainingSets,
} from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import {
  composeDay,
  DRAWING_FIELDS,
  readClock,
  readDays,
  readUserKinds,
  type ClockRead,
  type DayRows,
} from "../day";
import { addDays, logicalDay, type IsoDate } from "../engines/time";
import { pastState } from "../entries/timing";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { seeded } from "../verbs/property";
import { FIRST, SPAN, seedEntries, seedTraining, seedWhole } from "./seed";

// ── the old body, whole, as before slice 3d ─────────────────────────────────────────────────
/** A table's columns without its owner's, for a select (every v2 table has `userId`). */
function ownerless<T extends PgTable>(table: T) {
  const { userId: _owner, ...rest } = getTableColumns(table) as Record<string, unknown>;
  return rest as Omit<T["_"]["columns"], "userId">;
}

async function oldReadDays(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  known?: ClockRead,
): Promise<DayRows[]> {
  const [{ clock, roleBounds, timing }, stored, userKinds] = await Promise.all([
    known ?? readClock(db, owner),
    db
      .select(ownerless(entries))
      .from(entries)
      .where(
        and(
          ownedBy(entries, owner),
          gte(entries.day, from),
          lte(entries.day, to),
          isNull(entries.deletedAt),
          // A child whose parent is in the trash left with it (a session's exercises).
          sql`not exists (select 1 from entries p where p.id = ${entries.parentId} and p.deleted_at is not null)`,
        ),
      ),
    readUserKinds(db, owner),
  ]);
  // A planned whose day is over and was never done shows as his setting says (skipped by
  // default · da confermare · confermato): derived here, never stored (reframe §11, §14).
  const today = logicalDay(new Date(), clock);
  const policy = timing.pastPlanned;
  const dayEntries = stored.map((e) => ({
    ...e,
    status: pastState(e.status, e.day, today, policy),
  }));
  const ids = dayEntries.map((e) => e.id);
  const days: IsoDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const empty: DayRows = {
    day: from,
    clock,
    roleBounds,
    entries: [],
    values: [],
    lines: [],
    lineValues: [],
    sets: [],
    links: [],
    money: [],
    items: [],
    itemValues: [],
    userKinds,
  };
  if (ids.length === 0) return days.map((day) => ({ ...empty, day }));

  const [values, lines, sets, links, money] = await Promise.all([
    db
      .select(ownerless(entryValues))
      .from(entryValues)
      .where(and(ownedBy(entryValues, owner), inArray(entryValues.entryId, ids))),
    db
      .select(ownerless(entryLines))
      .from(entryLines)
      .where(and(ownedBy(entryLines, owner), inArray(entryLines.entryId, ids))),
    db
      .select(ownerless(trainingSets))
      .from(trainingSets)
      .where(and(ownedBy(trainingSets, owner), inArray(trainingSets.entryId, ids))),
    db
      .select(ownerless(entryLinks))
      .from(entryLinks)
      .where(and(ownedBy(entryLinks, owner), inArray(entryLinks.fromId, ids))),
    db
      .select(ownerless(moneyMovements))
      .from(moneyMovements)
      .where(and(ownedBy(moneyMovements, owner), inArray(moneyMovements.entryId, ids))),
  ]);

  const lineIds = lines.map((l) => l.id);
  const itemIds = [
    ...new Set(
      [
        ...dayEntries.map((e) => e.itemId),
        ...values.map((v) => v.refItemId),
        ...lines.map((l) => l.itemId),
        ...money.map((m) => m.categoryId),
      ].filter((x): x is string => x !== null),
    ),
  ];
  const [lineValues, items, itemValues] = await Promise.all([
    lineIds.length === 0
      ? Promise.resolve([])
      : db
          .select(ownerless(entryLineValues))
          .from(entryLineValues)
          .where(
            and(
              ownedBy(entryLineValues, owner),
              inArray(entryLineValues.lineId, lineIds),
            ),
          ),
    itemIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            id: catalogItems.id,
            catalog: catalogItems.catalog,
            name: catalogItems.name,
          })
          .from(catalogItems)
          .where(and(ownedBy(catalogItems, owner), inArray(catalogItems.id, itemIds))),
    itemIds.length === 0
      ? Promise.resolve([])
      : db
          .select({
            itemId: catalogValues.itemId,
            field: catalogValues.field,
            text: catalogValues.text,
          })
          .from(catalogValues)
          .where(
            and(
              ownedBy(catalogValues, owner),
              inArray(catalogValues.itemId, itemIds),
              inArray(catalogValues.field, [...DRAWING_FIELDS]),
            ),
          ),
  ]);

  const all = {
    ...empty,
    entries: dayEntries,
    values,
    lines,
    lineValues,
    sets,
    links,
    money,
    items,
    itemValues,
  };
  return days.length === 1
    ? [{ ...all, day: from }]
    : days.map((day) => oldSplitDay(all, day));
}

/** One day's rows out of a range's: its entries and what hangs from them. */
function oldSplitDay(all: DayRows, day: IsoDate): DayRows {
  const es = all.entries.filter((e) => e.day === day);
  const ids = new Set(es.map((e) => e.id));
  const lines = all.lines.filter((l) => ids.has(l.entryId));
  const lineIds = new Set(lines.map((l) => l.id));
  return {
    ...all,
    day,
    entries: es,
    values: all.values.filter((v) => ids.has(v.entryId)),
    lines,
    lineValues: all.lineValues.filter((v) => lineIds.has(v.lineId)),
    sets: all.sets.filter((x) => ids.has(x.entryId)),
    links: all.links.filter((x) => ids.has(x.fromId)),
    money: all.money.filter((x) => ids.has(x.entryId)),
  };
}

// ── the proof ───────────────────────────────────────────────────────────────────────────────

/** Sorted by their JSON text: the old SQL gave its rows in the heap's order. */
const sorted = (x: DayRows) => {
  const by = <T>(xs: T[]) =>
    [...xs].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return {
    ...x,
    entries: by(x.entries),
    values: by(x.values),
    lines: by(x.lines),
    lineValues: by(x.lineValues),
    sets: by(x.sets),
    links: by(x.links),
    money: by(x.money),
    items: by(x.items),
    itemValues: by(x.itemValues),
  };
};

describe("slice 3d: readDays through the door answers as before (PAT-114, DT-30)", () => {
  let db: Db;
  let statements = 0;
  let close: () => Promise<void>;
  const people: { owner: Owner; ids: Set<string> }[] = [];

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
      ["a@example.invalid", 53],
      ["b@example.invalid", 9],
    ] as const) {
      const owner = ownerFromVerifiedSession(await createTestUser(db as never, email));
      const ids = await seedEntries(db, owner, seeded(n), 120);
      for (const id of (await seedTraining(db, owner, seeded(n + 1), 160)).ids)
        ids.add(id);
      for (const id of await seedWhole(db, owner, seeded(n + 2))) ids.add(id);
      people.push({ owner, ids });
    }
  }, 300_000);
  afterAll(() => close());

  /** Most argument sets answer something: an empty answer proves nothing. */
  let answered = 0;
  beforeEach(() => (answered = 0));
  afterEach(() => expect(answered).toBeGreaterThan(60));

  it("readDays: 60 argument sets × two people, equal DayRows and the same days drawn", async () => {
    const r = seeded(31);
    const seen = { links: 0, money: 0, sets: 0, lineValues: 0, twoFulfils: 0 };
    for (let i = 0; i < 60; i++) {
      const from = addDays(FIRST, r.int(-3, SPAN));
      const to = addDays(from, r.pick([0, 0, 6, 6, 13, 13, r.int(0, 30)]));
      const knows = r.next() < 0.6;
      for (const [k, { owner, ids: mine }] of people.entries()) {
        const known: ClockRead | undefined = knows
          ? await readClock(db, owner)
          : undefined;
        statements = 0;
        const now = await readDays(db, owner, from, to, known);
        const nowCount = statements;
        statements = 0;
        const was = await oldReadDays(db, owner, from, to, known);
        expect(nowCount, "statements never up").toBeLessThanOrEqual(statements);
        expect(now.map(sorted)).toEqual(was.map(sorted));
        // the one caller that draws them, unsorted: the day as he sees it. Its one order read is
        // the links': a done fulfilling two planned folds the last one met (`fulfils.set`); the
        // old gave the heap's order, the door gives its own (Q-608 (a)) — on those days alone
        // the links are put in one order on both sides, and the day counted (Q-611).
        const registry = kindRegistry(was[0]!.userKinds);
        for (const [j, d] of now.entries()) {
          const old = was[j]!;
          const from = d.links
            .filter((l) => l.relation === "fulfils")
            .map((l) => l.fromId);
          const two = from.length > new Set(from).size;
          const links = (x: DayRows) => (two ? { ...x, links: sorted(x).links } : x);
          expect(composeDay(links(d), registry)).toEqual(
            composeDay(links(old), registry),
          );
          if (two) seen.twoFulfils += 1;
        }
        const other = people[1 - k]!.ids;
        for (const d of now) {
          expect(d.entries.every((e) => mine.has(e.id) && !other.has(e.id))).toBe(true);
          expect(d.lines.every((l) => mine.has(l.id) && !other.has(l.id))).toBe(true);
          seen.links += d.links.length;
          seen.money += d.money.length;
          seen.sets += d.sets.length;
          seen.lineValues += d.lineValues.length;
          if (d.entries.length > 0) answered += 1;
        }
      }
    }
    // every kind of row the old body read was met, a done fulfilling two planned too
    for (const [key, n] of Object.entries(seen)) expect(n, key).toBeGreaterThan(0);
  }, 120_000);
});
