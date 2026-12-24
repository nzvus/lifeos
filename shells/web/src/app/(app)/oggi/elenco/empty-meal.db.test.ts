// W-244: a pasto whose last ingredient is taken out stays in the Elenco, empty, to be filled again
// or binned; the add never offers it. Through the page's own server actions.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { canLog, headValue, type LibraryRow } from "@/features/library/library";
import { objectVerb } from "../../[area]/[type]/[id]/actions";
import { heldSet, mealFood } from "../../[area]/[type]/[id]/kin-actions";
import { readAddThings } from "../add-things";
import { readJudgeRefs, readLibrary } from "./library-data";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));
// what seals each change's «Annulla»
vi.mock("@/app/_server/env", () => ({
  env: () => ({ BETTER_AUTH_SECRET: "test-secret-0123456789-0123456789-0123" }),
}));

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let rice: string;
let oil: string;

const meals = async (): Promise<LibraryRow[]> =>
  (
    await readLibrary(
      db,
      a,
      TODAY,
      (await readClock(db, a)).clock,
      undefined,
      false,
      true,
      false,
      "meals",
    )
  ).lists.meals;
const named = async (name: string) => (await meals()).find((r) => r.name === name);
/** The names the add offers: its saved meals' rows. */
const offered = async () => {
  const choices = await readFoodChoices(db, a, TODAY);
  const { clock } = await readClock(db, a);
  const none = new Map();
  const refs = await readJudgeRefs(db, a, TODAY, clock, undefined, choices, none, false);
  const { things } = await readAddThings(db, a, TODAY, choices, [], refs);
  return things.filter((t) => t.type === "recipe").map((t) => t.name);
};
const item = async (
  catalog: string,
  name: string,
  parts: [string, string][] = [],
  parentId?: string,
) => {
  const [r] = (await db
    .insert(s.catalogItems)
    .values({ userId: a.id, catalog, name, ...(parentId ? { parentId } : {}) })
    .returning({ id: s.catalogItems.id })) as [{ id: string }];
  if (parts.length)
    await db.insert(s.catalogParts).values(
      parts.map(([partItemId, quantity], position) => ({
        userId: a.id,
        itemId: r.id,
        position,
        partItemId,
        quantity,
      })),
    );
  return r.id;
};
/** Every number of a box that is drawn as known. */
const known = (m: NonNullable<LibraryRow["meal"]>) =>
  [
    ...m.data.macros,
    ...(m.data.limits ?? []),
    ...m.data.micros!.groups.flatMap((g) => g.items),
  ].filter((x) => !x.unknown);

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T12:00:00Z") });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "empty@example.test"));
  Object.assign(state, { db, owner: a });
  await db
    .insert(s.settings)
    .values({ userId: a.id, sex: "male", birthYear: 1990 })
    .onConflictDoUpdate({
      target: s.settings.userId,
      set: { sex: "male", birthYear: 1990 },
    });
  await db.insert(s.decisions).values({
    userId: a.id,
    kind: "day_targets",
    day: TODAY,
    payload: { kcal: "2400", protein: "160", fat: "70", carbs: "280", fibre: "35" },
  });
  rice = await item("food", "Riso");
  oil = await item("food", "Olio");
  for (const [itemId, kcal, carbs, fat] of [
    [rice, "350", "78", "1"],
    [oil, "900", "0", "100"],
  ] as const)
    await db
      .insert(s.catalogValues)
      .values(
        Object.entries({ kcal, carbs, fat, protein: "0", cents: "20" }).map(
          ([field, num]) => ({ userId: a.id, itemId, field, num }),
        ),
      );
});
beforeEach(async () => {
  await db.delete(s.catalogParts);
  await db.delete(s.catalogItems).where(eq(s.catalogItems.catalog, "recipe_way"));
  await db.delete(s.catalogItems).where(eq(s.catalogItems.catalog, "recipe"));
});
afterAll(() => {
  vi.useRealTimers();
  return close();
});

