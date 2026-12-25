import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readFoodChoices, readFoodEstimates } from "./catalog";
import { createFood, createProduct, setEstimate } from "./edit";
import { macroKinds } from "./kinds";

// Q-689 (a), W-56: a kind typed on an ingrediente or a marca is grams on every reader. Invented numbers.
const DAY = "2026-12-15";
const USDA = { source: "USDA SR Legacy 1", confidence: "0.8" };

describe("a kind typed by hand, read back (Q-689)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let food: string;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  beforeEach(async () => {
    a = ownerFromVerifiedSession(await createTestUser(db as never, `k${n++}@x.test`));
    food = await made(createFood(db, a, "Mela", "g", { fibre: "3" }));
  });
  const made = async (r: Promise<unknown>) => ((await r) as { id: string }).id;
  const brand = (name: string) =>
    made(createProduct(db, a, food, name, { fibre: "3" } as never));

  /** The fibre's kinds of 100 g, by the day's reader and by the choices (the composer's). */
  const fibre = async (productId: string | null = null) => {
    const choices = await readFoodChoices(db, a, DAY);
    const id = productId ?? food;
    const est = (await readFoodEstimates(db, a, [id], choices)).get(id);
    const mine = choices.find((c) => c.foodId === food && c.productId === productId);
    const of = (estimates?: Record<string, string>) =>
      macroKinds([
        { quantity: "100", values: { fibre: "3" }, ...(estimates ? { estimates } : {}) },
      ]).fibre;
    return { day: of(est), choice: of(mine?.estimates) };
  };

  it("typed on the ingrediente: 2 stays 2, 1 is not known", async () => {
    await setEstimate(db, a, food, "fibre_pectin", "2");
    const want = { pectin: 2, none: 1 };
    expect(await fibre()).toEqual({ day: want, choice: want });
  });

  it("from a source: a share, as before", async () => {
    await setEstimate(db, a, food, "fibre_pectin", "2", USDA);
    expect(await fibre()).toEqual({ day: { pectin: 3 }, choice: { pectin: 3 } });
  });

  it("typed on a marca: grams on the marca and on its ingrediente, a mean too", async () => {
    const one = await brand("Uno");
    await setEstimate(db, a, one, "fibre_pectin", "2");
    const want = { pectin: 2, none: 1 };
    expect(await fibre(one)).toEqual({ day: want, choice: want });
    expect((await fibre()).day).toEqual(want);
    const two = await brand("Due");
    await setEstimate(db, a, two, "fibre_pectin", "1");
    expect((await fibre()).day).toEqual({ pectin: 1.5, none: 1.5 });
    // one of the two from a source: the mean is a share again
    await setEstimate(db, a, two, "fibre_pectin", "1", USDA);
    expect((await fibre()).day).toEqual({ pectin: 3 });
  });
});
