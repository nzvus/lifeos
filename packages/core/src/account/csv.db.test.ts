import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readEnergyRows } from "../energy/read";
import { readKindTable, readKindThings } from "./csv";

const whole = (kind: string) => ({ kind, from: null, to: null, thing: null });

describe("one kind's entries as a table", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [w, m] = (await db
      .insert(s.entries)
      .values([
        {
          userId: a.id,
          kind: "weigh_in",
          day: "2026-10-23",
          status: "done",
          startAt: new Date("2026-10-23T06:20:00Z"),
        },
        { userId: a.id, kind: "meal", day: "2026-10-23", status: "done", note: "cena" },
      ])
      .returning({ id: s.entries.id })) as [{ id: string }, { id: string }];
    await db.insert(s.entryValues).values([
      { userId: a.id, entryId: w.id, field: "weightKg", num: "75.6" },
      { userId: a.id, entryId: w.id, field: "fasted", bool: true },
      { userId: a.id, entryId: m.id, field: "servings", num: "2" },
      { userId: a.id, entryId: m.id, field: "role", text: "dinner" },
    ]);
    const [l] = (await db
      .insert(s.entryLines)
      .values({
        userId: a.id,
        entryId: m.id,
        position: 0,
        name: "Avena",
        quantity: "50",
        unit: "g",
      })
      .returning({ id: s.entryLines.id })) as [{ id: string }];
    await db.insert(s.entryLineValues).values([
      { userId: a.id, lineId: l.id, field: "kcal", num: "372" },
      { userId: a.id, lineId: l.id, field: "protein", num: "13.5" },
    ]);
  });
  afterAll(() => close());

  it("a plain kind: a row per entry, its fields as columns, local times", async () => {
    const t = await readKindTable(db, a, whole("weigh_in"), "Europe/Rome");
    expect(t.header).toEqual([
      "giorno",
      "inizio",
      "fine",
      "stato",
      "fasted",
      "weightKg",
      "nota",
    ]);
    expect(t.rows).toEqual([["2026-10-23", "08:20", "", "done", "sì", "75.6", ""]]);
  });

  it("a meal: a row per food, nutrients in the amount eaten", async () => {
    const t = await readKindTable(db, a, whole("meal"), "Europe/Rome");
    expect(t.rows[0]!.slice(4, 10)).toEqual([
      "dinner",
      "Avena",
      "100",
      "g",
      "372",
      "13.5",
    ]);
  });

  it("a range, one food, one saved pasto, one percorso: theirs alone, and never another's (W-160)", async () => {
    const t = await createTestDb();
    const its = t.db as unknown as Db;
    const [d, e] = [
      ownerFromVerifiedSession(await createTestUser(t.db, "d@example.test")),
      ownerFromVerifiedSession(await createTestUser(t.db, "e@example.test")),
    ];
    const item = async (catalog: string, name: string) =>
      (
        await its
          .insert(s.catalogItems)
          .values({ userId: d.id, catalog, name })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
    const oats = await item("food", "Avena");
    const milk = await item("food", "Latte");
    const porridge = await item("recipe", "Porridge");
    const route = await item("route", "Casa-lavoro");
    await item("food", "Mai mangiato");
    const put = async (v: Omit<typeof s.entries.$inferInsert, "userId" | "status">) =>
      (
        await its
          .insert(s.entries)
          .values({ userId: d.id, status: "done", ...v })
          .returning({ id: s.entries.id })
      )[0]!.id;
    for (const [day, itemId, foods] of [
      ["2026-12-01", porridge, ["Avena", "Latte"]],
      ["2026-12-02", null, ["Latte"]],
      ["2026-12-03", null, ["Avena", "Latte"]],
    ] as const) {
      const entryId = await put({ kind: "meal", day, itemId });
      await its.insert(s.entryLines).values(
        foods.map((name, position) => ({
          ...{ userId: d.id, entryId, position, name, quantity: "50", unit: "g" },
          itemId: name === "Avena" ? oats : milk,
        })),
      );
    }
    const trip = await put({ kind: "trip", day: "2026-12-02" });
    await its
      .insert(s.entryValues)
      .values({ userId: d.id, entryId: trip, field: "route", refItemId: route });
    const ate = async (who: Owner, ask: Partial<Parameters<typeof readKindTable>[2]>) => {
      const { header, rows } = await readKindTable(
        its,
        who,
        { ...whole("meal"), ...ask },
        "Europe/Rome",
      );
      return rows.map((r) => r[0]!.slice(-2) + " " + r[header.indexOf("cibo")]);
    };
    expect(await ate(d, { from: "2026-12-02" })).toEqual([
      "02 Latte",
      "03 Avena",
      "03 Latte",
    ]);
    expect(await ate(d, { from: "2026-12-02", to: "2026-12-02" })).toEqual(["02 Latte"]);
    expect(await ate(d, { to: "2026-11-30" })).toEqual([]);
    expect(await ate(d, { thing: oats })).toEqual(["01 Avena", "03 Avena"]);
    expect(await ate(d, { thing: porridge })).toEqual(["01 Avena", "01 Latte"]);
    const trips = { ...whole("trip"), thing: route };
    const mine = await readKindTable(its, d, trips, "Europe/Rome");
    expect([mine.thing, mine.rows.map((r) => r[mine.header.indexOf("route")])]).toEqual([
      "Casa-lavoro",
      ["Casa-lavoro"],
    ]);
    const names = async (who: Owner, kind: string) =>
      (await readKindThings(its, who, kind)).map((x) => x.name);
    expect(await names(d, "meal")).toEqual(["Avena", "Latte", "Porridge"]);
    expect(await names(d, "trip")).toEqual(["Casa-lavoro"]);
    // another person, with the ids in hand
    for (const thing of [null, oats, porridge])
      expect(await ate(e, { thing })).toEqual([]);
    expect((await readKindTable(its, e, trips, "Europe/Rome")).thing).toBeNull();
    expect(await names(e, "meal")).toEqual([]);
    await t.close();
  });

  it("is one moment: a meal changed while it is read is as it was before, whole (as export.ts)", async () => {
    const t = await createTestDb({ reads: "plain" });
    const its = t.db as unknown as Db;
    const c = ownerFromVerifiedSession(await createTestUser(t.db, "c@example.test"));
    const [meal] = await its
      .insert(s.entries)
      .values({
        userId: c.id,
        kind: "meal",
        day: "2026-10-23",
        status: "done",
        note: "with oats",
      })
      .returning();
    const [oats] = await its
      .insert(s.entryLines)
      .values({
        ...{ userId: c.id, entryId: meal!.id, position: 0 },
        ...{ name: "Oats", quantity: "50", unit: "g" },
      })
      .returning();
    // the change lands after `entries` is read and before `entry_lines` is
    const query = t.client.query.bind(t.client);
    let changed = false;
    t.client.query = (async (...args: Parameters<typeof query>) => {
      if (!changed && args[0].includes('from "entry_lines"')) {
        changed = true;
        await its
          .update(s.entries)
          .set({ note: "with rice" })
          .where(eq(s.entries.id, meal!.id));
        await its
          .update(s.entryLines)
          .set({ name: "Rice" })
          .where(eq(s.entryLines.id, oats!.id));
      }
      return query(...args);
    }) as typeof t.client.query;
    const transaction = vi.spyOn(its, "transaction");
    const { rows } = await readKindTable(its, c, whole("meal"), "Europe/Rome");
    expect(rows.map((r) => [r[5], r.at(-1)])).toEqual([["Oats", "with oats"]]);
    // PGlite has one connection, so nothing lands inside a transaction: the level is what holds
    // it on the server
    expect(transaction).toHaveBeenCalledWith(expect.anything(), {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    });
    await t.close();
  });

  it("the day's energy reads a meal's macros by line, servings applied (digerire, Q-190)", async () => {
    const rows = await readEnergyRows(db, a, "2026-10-23", "2026-10-23");
    // 50 g of Oats × 2 servings: 372 × 0,5 × 2 kcal, 13,5 × 0,5 × 2 g; carbs and fat not given
    expect(rows.meals).toMatchObject([
      { kcal: 372, protein: 13.5, carbs: null, fat: null },
    ]);
    const b = ownerFromVerifiedSession(
      await createTestUser(db as never, "b@example.test"),
    );
    expect((await readEnergyRows(db, b, "2026-10-23", "2026-10-23")).meals).toEqual([]);
  });

  it("the night after `to` is read with the day (filed on its wake's day); that day's steps are not", async () => {
    await db.insert(s.entries).values([
      {
        userId: a.id,
        kind: "sleep",
        day: "2026-10-24",
        status: "done",
        startAt: new Date("2026-10-23T22:30:00Z"),
        endAt: new Date("2026-10-24T06:00:00Z"),
      },
      { userId: a.id, kind: "steps", day: "2026-10-24", status: "done" },
    ]);
    const rows = await readEnergyRows(db, a, "2026-10-23", "2026-10-23");
    expect(rows.sleeps).toMatchObject([{ day: "2026-10-24" }]);
    expect(rows.steps).toEqual([]);
  });
});
