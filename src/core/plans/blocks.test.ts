import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act } from "../verbs";
import {
  blocksOn,
  blockSeedOf,
  blockWhen,
  listBlocks,
  parseRecurrence,
  readBlocks,
  readBlockWhat,
  setBlockWhat,
  type Block,
} from "./blocks";

const block = (id: string, items: string[], recurrence: Block["recurrence"]): Block => ({
  id,
  name: id,
  area: "Cibo",
  items: items.map((itemId) => ({ itemId, quantity: null })),
  kind: null,
  defaults: {},
  when: { kind: "none" },
  durationMin: null,
  recurrence,
});

describe("blocchi as the Piano reads them (MOD-36, ADR-0062)", () => {
  it("PL-20 a stored recurrence is the engine's, anything else is none", () => {
    expect(parseRecurrence('{"type":"weekdays","days":[1,3,5]}')).toEqual({
      type: "weekdays",
      days: [1, 3, 5],
    });
    expect(parseRecurrence('{"type":"weekdays","days":[9]}')).toBeNull();
    expect(parseRecurrence("ogni giorno")).toBeNull();
    expect(parseRecurrence('{"type":"inCycle"}')).toEqual({ type: "inCycle" });
  });
  it("PL-10 a blocco's when from its values; an incomplete one is none", () => {
    expect(blockWhen({ when: "time", at: "07:30" })).toEqual({
      kind: "time",
      atMin: 450,
    });
    expect(blockWhen({ when: "before", anchor: "b1", offsetMin: "30" })).toEqual({
      kind: "before",
      anchorId: "b1",
      offsetMin: 30,
    });
    expect(blockWhen({ when: "after" })).toEqual({ kind: "none" });
    expect(blockWhen({})).toEqual({ kind: "none" });
  });
  it("PL-40 / PL-02 the blocchi of a day; a rotation takes the item after the last done", () => {
    const breakfast = block("colazione", ["avena"], { type: "daily" });
    const dinner = block("cena", ["merluzzo", "ceci"], { type: "daily" });
    const gym = block("palestra", ["push"], { type: "weekdays", days: [1, 3, 5] });
    const flexible = block("corsa", [], { type: "timesPerWeek", n: 3 });
    const all = [breakfast, dinner, gym, flexible];
    // 2026-11-09 is a Monday, 2026-11-10 a Tuesday.
    expect(blocksOn(all, "2026-11-09").map((d) => [d.block.id, d.itemId])).toEqual([
      ["colazione", "avena"],
      ["cena", "merluzzo"],
      ["palestra", "push"],
    ]);
    const done = new Map([["cena", "merluzzo"]]);
    expect(blocksOn(all, "2026-11-10", done).map((d) => [d.block.id, d.itemId])).toEqual([
      ["colazione", "avena"],
      ["cena", "ceci"],
    ]);
    // An item no longer live is skipped.
    expect(blocksOn([dinner], "2026-11-10", done, new Set(["merluzzo"]))[0]!.itemId).toBe(
      "merluzzo",
    );
  });
});

