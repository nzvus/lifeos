// «Tipo» (W-56, FD-92): a typed pasto to an ingrediente and back, on made-up foods. What was logged
// keeps its totals, its micros and its kinds; the pasti holding it keep theirs; one «Annulla» puts
// all back; what would be lost refuses it.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readDays } from "../day/read";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { setEstimateNum } from "../entries/estimate";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { logThing } from "../things/log";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { readFoodChoices, readFoodEstimates, readRecipeChoices } from "./catalog";
import { createFood, createProduct, setEstimate } from "./edit";
import { addParent, setParentK } from "./kin";
import { lineEstimates, macroKinds } from "./kinds";
import { dayMicros } from "./micros";
import { createEstimateRecipe, createRecipe, setRecipeFood } from "./recipes";
import { toLibrary } from "./to-library";
import { lineTotals } from "./totals";
import { scaled, turnFood, turnFoodVerb } from "./turn";
import { createWay } from "./way-verbs";

const DAY = "2026-12-15";
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-15T12:00:00Z");
const PANINO = {
  kcal: "620",
  protein: "31",
  carbs: "70",
  fat: "24.5",
  fibre: "5",
  salt: "2.3",
  cents: "850",
  vitC: "12",
  fe: "4.1",
  protein_high: "20",
  grams: "330",
};

