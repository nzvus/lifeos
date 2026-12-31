// What is archived is only no longer offered (MOD-20, W-286 (2)): a pasto that holds it keeps it and
// logs it whole by every door. Food-cases IN-09; a marca's and a confezione's bin: `remove.db.test.ts`.
import { and, eq, inArray, isNull } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { IsoDate } from "../engines/time";
import { readEntry } from "../entries";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setBlockWhat } from "../plans/blocks";
import { repeatEntry } from "../plans/repeat";
import { putAndRepeat } from "../plans/repeat-day";
import { at8, clock, NOW, on, p, TODAY } from "../plans/test-repeat";
import { writeDayPlan } from "../plans/write-day";
import { logThing } from "../things/log";
import { act } from "../verbs";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { searchFoods } from "./choices";
import { onUsualBrand } from "./usual-brand";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let oats: string;
let ricotta: string;
let brand: string;
let pack: string;
let meal: string;
let way: string;
let outer: string;

const item = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  return r!.id;
};
const values = (itemId: string, of: Record<string, string>) =>
  db
    .insert(s.catalogValues)
    .values(
      Object.entries(of).map(([field, num]) => ({ userId: a.id, itemId, field, num })),
    );
const holds = (itemId: string, parts: [string, string, Record<string, unknown>?][]) =>
  db.insert(s.catalogParts).values(
    parts.map(([partItemId, quantity, defaults = {}], position) => ({
      ...{ userId: a.id, itemId, position, partItemId, quantity, defaults },
    })),
  );
const bin = async (type: string, id: string) => {
  const r = await act(db, a, "archive", type, id, {});
  if (!r.ok) throw new Error(r.refused);
};
const back = async (type: string, id: string) => {
  const r = await act(db, a, "restore", type, id, {});
  if (!r.ok) throw new Error(r.refused);
};
const read = async () => {
  const choices = await readFoodChoices(db, a, TODAY);
  return { choices, recipes: await readRecipeChoices(db, a, TODAY, choices) };
};

// a database a test: each read checks again every answer its database gave before
// (`db/conditional.ts`, `sweep`), so the last tests paid for all of them
afterEach(() => close());
beforeEach(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `archived${(n += 1)}@example.test`),
  );
  oats = await item("food", "Avena");
  await values(oats, { kcal: "370" });
  ricotta = await item("food", "Ricotta");
  await values(ricotta, { kcal: "150", protein: "9" });
  brand = await item("product", "Lidl", ricotta);
  await values(brand, { kcal: "140" });
  pack = await item("format", "250 g", brand);
  await db.insert(s.priceObservations).values({
    ...{ userId: a.id, formatId: pack, day: "2026-11-01", cents: 400 },
    ...{ packageQty: "1000", unit: "g", source: "manual" },
  });
  // one line on its marca and confezione, one that names none
  meal = await item("recipe", "Coppa");
  await holds(meal, [
    [oats, "50"],
    [ricotta, "100", { preferredProduct: brand, preferredFormat: pack }],
  ]);
  way = await item("recipe_way", "Doppia", meal);
  await holds(way, [
    [oats, "50"],
    [ricotta, "200"],
  ]);
  outer = await item("recipe", "Colazione");
  await holds(outer, [
    [meal, "2"],
    [oats, "10"],
  ]);
});

/** The lines of an entry, as stored: all that a day reads of them. */
const linesOf = async (id: string) =>
  (await readEntry(db, a, id))!.lines.map((l) => ({
    ...{ item: l.itemId, product: l.productId, format: l.formatId },
    ...{ name: l.name, quantity: Number(l.quantity), values: l.values },
  }));
const onDay = async (day: IsoDate) => {
  const [e] = await db
    .select({ id: s.entries.id })
    .from(s.entries)
    .where(
      and(
        eq(s.entries.userId, a.id),
        eq(s.entries.day, day),
        isNull(s.entries.deletedAt),
      ),
    );
  return linesOf(e!.id);
};
const tap = async (id: string, day = TODAY, amount?: number) => {
  const ctx = { clock, now: NOW, today: TODAY, ...(await read()) };
  const ask = { key: "item:" + id, day, minute: null, ...(amount ? { amount } : {}) };
  const r = await logThing(db, a, ask, ctx);
  if (!r.ok) throw new Error(r.refused);
  return linesOf(r.id);
};
/** A blocco of the Piano on this pasto, written on a day. */
const planned = async (id: string, day: IsoDate) => {
  const b = await act(db, a, "create", "block", null, {
    name: "Pranzo",
    values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "13:00" },
  });
  if (!b.ok) throw new Error(b.refused);
  await setBlockWhat(db, a, b.id, { items: [{ id, quantity: 1 }] });
  expect(await writeDayPlan(db, a, day, clock)).toBe(1);
  return onDay(day);
};