describe("readBlocks (MOD-36)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("a blocco made through core/verbs, its object a part, read back for its owner only", async () => {
    const meal = await act(db, a, "create", "recipe", null, { name: "Porridge" });
    if (!meal.ok) throw new Error(meal.refused);
    const made = await act(db, a, "create", "block", null, {
      name: "Colazione",
      values: {
        area: "Cibo",
        when: "time",
        at: "07:30",
        recurrence: '{"type":"daily"}',
      },
    });
    if (!made.ok) throw new Error(made.refused + " " + (made.detail ?? ""));
    await db.insert(s.catalogParts).values({
      userId: a.id,
      itemId: made.id,
      position: 0,
      partItemId: meal.id,
      quantity: "1",
    });
    const read = await readBlocks(db, a);
    expect(read).toEqual([
      expect.objectContaining({
        id: made.id,
        name: "Colazione",
        area: "Cibo",
        items: [{ itemId: meal.id, quantity: "1.00" }],
        when: { kind: "time", atMin: 450 },
        recurrence: { type: "daily" },
      }),
    ]);
    expect(await readBlocks(db, b)).toEqual([]);
    // A blocco with a broken recurrence is not part of the Piano.
    await act(db, a, "create", "block", null, {
      name: "Rotto",
      values: { area: "Oggi", recurrence: "ogni tanto" },
    });
    expect((await readBlocks(db, a)).map((x) => x.name)).toEqual(["Colazione"]);
  });

  it("PL-01 / PL-02 / PL-03 what it holds: objects in order with servings, or one type; never another's", async () => {
    const made = await act(db, a, "create", "block", null, {
      name: "Cena",
      values: { area: "Cibo", recurrence: '{"type":"daily"}' },
    });
    if (!made.ok) throw new Error(made.refused);
    const mk = async (o: Owner, catalog: string, name: string) =>
      (
        await db
          .insert(s.catalogItems)
          .values({ userId: o.id, catalog, name })
          .returning({ id: s.catalogItems.id })
      )[0]!.id;
    const sauce = await mk(a, "recipe", "MERLUZZO al sugo");
    const chickpeas = await mk(a, "recipe", "MERLUZZO con ceci e carote");
    const food = await mk(a, "food", "Mela");
    const theirs = await mk(b, "recipe", "Loro");
    // A rotation (PL-02): two pasti, in his order.
    expect(
      await setBlockWhat(db, a, made.id, {
        items: [
          { id: chickpeas, quantity: 1 },
          { id: sauce, quantity: 1.5 },
        ],
      }),
    ).toBe("ok");
    expect(
      (await readBlockWhat(db, a, made.id))!.items.map((x) => [x.name, x.quantity]),
    ).toEqual([
      ["MERLUZZO con ceci e carote", "1.00"],
      ["MERLUZZO al sugo", "1.50"],
    ]);
    // Not a type a blocco holds, another's, twice, a zero: refused, nothing changes.
    for (const bad of [
      { items: [{ id: food, quantity: 1 }] },
      { items: [{ id: theirs, quantity: 1 }] },
      {
        items: [
          { id: sauce, quantity: 1 },
          { id: sauce, quantity: 1 },
        ],
      },
      { items: [{ id: sauce, quantity: 0 }] },
      { kind: "nessuno" },
    ])
      expect(await setBlockWhat(db, a, made.id, bad)).toBe("invalid");
    expect(await setBlockWhat(db, b, made.id, { kind: "water" })).toBe("gone");
    expect((await readBlockWhat(db, a, made.id))!.items).toHaveLength(2);
    // A type instead (PL-03: water is an abitudine): the objects go.
    expect(await setBlockWhat(db, a, made.id, { kind: "water" })).toBe("ok");
    expect(await readBlockWhat(db, a, made.id)).toEqual({
      items: [],
      kind: "water",
      defaults: {},
    });
    expect((await listBlocks(db, a, false)).map((x) => [x.name, x.area])).toContainEqual([
      "Cena",
      "Cibo",
    ]);
    await act(db, a, "archive", "block", made.id, {});
    expect((await listBlocks(db, a, true)).map((x) => x.name)).toEqual(["Cena"]);
    expect(await listBlocks(db, b, true)).toEqual([]);
  });

  it("PL-44 «Ripeti»: a voce's object with its servings, or its type with its category; never another's", async () => {
    const [pasto] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "recipe", name: "AVENA, Marmellata" })
      .returning({ id: s.catalogItems.id });
    const entry = async (o: Owner, v: Partial<typeof s.entries.$inferInsert>) =>
      (
        await db
          .insert(s.entries)
          .values({ userId: o.id, kind: "meal", day: "2026-11-10", status: "done", ...v })
          .returning({ id: s.entries.id })
      )[0]!.id;
    const start = new Date("2026-11-10T06:30:00Z");
    const breakfast = await entry(a, { itemId: pasto!.id, startAt: start });
    await db
      .insert(s.entryValues)
      .values({ userId: a.id, entryId: breakfast, field: "servings", num: "1.5" });
    expect(await blockSeedOf(db, a, breakfast)).toEqual({
      name: "AVENA, Marmellata",
      kind: "meal",
      day: "2026-11-10",
      startAt: start,
      what: { items: [{ id: pasto!.id, quantity: 1.5 }] },
    });
    const study = await entry(a, { kind: "activity" });
    await db
      .insert(s.entryValues)
      .values({ userId: a.id, entryId: study, field: "category", text: "study" });
    const seed = (await blockSeedOf(db, a, study))!;
    expect(seed).toMatchObject({
      name: null,
      what: { kind: "activity", defaults: { category: "study" } },
    });
    expect(await blockSeedOf(db, b, study)).toBeNull();
    // Its type and category held by a new blocco (PL-03).
    const made = await act(db, a, "create", "block", null, {
      name: "Studio",
      values: { area: "Mente", recurrence: '{"type":"weekdays","days":[2]}' },
    });
    if (!made.ok) throw new Error(made.refused);
    expect(await setBlockWhat(db, a, made.id, seed.what)).toBe("ok");
    expect((await readBlocks(db, a)).find((x) => x.id === made.id)).toMatchObject({
      kind: "activity",
      defaults: { category: "study" },
    });
    // Its Composer saves the same type again (no defaults posted): the category stays.
    expect(await setBlockWhat(db, a, made.id, { kind: "activity" })).toBe("ok");
    expect((await readBlockWhat(db, a, made.id))!.defaults).toEqual({
      category: "study",
    });
    // Another type: the category goes with the old one.
    expect(await setBlockWhat(db, a, made.id, { kind: "water" })).toBe("ok");
    expect((await readBlockWhat(db, a, made.id))!.defaults).toEqual({});
  });
});