describe("«Tipo» (W-56, FD-92)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let rice: string;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  beforeEach(async () => {
    a = ownerFromVerifiedSession(await createTestUser(db as never, `t${n++}@x.test`));
    rice = await food("Riso", { kcal: "350", protein: "8", fat: "1" });
  });

  const food = async (name: string, values: Record<string, string>) =>
    ((await createFood(db, a, name, "g", values)) as { id: string }).id;
  const saved = (name = "Panino", totals: Record<string, string> = PANINO) =>
    createEstimateRecipe(db, a, name, totals);
  const recipes = async () =>
    readRecipeChoices(db, a, DAY, await readFoodChoices(db, a, DAY), undefined, true);
  const log = async (id: string, amount?: number) => {
    const choices = await readFoodChoices(db, a, DAY);
    const r = await logThing(
      db,
      a,
      { key: "item:" + id, day: DAY, minute: 700, ...(amount ? { amount } : {}) },
      {
        clock,
        now,
        today: DAY,
        choices,
        recipes: await readRecipeChoices(db, a, DAY, choices),
      },
    );
    if (!r.ok) throw new Error(r.refused);
    return r.id;
  };
  /** Each voce of the day as its numbers read: totals, micros, kinds. */
  const days = async () => {
    const [d] = await readDays(db, a, DAY, DAY);
    const est = await readFoodEstimates(
      db,
      a,
      d!.lines.flatMap((l) => (l.itemId ? [l.itemId] : [])),
      await readFoodChoices(db, a, DAY),
    );
    return d!.entries.map((e) => {
      const lines = d!.lines
        .filter((l) => l.entryId === e.id)
        .map((l) => {
          const values = Object.fromEntries(
            d!.lineValues.filter((v) => v.lineId === l.id).map((v) => [v.field, v.num]),
          );
          const estimates = lineEstimates({ ...l, values }, est);
          return { quantity: l.quantity, values, ...(estimates ? { estimates } : {}) };
        });
      const near = (o: Record<string, unknown>) =>
        Object.fromEntries(
          Object.entries(o).map(([k, v]) => [
            k,
            // sodium is the salt × 400: whole mg
            Number(Number(v).toFixed(k === "na" ? 0 : 2)),
          ]),
        );
      return {
        id: e.id,
        totals: near(lineTotals(lines)),
        micros: near(dayMicros([{ servings: null, lines }]) as never),
        kinds: Object.values(macroKinds(lines)).map(near),
      };
    });
  };
  const rowsNow = () => ownerTables(db, a);
  const line = async (entryId: string) =>
    (await db.select().from(s.entryLines).where(eq(s.entryLines.entryId, entryId)))[0]!;
  const entry = async (id: string) =>
    (await db.select().from(s.entries).where(eq(s.entries.id, id)))[0]!;

  it("1 there and back: the same numbers, uses and holders; no day moves", async () => {
    const id = await saved();
    const meal = await createRecipe(db, a, "Riso e panino", []);
    await setRecipeFood(db, a, meal, rice, 100);
    await addParent(db, a, meal, id);
    await setParentK(db, a, meal, id, 1.5);
    const alone = await log(id);
    const typed = await log(id);
    // one day's own numbers: the vitamins it says are not the kept pasto's
    await setEstimateNum(db, a, typed, "vitC", 90);
    await setEstimateNum(db, a, typed, "kcal", 700);
    const held = await log(meal);
    const before = await days();
    const read = async () => (await recipes()).map((r) => ({ ...r, life: null }));
    const kept = await read();
    const mealKcal = async () => {
      const m = (await recipes()).find((r) => r.recipeId === meal)!;
      const f = (await readFoodChoices(db, a, DAY)).find((x) => x.foodId === id);
      return m.parts
        .filter((p) => p.key !== rice)
        .map(
          (p) =>
            (Number(p.quantity) * Number((p.mealEstimate ?? f)!.per100["kcal"])) / 100,
        );
    };
    expect(await mealKcal()).toEqual([930]);

    expect(await turnFood(db, a, id, "food")).toEqual({ ok: true });
    const f = (await readFoodChoices(db, a, DAY)).find((x) => x.foodId === id)!;
    expect(f).toMatchObject({ name: "Panino", unit: "g", set: 330, uses: 3 });
    expect(Number(f.per100["kcal"])).toBeCloseTo(620 / 3.3, 3);
    expect(await line(alone)).toMatchObject({ itemId: id, quantity: "330.00" });
    expect((await entry(alone)).itemId).toBeNull();
    expect(await days()).toEqual(before);
    expect((await mealKcal())[0]).toBeCloseTo(930, 1);
    // its line in the pasto's voce is the pasto's: nothing to keep again
    expect(await toLibrary(db, a, held)).toMatchObject({ ok: true, did: "same" });

    expect(await turnFood(db, a, id, "recipe")).toEqual({ ok: true });
    expect(await days()).toEqual(before);
    expect(await read()).toEqual(kept);
    expect((await entry(alone)).itemId).toBe(id);
    expect(await line(alone)).toMatchObject({ itemId: null, quantity: "100.00" });
    expect(await toLibrary(db, a, alone)).toMatchObject({ did: "same" });
    expect(await toLibrary(db, a, held)).toMatchObject({ did: "same" });
  });

  it("2 logged as an ingrediente, then a pasto again: its numbers and micros stay; NOVA and «Gruppo» come back", async () => {
    const id = await saved();
    await turnFood(db, a, id, "food");
    await setEstimate(db, a, id, "vitD", "3");
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: id, field: "nova", num: "4" },
      { userId: a.id, itemId: id, field: "group", text: "grain" },
    ]);
    const whole = await log(id);
    const some = await log(id, 100);
    // still guessed by eye: the energy trusts it no more than the pasto
    expect((await entry(whole)).confidence).toBe("0.60");
    const before = await days();
    expect(before.map((d) => d.totals["kcal"])).toContain(620);
    expect(await turnFood(db, a, id, "recipe")).toEqual({ ok: true });
    expect((await days()).map((d) => [d.totals["kcal"], d.micros, d.kinds])).toEqual(
      before.map((d) => [d.totals["kcal"], d.micros, d.kinds]),
    );
    // of its whole weight it is that pasto's; 100 g of it a rough food of its own
    expect((await entry(whole)).itemId).toBe(id);
    expect((await entry(some)).itemId).toBeNull();
    await turnFood(db, a, id, "food");
    const f = (await readFoodChoices(db, a, DAY)).find((x) => x.foodId === id)!;
    expect(f.per100["nova"]).toBe("4.0000");
    expect(f.drawing).toMatchObject({ group: "grain" });
  });

  it("a kind typed by hand, then said from its label, is grams still: a pasto again (Q-689 (a))", async () => {
    const id = await saved();
    await turnFood(db, a, id, "food");
    await db
      .update(s.catalogValues)
      .set({ source: "typed:label" })
      .where(
        and(eq(s.catalogValues.itemId, id), eq(s.catalogValues.field, "protein_high")),
      );
    expect(await turnFood(db, a, id, "recipe")).toEqual({ ok: true });
  });

  it.each(["food", "recipe"] as const)(
    "3 one «Annulla» puts all back: to %s",
    async (to) => {
      const id = await saved();
      await log(id);
      if (to === "recipe") await turnFood(db, a, id, "food");
      const before = await rowsNow();
      const r = await run(db, a, turnFoodVerb, { id, to });
      if (!r.ok) throw new Error(r.refused);
      expect(await rowsNow()).not.toEqual(before);
      await revert(db, a, r.changes);
      expect(await rowsNow()).toEqual(before);
    },
  );

  it("4 refused, nothing written, where something would be lost or cannot be", async () => {
    const refused = async (id: string, to: "food" | "recipe", why: object) => {
      const before = await rowsNow();
      expect(await turnFood(db, a, id, to)).toMatchObject({ ok: false, ...why });
      expect(await rowsNow()).toEqual(before);
    };
    const { grams: _, ...bare } = PANINO;
    await refused(await saved("Senza peso", bare), "food", { refused: "weight" });
    const { fibre: _f, ...lacks } = PANINO;
    await refused(await saved("Senza fibre", lacks), "food", { refused: "unsaid" });
    // 620 kcal in 20 g: no food holds that
    await refused(await saved("Leggero", { ...PANINO, grams: "20" }), "food", {
      refused: "weight",
    });
    await refused(await saved("Riso"), "food", { refused: "taken" });
    await refused(rice, "recipe", { refused: "weight" });
    const twoWays = await saved("Pizza");
    await createWay(db, a, twoWays, "Doppia", twoWays);
    await refused(twoWays, "food", { refused: "ways" });

    const turned = async (name: string) => {
      const id = await saved(name);
      await turnFood(db, a, id, "food");
      return id;
    };
    const brand = await turned("Con marca");
    await createProduct(db, a, brand, "Bar", {});
    await refused(brand, "recipe", { refused: "brands" });
    const coffee = await turned("Con caffeina");
    await setEstimate(db, a, coffee, "caffeine", "40");
    await refused(coffee, "recipe", { refused: "values" });
    const inMeal = await turned("Dentro");
    const meal = await createRecipe(db, a, "Pranzo", []);
    await setRecipeFood(db, a, meal, inMeal, 100);
    await refused(inMeal, "recipe", { refused: "amount", name: "Pranzo" });
  });

  it("5 another person's is not there", async () => {
    const id = await saved();
    const b = ownerFromVerifiedSession(
      await createTestUser(db as never, `o${n++}@x.test`),
    );
    expect(await turnFood(db, b, id, "food")).toEqual({ ok: false, refused: "gone" });
    const [row] = await db
      .select()
      .from(s.catalogItems)
      .where(and(eq(s.catalogItems.id, id), eq(s.catalogItems.catalog, "recipe")));
    expect(row).toBeDefined();
  });

  it("6 every number typed with two decimals comes back, whatever the weight", () => {
    for (let g = 1; g <= 2000; g += 7)
      for (const v of [0, 0.01, 0.5, 2.3, 12.34, 99.99, 850, 999.99]) {
        expect(Number(scaled(scaled(v, 100 / g), g / 100)), `${v} in ${g} g`).toBe(v);
      }
  });
});
