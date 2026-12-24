// W-260 (W-252, Q-410 (a)): two lines of one food in a pasto, one on a marca no longer there and one
// on none, each made its own way: each counts, and is judged, after its own stati, never the other's.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { dishBox } from "./meal-box";
import { readLibrary } from "./library-data";

vi.mock("server-only", () => ({}));

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
let potato: string;
let gone: string;

type Line = [number, { preferredProduct?: string; stati?: string[] }];
const item = async (catalog: string, name: string, more = {}) =>
  (
    (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name, ...more })
      .returning({ id: s.catalogItems.id })) as [{ id: string }]
  )[0].id;
const meal = async (name: string, ...of: Line[]) => {
  const itemId = await item("recipe", name);
  await db.insert(s.catalogParts).values(
    of.map(([q, defaults], position) => ({
      userId: a.id,
      itemId,
      position,
      partItemId: potato,
      quantity: String(q),
      defaults,
    })),
  );
};

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T12:00:00Z") });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "two@example.test"));
  const body = { sex: "male" as const, birthYear: 1990 };
  await db
    .insert(s.settings)
    .values({ userId: a.id, ...body })
    .onConflictDoUpdate({ target: s.settings.userId, set: body });
  await db.insert(s.decisions).values({
    userId: a.id,
    kind: "day_targets",
    day: TODAY,
    payload: { kcal: "2400", protein: "160", fat: "70", carbs: "280", fibre: "35" },
  });
  potato = await item("food", "Patate di prova");
  gone = await item("product", "Marca tolta", {
    parentId: potato,
    deletedAt: new Date("2026-12-01T09:00:00Z"),
  });
  const per100 = {
    ...{ kcal: 77, protein: 2, carbs: 17, sugars: 1, fat: 0.1, fibre: 2.2, salt: 0.02 },
    ...{ k: 425, ca: 12, fe: 0.8, mg: 23, vitC: 19.7, folate: 15, cents: 15 },
    // a line with no stati is weighed whole: a fifth is peel
    edible: 80,
  };
  await db.insert(s.catalogValues).values([
    { userId: a.id, itemId: potato, field: "group", text: "tubers" },
    ...Object.entries(per100).map(([field, n]) => ({
      userId: a.id,
      itemId: potato,
      field,
      num: String(n),
    })),
  ]);
  const boiled: Line = [300, { preferredProduct: gone, stati: ["lessato"] }];
  const plain: Line = [100, {}];
  const fried: Line = [100, { stati: ["fritto"] }];
  await meal("lessate", [300, { stati: ["lessato"] }]);
  await meal("così", plain);
  await meal("fritte", fried);
  await meal("lessate + così", boiled, plain);
  await meal("così + lessate", plain, boiled);
  await meal("lessate + fritte", boiled, fried);
});
afterAll(() => {
  vi.useRealTimers();
  return close();
});

const PAIRS = ["lessate + così", "così + lessate", "lessate + fritte"].map(
  (name) => [name, name.split(" + ")] as const,
);

describe("two lines of one food, each made its own way", () => {
  it.each(PAIRS)("%s: the row is the two, each line's voto its own", async (name, of) => {
    const { clock } = await readClock(db, a);
    const { meals } = (
      await readLibrary(db, a, TODAY, clock, undefined, false, true, false, "meals")
    ).lists;
    const row = (n: string) => meals.find((m) => m.name === n)!;
    const alone = of.map(row);
    // the preps change the food: else the test would say nothing
    expect(row("lessate").values!["kcal"]! / 3).not.toBeCloseTo(
      row("così").values!["kcal"]!,
      0,
    );
    for (const f of ["kcal", "carbs"])
      expect(row(name).values![f], f).toBeCloseTo(
        alone.reduce((n, r) => n + r.values![f]!, 0),
        1,
      );
    const scores = (n: string) =>
      row(n).meal!.ingredients!.own.map((l) => l.score?.value ?? null);
    expect(scores(name)).toEqual(alone.flatMap((r) => scores(r.name)));
    expect(scores(name)).not.toContain(null);
  });

  it.each(PAIRS)("%s: the box, and a dish of it, are the two", async (name, of) => {
    const foods = await readFoodChoices(db, a, TODAY);
    const recipes = await readRecipeChoices(db, a, TODAY, foods);
    const recipe = (n: string) => recipes.find((r) => r.name === n)!;
    const by = new Map(foods.map((f) => [f.key, f]));
    const refs = { targets: null, micros: [], estimates: new Map() } as never;
    const { data } = dishBox(recipe(name), by, refs);
    const alone = of.map((n) => dishBox(recipe(n), by, refs).data);
    const kcal = alone.reduce((n, d) => n + d.kcal!.v, 0);
    expect(data.kcal!.v).toBeCloseTo(kcal, 1);
    expect(data.foods!.map((f) => f.kcal)).toEqual(alone.map((d) => d.foods![0]!.kcal));
    expect(new Set(data.foods!.map((f) => f.key)).size).toBe(2);
    // the dish's other ricetta the same pasto: its mean is the pasto
    const way = { ...recipe(name), weigh: 1 };
    const dish = dishBox({ ...way, ways: [way, { ...way, recipeId: "b" }] }, by, refs);
    expect(dish.data.kcal!.v).toBeCloseTo(kcal, 1);
  });
});
