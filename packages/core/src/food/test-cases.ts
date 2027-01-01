/**
 * core/food/test-cases.ts — what the tests of `food-cases.tsv` (W-286) share: a user with two foods,
 * pasti and days put by hand, and a change that keeps every number of the days before it, then its
 * «Annulla» (`catalog/test-past.ts`).
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect } from "vitest";
import { DAYS, past, TODAY } from "../catalog/test-past";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { repeatEntry } from "../plans/repeat";
import { at8, clock } from "../plans/test-repeat";
import { run } from "../verbs/door";
import { recorded } from "../verbs/undo";
import { readFoodChoices, readRecipeChoices } from "./catalog";
import { lineTotals } from "./totals";
import { joinMealVerb } from "./way-verbs";

export const AT = "2026-12-20T12:00:00.000Z";
export const LABEL = { kcal: 100, protein: 5, carbs: 12, fat: 3, fibre: 2, cents: 40 };
export const RICH = { kcal: 50, vitC: 50, ca: 30, fe: 2, k: 200, mg: 20, group: "fruit" };

/** The test's own, new at each: read by its name in a test, never kept from one to the next. */
export let db: Db;
export let o: Owner;
export let hands: ReturnType<typeof past>;
export let milk: string;
export let nuts: string;
let close: () => Promise<void>;

/** A database a test: each read checks again every answer its database gave before (`db/conditional.ts`, `sweep`). */
export function casesBed() {
  afterEach(() => close());
  beforeEach(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    o = ownerFromVerifiedSession(await createTestUser(t.db, "cases@example.test"));
    hands = past(db, o);
    milk = await hands.item("food", "Latte", RICH);
    nuts = await hands.item("food", "Noci", { ...RICH, vitC: 5, group: "nuts" });
  });
}

type Foods = readonly (readonly [food: string, grams: string])[];
/** A saved pasto of these foods, or a ricetta of `dish`. */
export const makeDish = async (
  name: string,
  foods: Foods,
  dish: string | null = null,
) => {
  const id = await hands.item(dish ? "recipe_way" : "recipe", name, {}, dish);
  if (foods.length === 0) return id;
  await db.insert(s.catalogParts).values(
    foods.map(([partItemId, quantity], position) => ({
      ...{ userId: o.id, itemId: id, position, partItemId, quantity },
    })),
  );
  return id;
};
/** Eaten once, on a day of its own, so each join has a past to keep. */
let day = 0;
export const ate = (of: string | null, food: string | null = milk, grams = 150) =>
  hands.eaten(DAYS[day++ % DAYS.length]!, [{ food, grams, values: LABEL }], of);
export const join = (mealId: string, dishId: string) =>
  run<unknown, unknown>(db, o, joinMealVerb as never, { mealId, dishId, at: AT });
export const read = async () =>
  readRecipeChoices(db, o, TODAY, await readFoodChoices(db, o, TODAY));
/** A dish's ricette, each by its name, with its uses. */
export const ways = async (dish: string) =>
  ((await read()).find((r) => r.recipeId === dish)?.ways ?? [])
    .map((w) => [w.name, w.uses])
    .sort();
export const ofEntry = async (id: string) =>
  (await db.select().from(s.entries).where(eq(s.entries.id, id)))[0]!.itemId;
export const repeat = async (id: string) => {
  const at = { today: TODAY, clock, at: new Date(AT) };
  const r = await repeatEntry(db, o, { id, when: at8, amounts: false, ...at });
  expect(r.ok).toBe(true);
};
type Ran = Awaited<ReturnType<typeof run<unknown, unknown>>>;
/** `joinKeeps`, and what `seen` reads between the change and its «Annulla». */
export const keeps = (change: () => Promise<Ran>, seen: (value: unknown) => unknown) =>
  hands.joinKeeps(async () => {
    const r = await change();
    if (r.ok) await seen(r.value);
    return r;
  });

/** The same for a function that is no verb's `run`: what it wrote, as the toast's «Annulla» has it. */
export const keepsDone = <T>(change: () => Promise<T>, seen: (value: T) => unknown) =>
  keeps(
    async () => {
      const { value, changes } = await recorded(change);
      return { ok: true, value, changes } as unknown as Ran;
    },
    (v) => seen(v as T),
  );
/** The kcal of a pasto, or a ricetta, as its foods make it today. */
export const kcalOf = async (id: string) => {
  const by = new Map((await readFoodChoices(db, o, TODAY)).map((f) => [f.key, f]));
  const r = (await read())
    .flatMap((x) => [...(x.ways ?? []), x])
    .find((x) => x.recipeId === id)!;
  const lines = r.parts.map((q) => ({
    quantity: q.quantity,
    values: by.get(q.key)!.per100,
  }));
  return Number(lineTotals(lines)["kcal"]);
};