// Every door of core that logs a pasto: the callers of `recipeLines` and `onUsualBrand` (grep):
// `foodTap` (logThing, putAndRepeat), `plannedRows`, `linesOn`. The web's own three, the form's:
// `aggiungi/archived-food.db.test.ts`.
const DOORS: [string, () => Promise<Awaited<ReturnType<typeof linesOf>>>][] = [
  ["a tap in the add", () => tap(meal)],
  ["a tap × 2", () => tap(meal, TODAY, 2)],
  ["another ricetta of it", () => tap(way)],
  ["the pasto that holds it", () => tap(outer)],
  ["a day to come", () => tap(meal, on(2))],
  ["the Piano's blocco", () => planned(meal, on(2))],
  ["the Piano's blocco of the pasto that holds it", () => planned(outer, on(2))],
  [
    "put on a day and repeated: that day",
    async () => {
      const key = "item:" + meal;
      await putAndRepeat(db, a, { key, day: on(1), when: at8, ...p });
      return onDay(on(1));
    },
  ],
  [
    "put on a day and repeated: the day after",
    async () => {
      const key = "item:" + meal;
      await putAndRepeat(db, a, { key, day: on(1), when: at8, ...p });
      await writeDayPlan(db, a, on(2), clock);
      return onDay(on(2));
    },
  ],
  [
    "a voce of it repeated",
    async () => {
      await tap(meal);
      const [e] = await db.select().from(s.entries).where(eq(s.entries.userId, a.id));
      await repeatEntry(db, a, { id: e!.id, when: at8, amounts: false, ...p });
      await writeDayPlan(db, a, on(1), clock);
      return onDay(on(1));
    },
  ],
];

describe("an ingrediente archived while a pasto holds it (IN-09)", () => {
  it.each(DOORS)("logged whole, as before: %s", async (_door, log) => {
    const before = await log();
    expect(before.some((l) => l.item === ricotta && l.product === brand)).toBe(true);
    await db.delete(s.entries).where(eq(s.entries.userId, a.id));
    await db
      .delete(s.catalogItems)
      .where(and(eq(s.catalogItems.userId, a.id), eq(s.catalogItems.catalog, "block")));
    await bin("food", ricotta);
    expect(await log()).toEqual(before);
  });

  it("a repeat made before it was archived goes on whole", async () => {
    await putAndRepeat(db, a, { key: "item:" + meal, day: on(1), when: at8, ...p });
    await bin("food", ricotta);
    await writeDayPlan(db, a, on(2), clock);
    expect(await onDay(on(2))).toEqual(await onDay(on(1)));
  });

  it("the pasto reads the same; the food and its marche are never offered, nor logged alone", async () => {
    const was = await read();
    await bin("food", ricotta);
    const now = await read();
    expect(now.recipes).toEqual(was.recipes);
    const held = now.choices.filter((c) => c.foodId === ricotta);
    expect(held.map((c) => [c.key, c.archived])).toEqual([
      [ricotta, true],
      [ricotta + ":" + brand, true],
    ]);
    // the same numbers, the mark apart
    expect(held.map(({ archived: _, ...c }) => c)).toEqual(
      was.choices.filter((c) => c.foodId === ricotta),
    );
    expect(searchFoods(was.choices, "ricotta")).toHaveLength(2);
    expect(searchFoods(now.choices, "ricotta")).toEqual([]);
    const ask = { key: "item:" + ricotta, day: TODAY, minute: null };
    const ctx = { clock, now: NOW, today: TODAY, ...now };
    expect(await logThing(db, a, ask, ctx)).toMatchObject({ ok: false });
    // given back, all as it was
    await back("food", ricotta);
    expect(await read()).toEqual(was);
  });

  it("one no pasto holds is not read; another user reads none of it", async () => {
    const alone = await item("food", "Farro");
    await bin("food", alone);
    expect((await read()).choices.some((c) => c.foodId === alone)).toBe(false);
    const b = ownerFromVerifiedSession(
      await createTestUser(db as never, `other${n}@example.test`),
    );
    await bin("food", ricotta);
    expect(await readFoodChoices(db, b, TODAY)).toEqual([]);
  });

  it("a voce logged before keeps its lines", async () => {
    await tap(meal);
    const was = await onDay(TODAY);
    await bin("food", ricotta);
    expect(await onDay(TODAY)).toEqual(was);
  });
});

// The marca is gone from every choice, as decided (Q-463 (M1), W-252): the food stays, whole.
describe("a marca or a confezione gone while a pasto's line names it", () => {
  const of = async () => {
    const l = (await tap(meal)).find((x) => x.item === ricotta)!;
    return [l.quantity, l.product, l.format, Number(l.values["kcal"])];
  };
  const GONE = [{ archivedAt: new Date() }, { deletedAt: new Date() }];

  it.each(GONE)("the marca, alone: the plain food (%o)", async (life) => {
    await db
      .update(s.catalogItems)
      .set(life)
      .where(inArray(s.catalogItems.id, [brand, pack]));
    expect(await of()).toEqual([100, null, null, 150]);
  });

  it.each(GONE)("the marca, another there: the usual one (%o)", async (life) => {
    const other = await item("product", "Conad", ricotta);
    await values(other, { kcal: "160" });
    await db
      .update(s.catalogItems)
      .set(life)
      .where(inArray(s.catalogItems.id, [brand, pack]));
    expect(await of()).toEqual([100, other, null, 160]);
  });

  it.each(GONE)(
    "the confezione: its marca, on the pack still there (%o)",
    async (life) => {
      await db.update(s.catalogItems).set(life).where(eq(s.catalogItems.id, pack));
      expect(await of()).toEqual([100, brand, null, 140]);
      const next = await item("format", "500 g", brand);
      expect(await of()).toEqual([100, brand, next, 140]);
    },
  );

  it("a voce's line that names no pack is as it was", async () => {
    const { choices } = await read();
    const line = { itemId: ricotta, productId: brand, name: "Ricotta", unit: "g" };
    const [l] = await onUsualBrand(
      ...([db, a, TODAY, [{ ...line, quantity: "10", per100: {} }], choices] as const),
    );
    expect(l!.formatId).toBe(pack);
  });
});
