// MOD-21 (W-159, Q-565 (b), Q-567 (a)): a dish with several ricette, in the Elenco and in the add.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { headValue, nameOfId } from "@/features/library/library";
import { asWay } from "@/features/library/ways";
import { readAddThings } from "../add-things";
import { readJudgeRefs, readLibrary } from "./library-data";

const state = vi.hoisted(() => ({}) as { db?: unknown; owner?: unknown });
vi.mock("server-only", () => ({}));
vi.mock("@/app/_server/runtime", () => ({ getDb: async () => state.db }));
vi.mock("@/app/_server/owner", () => ({ requireOwner: async () => state.owner }));

const TODAY = "2026-12-20";
let db: Db;
let close: () => Promise<void>;
let a: Owner;
const id: Record<string, string> = {};

const meals = async () =>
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

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(TODAY + "T12:00:00Z") });
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "ways@example.test"));
  Object.assign(state, { db, owner: a });
  const add = async (catalog: string, name: string) => {
    const [r] = (await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog, name })
      .returning({ id: s.catalogItems.id })) as [{ id: string }];
    return (id[name] = r.id);
  };
  await db
    .insert(s.settings)
    .values({ userId: a.id, sex: "male", birthYear: 1990 })
    .onConflictDoUpdate({
      target: s.settings.userId,
      set: { sex: "male", birthYear: 1990 },
    });
  // enough nutrients for a voto (`foodParts`: six)
  const MICROS = ["k", "ca", "fe", "mg", "vitC", "folate"];
  const foods: [string, number, number, number, number, number, number][] = [
    ["Latte", 48, 3.4, 4.9, 1.6, 0, 12],
    ["Pere", 57, 0.4, 15, 0.1, 3.1, 25],
    ["Noci", 654, 15, 14, 65, 6.7, 150],
  ];
  for (const [name, ...v] of foods) {
    const food = await add("food", name);
    await db.insert(s.catalogValues).values(
      ["kcal", "protein", "carbs", "fat", "fibre", "cents"].map((field, i) => ({
        userId: a.id,
        itemId: food,
        field,
        num: String(v[i]),
      })),
    );
    await db.insert(s.catalogValues).values(
      MICROS.map((field, i) => ({
        userId: a.id,
        itemId: food,
        field,
        num: String((v[1]! + i) / 2),
      })),
    );
  }
  const lines = async (name: string, parts: [string, string][]) => {
    const itemId = await add("recipe", name);
    await db.insert(s.catalogParts).values(
      parts.map(([p, quantity], position) => ({
        userId: a.id,
        itemId,
        position,
        partItemId: id[p]!,
        quantity,
      })),
    );
  };
  await lines("Budino", [["Latte", "400"]]);
  await lines("Budino di pere", [
    ["Latte", "300"],
    ["Pere", "150"],
  ]);
  await lines("Budino alle noci", [
    ["Budino", "1"],
    ["Noci", "20"],
  ]);
  await db.insert(s.decisions).values({
    userId: a.id,
    kind: "day_targets",
    day: TODAY,
    payload: { kcal: "2400", protein: "160", fat: "70", carbs: "280", fibre: "35" },
  });
  for (const day of ["2026-12-01", "2026-12-02", "2026-12-03"])
    await db.insert(s.entries).values({
      userId: a.id,
      kind: "meal",
      day,
      status: "done",
      itemId: id["Budino alle noci"]!,
      startAt: new Date(day + "T12:00:00Z"),
    });
});
afterAll(() => {
  vi.useRealTimers();
  return close();
});

describe("a dish and its ricette", () => {
  it("each ricetta's box is the one it had as a pasto; the dish is their mean, everywhere the same", async () => {
    const before = await meals();
    expect(before.map((r) => r.name)).toEqual([
      "Budino",
      "Budino alle noci",
      "Budino di pere",
    ]);
    for (const name of ["Budino di pere", "Budino alle noci"])
      await db
        .update(s.catalogItems)
        .set({ catalog: "recipe_way", parentId: id["Budino"]! })
        .where(eq(s.catalogItems.id, id[name]!));
    const after = await meals();
    expect(after.map((r) => r.name)).toEqual(["Budino"]);
    const dish = after[0]!;
    const ways = dish.meal!.ways!;
    // the most used first
    expect(ways.map((w) => w.name)).toEqual([
      "Budino alle noci",
      "Budino",
      "Budino di pere",
    ]);
    for (const w of ways) {
      const was = before.find((r) => r.name === w.name)!;
      const now = asWay(dish, w);
      expect(now.meal).toEqual(was.meal);
      expect(now.score).toEqual(was.score);
      expect(now.values).toEqual(was.values);
      expect(nameOfId(after, w.meal.id)).toBe("Budino");
    }

    // 3 uses, and one each for the two never used
    const mean = (of: (i: number) => number) => (3 * of(0) + of(1) + of(2)) / 5;
    expect(dish.uses).toBe(3);
    expect(dish.score!.value).toBe(Math.round(mean((i) => ways[i]!.score!.value!)));
    expect(dish.values["kcal"]).toBeCloseTo(
      mean((i) => ways[i]!.values["kcal"]!),
      2,
    );
    for (const [k, m] of dish.meal!.data.macros.entries())
      expect(m.v).toBeCloseTo(
        mean((i) => ways[i]!.meal.data.macros[k]!.v),
        1,
      );
    // milk 48 c, noci 30 c, pere 37,5 c
    expect(dish.meal!.cents).toBeCloseTo((3 * 78 + 48 + 73.5) / 5, 2);
    expect(dish.meal!.ingredients).toBeUndefined();

    // the add: one row for the dish, its voto the same, a tap on it its usual way
    const { clock } = await readClock(db, a);
    const choices = await readFoodChoices(db, a, TODAY);
    const refs = await readJudgeRefs(
      db,
      a,
      TODAY,
      clock,
      undefined,
      choices,
      new Map(),
      false,
    );
    const { things, pins } = await readAddThings(
      db,
      a,
      TODAY,
      choices,
      [id["Budino"]!],
      refs,
    );
    const rows = things.filter((t) => t.type === "recipe");
    expect(rows.map((t) => [t.name, t.id, t.uses.length, !!t.disused])).toEqual([
      ["Budino", id["Budino alle noci"], 3, false],
      ["Budino · Budino", id["Budino"], 0, true],
      ["Budino · Budino di pere", id["Budino di pere"], 0, true],
    ]);
    // whose each is and what its chip says; set apart, its row says the same after the dish (Q-695 (a))
    expect(rows.map((t) => [t.way, t.entry.title])).toEqual([
      [{ of: id["Budino"], label: "Alle noci" }, "Budino"],
      [{ of: id["Budino"], label: "Latte 400 g" }, "Budino · Latte 400 g"],
      [{ of: id["Budino"], label: "Di pere" }, "Budino · Di pere"],
    ]);
    expect(things.filter((t) => t.type !== "recipe" && t.way)).toEqual([]);
    expect(rows[0]!.entry.score!.value).toBe(dish.score!.value);
    expect(rows[0]!.entry.value).toBe(
      headValue({ ...dish, values: ways[0]!.values }, "kcal", "meals"),
    );
    // his pin on the dish is its row
    expect(pins).toEqual(["item:" + id["Budino alle noci"]]);
  });
});
