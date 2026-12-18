/**
 * The rows the door recorded rebuild his tables elsewhere (PAT-24, PAT-21; ADR-0070 amended
 * 18 Dec, Q-570 (a); change `2026-12-18-acqua-local`, slice 2): random verbs on one database —
 * a drink, a stima, a food made, picked, edited, archived — each then kept, reverted, or its
 * revert reverted; every list of rows they answered, a revert's own included, applied to a
 * second database: the two hold the same tables after every step.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq, getTableColumns } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { readFoodChoices } from "../food/catalog";
import { ownedBy, ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { logEstimate, logThing } from "../things/log";
import { act } from "./index";
import { ownerTables, seeded, type Seeded } from "./property";
import { keyOf, revert, TABLES, type Change } from "./writer";

type Row = Record<string, unknown>;
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-03T09:00:00Z");
const TODAY = "2026-12-03";

/** A list of rows stored as the sync will (DT-66): each «after» set by its key, a «before» alone removed. */
async function apply(db: Db, owner: Owner, changes: Change[]) {
  for (const c of changes) {
    const table = TABLES.get(c.table)!;
    const cols = getTableColumns(table) as Record<string, PgColumn>;
    const keys = keyOf(table);
    const key = (row: Row) => JSON.stringify(keys.map((k) => row[k]));
    const kept = new Set(c.after.map(key));
    for (const row of c.before)
      if (!kept.has(key(row)))
        await db
          .delete(table)
          .where(and(ownedBy(table, owner), ...keys.map((k) => eq(cols[k]!, row[k]))));
    for (const row of c.after)
      await db
        .insert(table)
        .values(row as never)
        .onConflictDoUpdate({ target: keys.map((k) => cols[k]!), set: row as never });
  }
}

describe("the door's rows rebuild the tables on a second database (PAT-24, PAT-21)", () => {
  let one: Db;
  let two: Db;
  let a: Owner;
  const closes: (() => Promise<void>)[] = [];

  beforeAll(async () => {
    const t1 = await createTestDb();
    const t2 = await createTestDb();
    closes.push(t1.close, t2.close);
    one = t1.db as unknown as Db;
    two = t2.db as unknown as Db;
    a = ownerFromVerifiedSession(await createTestUser(t1.db, "a@example.test"));
    // the same person on the second database: the device holds his rows under his id
    await t2.db.insert(s.user).values({ id: a.id, name: "a", email: "a@example.test" });
  });
  afterAll(async () => {
    for (const c of closes) await c();
  });

  /** One random verb on the first database; the rows it answered, or null when refused. */
  async function step(r: Seeded): Promise<Change[] | null> {
    const choices = await readFoodChoices(one, a, TODAY);
    const ctx = { clock, now, today: TODAY, choices };
    const food = choices.length ? r.pick(choices).foodId : null;
    const day = r.pick([TODAY, "2026-12-01"]);
    const pick = r.int(0, 5);
    if (pick === 0) {
      const l = await logThing(
        one,
        a,
        { key: "kind:water", day, minute: null, amount: r.pick([250, 500]) },
        ctx,
      );
      return l.ok ? l.undo : null;
    }
    if (pick === 1) {
      const l = await logEstimate(one, a, { name: "Pizza", day, minute: null }, ctx);
      return l.ok ? l.undo : null;
    }
    if (pick === 2 || !food) {
      const v = await act(one, a, "create", "food", null, {
        name: "Cibo " + r.int(1, 99_999),
        values: { kcal: r.int(0, 900), protein: 3 },
      } as never);
      return v.ok ? v.undo : null;
    }
    if (pick === 3) {
      const l = await logThing(one, a, { key: "item:" + food, day, minute: null }, ctx);
      return l.ok ? l.undo : null;
    }
    const v =
      pick === 4
        ? await act(one, a, "edit", "food", food, {
            values: { kcal: r.int(0, 900) },
          } as never)
        : await act(one, a, "archive", "food", food, {} as never);
    return v.ok ? v.undo : null;
  }

  it("after every verb, «Annulla» and «Annulla» undone, the two databases hold the same rows", async () => {
    const r = seeded(18_12);
    const same = async (what: string) =>
      expect(await ownerTables(two, a), what).toEqual(await ownerTables(one, a));
    let wrote = 0;
    let reverted = 0;
    for (let i = 0; i < 60; i++) {
      const rows = await step(r);
      if (!rows?.length) continue;
      wrote++;
      await apply(two, a, rows);
      await same(`verb ${i}`);
      const fate = r.next();
      if (fate < 0.25) continue; // kept: the next verbs write over a fuller day
      const done = await ownerTables(one, a);
      const back: Change[] = [];
      expect(await revert(one, a, rows, back)).toEqual({ ok: true });
      expect(back.length, `revert ${i} answers its rows`).toBeGreaterThan(0);
      await apply(two, a, back);
      await same(`revert ${i}`);
      reverted++;
      if (fate < 0.6) continue;
      // its «Annulla» reverted: the verb's rows exactly as it left them (PAT-21)
      const again: Change[] = [];
      expect(await revert(one, a, back, again)).toEqual({ ok: true });
      expect(await ownerTables(one, a)).toEqual(done);
      await apply(two, a, again);
      await same(`revert of revert ${i}`);
    }
    expect(wrote, "verbs that wrote").toBeGreaterThan(30);
    expect(reverted, "reverts").toBeGreaterThan(15);
  }, 120_000);

  it("a revert refused writes nothing and answers no rows (Q-572 (a))", async () => {
    const l = await logThing(
      one,
      a,
      { key: "kind:water", day: TODAY, minute: null, amount: 250 },
      { clock, now, today: TODAY, choices: [] },
    );
    if (!l.ok) throw new Error("water refused");
    const first = await revert(one, a, l.undo);
    expect(first).toEqual({ ok: true });
    const back: Change[] = [];
    // gone already: a second «Annulla» finds the row changed
    expect(await revert(one, a, l.undo, back)).toEqual({ ok: false, refused: "changed" });
    expect(back).toEqual([]);
  });
});