describe("a pasto with no food left (W-244)", () => {
  it("stays in the Elenco, no number invented, its bin there; the add does not offer it", async () => {
    const id = await item("recipe", "Riso in bianco", [[rice, "80"]]);
    await item("recipe", "Riso condito", [
      [rice, "80"],
      [oil, "10"],
    ]);
    expect(await offered()).toEqual(["Riso condito", "Riso in bianco"]);
    await mealFood(id, rice, null);

    const row = (await named("Riso in bianco"))!;
    expect(row.obj).toMatchObject({ type: "recipe", id });
    expect(row.obj!.verbs).toContain("delete");
    // its numbers unknown (FD-06), on the shut row and in the open box
    expect(row.values).toEqual({});
    expect(headValue(row, "kcal", "meals")).toBe("—");
    expect(row.score).toBeUndefined();
    expect(row.unscored).toBeUndefined();
    expect(row.meal!.data.macros).toHaveLength(4);
    expect(known(row.meal!)).toEqual([]);
    expect(row.meal!.details.stats).toEqual([]);
    expect(row.meal!.ingredients).toEqual({ held: [], own: [] });
    expect(canLog(row.meal!)).toBe(false);
    expect(canLog((await named("Riso condito"))!.meal!)).toBe(true);
    expect(await offered()).toEqual(["Riso condito"]);

    // filled again from its box, it is whole and offered again
    await mealFood(id, rice, 50);
    expect((await named("Riso in bianco"))!.values["kcal"]).toBe(175);
    expect(await offered()).toEqual(["Riso condito", "Riso in bianco"]);

    // emptied once more, its bin takes it away
    await mealFood(id, rice, null);
    expect(await objectVerb("recipe", id, "delete")).toMatchObject({ ok: true });
    expect(await named("Riso in bianco")).toBeUndefined();
  });

  it("one whose foods left the catalog, or with no amount, stays too", async () => {
    const gone = await item("food", "Farro");
    await item("recipe", "Farro lesso", [[gone, "80"]]);
    const blank = await item("recipe", "Riso e basta", [[rice, "80"]]);
    await db
      .update(s.catalogItems)
      .set({ archivedAt: new Date() })
      .where(eq(s.catalogItems.id, gone));
    await db
      .update(s.catalogParts)
      .set({ quantity: null })
      .where(eq(s.catalogParts.itemId, blank));
    expect((await meals()).map((r) => [r.name, r.values])).toEqual([
      ["Farro lesso", {}],
      ["Riso e basta", {}],
    ]);
    expect(await offered()).toEqual([]);
  });

  it("held by another: its line is there to be swiped out, the one holding it too", async () => {
    const id = await item("recipe", "Base", [[rice, "80"]]);
    const top = await item("recipe", "Piatto", [[id, "1"]]);
    await mealFood(id, rice, null);
    const row = (await named("Piatto"))!;
    expect(row.meal!.ingredients!.held).toEqual([{ id, name: "Base", k: 1, foods: [] }]);
    await heldSet(top, id, null);
    expect((await named("Piatto"))!.meal!.ingredients!.held).toEqual([]);
  });

  it("a ricetta with no food keeps its chip, last, and no part in the dish's mean", async () => {
    const dish = await item("recipe", "Risotto", [[rice, "80"]]);
    const way = await item(
      "recipe_way",
      "All'olio",
      [
        [rice, "80"],
        [oil, "10"],
      ],
      dish,
    );
    // the first way the most used, then emptied
    for (const day of ["2026-12-01", "2026-12-02"])
      await db.insert(s.entries).values({
        userId: a.id,
        kind: "meal",
        day,
        status: "done",
        itemId: dish,
        startAt: new Date(day + "T12:00:00Z"),
      });
    await mealFood(dish, rice, null);
    const row = (await named("Risotto"))!;
    const [full, empty] = row.meal!.ways!;
    expect(row.meal!.ways!.map((w) => w.meal.id)).toEqual([way, dish]);
    expect(canLog(row.meal!)).toBe(true);
    expect(canLog(empty!.meal)).toBe(false);
    expect(known(empty!.meal)).toEqual([]);
    // the dish is the one way known: its label, its macros and its price
    expect(row.values).toEqual(full!.values);
    expect(row.meal!.data.macros.map((m) => m.v)).toEqual(
      full!.meal.data.macros.map((m) => m.v),
    );
    expect(row.meal!.cents).toBeCloseTo(18, 5);
    expect(await offered()).toEqual(["Risotto"]);

    // every way empty: the dish is still there, unknown
    await mealFood(way, rice, null);
    await mealFood(way, oil, null);
    const none = (await named("Risotto"))!;
    expect(none.values).toEqual({});
    expect(known(none.meal!)).toEqual([]);
    expect(canLog(none.meal!)).toBe(false);
    expect(await offered()).toEqual([]);
  });
});
