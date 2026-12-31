// The way back of what was archived inside another thing (RI-08, RI-09, MA-07, CO-06 of W-286; MOD-20):
// listed in its box in the Elenco, given back or deleted from there, with one «Annulla».
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { removeBrand, removePack } from "@lifeos/core/food/remove";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { act, undo } from "@lifeos/core/verbs";
import { readLibrary } from "./library-data";

vi.mock("server-only", () => ({}));

const TODAY = "2026-12-31";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let n = 0;
let food: string;
let brand: string;
let other: string;
let pack: string;
let meal: string;
let way: string;

const item = async (catalog: string, name: string, parentId: string | null = null) => {
  const [r] = await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, parentId })
    .returning({ id: s.catalogItems.id });
  await db
    .insert(s.catalogValues)
    .values({ userId: a.id, itemId: r!.id, field: "kcal", num: "100" });
  return r!.id;
};
const parts = (itemId: string, partItemId: string) =>
  db
    .insert(s.catalogParts)
    .values({ userId: a.id, itemId, partItemId, position: 0, quantity: "50" });

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
beforeEach(async () => {
  a = ownerFromVerifiedSession(
    await createTestUser(db as never, `back${(n += 1)}@example.test`),
  );
  food = await item("food", "Ricotta");
  brand = await item("product", "Prova", food);
  other = await item("product", "Altra", food);
  pack = await item("format", "250 g", brand);
  meal = await item("recipe", "Coppa");
  await parts(meal, food);
  way = await item("recipe_way", "Doppia", meal);
  await parts(way, food);
  // eaten: a bin archives them, never deletes them
  const [e] = await db
    .insert(s.entries)
    .values({
      userId: a.id,
      kind: "meal",
      day: "2026-12-30",
      status: "done",
      itemId: way,
    })
    .returning({ id: s.entries.id });
  await db.insert(s.entryLines).values({
    ...{ userId: a.id, entryId: e!.id, position: 0, itemId: food },
    ...{ productId: brand, formatId: pack, name: "Ricotta", quantity: "50", unit: "g" },
  });
});

const lists = async (view?: "foods" | "meals", o = a) =>
  (
    await readLibrary(
      db,
      o,
      TODAY,
      (await readClock(db, o)).clock,
      undefined,
      false,
      true,
      false,
      view,
    )
  ).lists;
/** What a thing's box lists as archived: its name, its uses, its verbs. */
const inBox = async (id: string) => {
  const l = await lists();
  const r = [...l.foods, ...l.meals].find((x) => x.obj?.id === id && !x.archived);
  return (r?.gone ?? []).map((x) => [x.name, x.uses, x.archived, x.obj!.verbs]);
};
const row = (name: string, uses: number) => [name, uses, true, ["restore", "delete"]];
const all = () =>
  db
    .select()
    .from(s.catalogItems)
    .where(eq(s.catalogItems.userId, a.id))
    .orderBy(s.catalogItems.id);
const does = async (verb: "archive" | "restore" | "delete", type: string, id: string) => {
  const r = await act(db, a, verb, type, id, {});
  if (!r.ok) throw new Error(r.refused);
  return r.undo!;
};

/** Each kind: its bin, whose box lists it, and how it is called there. */
const KINDS: Record<
  string,
  { bin: () => Promise<unknown>; id: () => string; box: () => string; name: string }
> = {
  recipe_way: {
    bin: () => does("archive", "recipe_way", way),
    ...{ id: () => way, box: () => meal, name: "Doppia" },
  },
  product: {
    bin: () => removeBrand(db, a, brand),
    ...{ id: () => brand, box: () => food, name: "Prova" },
  },
  format: {
    bin: () => removePack(db, a, pack),
    ...{ id: () => pack, box: () => food, name: "Prova · 250 g" },
  },
};

describe.each(Object.entries(KINDS))("an archived %s", (type, k) => {
  it("is listed in its box, given back from there, and «Annulla» leaves the rows equal", async () => {
    const live = await all();
    expect(await inBox(k.box())).toEqual([]);
    await k.bin();
    expect(await inBox(k.box())).toEqual([row(k.name, 1)]);
    const binned = await all();
    const back = await does("restore", type, k.id());
    expect(await inBox(k.box())).toEqual([]);
    const times = (rows: typeof live) => rows.map((r) => [r.id, r.archivedAt]);
    expect(times(await all())).toEqual(times(live));
    expect(await undo(db, a, back)).toMatchObject({ ok: true });
    expect(await all()).toEqual(binned);
  });

  it("deleted from there it is in no list, and «Annulla» puts it back in its box", async () => {
    await k.bin();
    const binned = await all();
    const gone = await does("delete", type, k.id());
    expect(await inBox(k.box())).toEqual([]);
    expect(await undo(db, a, gone)).toMatchObject({ ok: true });
    expect(await all()).toEqual(binned);
    expect(await inBox(k.box())).toEqual([row(k.name, 1)]);
  });

  it("another user sees nothing of it", async () => {
    await k.bin();
    const b = ownerFromVerifiedSession(
      await createTestUser(db as never, `other${(n += 1)}@example.test`),
    );
    const l = await lists(undefined, b);
    expect([l.foods, l.meals]).toEqual([[], []]);
    expect(await act(db, b, "restore", type, k.id(), {})).toMatchObject({ ok: false });
  });
});

it("a confezione that went with its marca is not a row of its own; one of a live marca is", async () => {
  await removeBrand(db, a, brand);
  expect(await inBox(food)).toEqual([row("Prova", 1)]);
  const small = await item("format", "100 g", other);
  await db.insert(s.priceObservations).values({
    ...{ userId: a.id, formatId: small, day: "2026-12-01", cents: 100 },
    ...{ packageQty: "100", unit: "g", source: "manual" },
  });
  await removePack(db, a, small);
  expect(await inBox(food)).toEqual([row("Prova", 1), row("Altra · 100 g", 0)]);
});

it("an archived pasto or ingrediente is a row of the list, with nothing of it in a box", async () => {
  await does("archive", "recipe_way", way);
  await removeBrand(db, a, other);
  await does("archive", "recipe", meal);
  await does("archive", "food", food);
  const l = await lists();
  expect(l.meals.map((r) => [r.name, r.archived, r.gone])).toEqual([
    ["Coppa", true, undefined],
  ]);
  expect(l.foods.map((r) => [r.name, r.archived, r.gone])).toEqual([
    ["Ricotta", true, undefined],
  ]);
});

it("with nothing archived the list is as it was: no field more, no statement more", async () => {
  const l = await lists();
  expect([...l.foods, ...l.meals].some((r) => "gone" in r)).toBe(false);
  await removeBrand(db, a, brand);
  await does("archive", "recipe_way", way);
  // each list says only its own
  const gone = (rows: { gone?: unknown[] }[]) => rows.flatMap((r) => r.gone ?? []).length;
  const [foods, meals] = [await lists("foods"), await lists("meals")];
  expect([gone(foods.foods), gone(meals.foods), gone(meals.meals)]).toEqual([1, 0, 1]);
});
