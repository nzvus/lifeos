import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import * as estimate from "../entries/estimate";
import { macroKinds, type KindLine } from "./kinds";
import { logThing } from "../things/log";
import { act, undo } from "../verbs";
import { readFoodChoices, readFoodEstimates, readRecipeChoices } from "./catalog";
import type { RecipeChoice } from "./choices";
import { entryCost } from "./cost";
import { foodOf } from "./day";
import { createFood, setEstimate } from "./edit";
import { addParent, setParentK } from "./kin";
import { dayMicros } from "./micros";
import { createEstimateRecipe, createRecipe, setRecipeFood } from "./recipes";
import { GRAMS_FIELD, lineGrams } from "./meal-estimate";
import { toLibrary } from "./to-library";
import { lineTotals } from "./totals";
import { createWay } from "./way-verbs";

// W-56, W-55: a stima is a pasto with no ingredienti. Every field a cibo has, its price and its
// micros too; made, renamed and logged from the Elenco; a line × k of another pasto (MOD-23).
// Every name and number here is invented.

const DAY = "2026-12-15";
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-15T12:00:00Z");
const BURGER = {
  kcal: "900",
  protein: "40",
  carbs: "80",
  fat: "45",
  salt: "3",
  cents: "850",
  vitC: "12",
  fe: "4",
  protein_high: "30",
  protein_low: "10",
};

describe("a stima (W-56, W-55, FD-92)", () => {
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
    a = ownerFromVerifiedSession(await createTestUser(db as never, `s${n++}@x.test`));
    const f = await createFood(db, a, "Riso", "g", {
      kcal: "350",
      protein: "8",
      fat: "1",
    });
    rice = (f as { id: string }).id;
    await setEstimate(db, a, rice, "fe", "1");
  });

  const saved = (totals: Record<string, string> = BURGER, name = "Panino fuori") =>
    createEstimateRecipe(db, a, name, totals as never);
  const recipes = async () =>
    readRecipeChoices(db, a, DAY, await readFoodChoices(db, a, DAY), undefined, true);
  const one = async (id: string): Promise<RecipeChoice> =>
    (await recipes()).find((r) => r.recipeId === id)!;
  const log = async (id: string) => {
    const choices = await readFoodChoices(db, a, DAY);
    const r = await logThing(
      db,
      a,
      { key: "item:" + id, day: DAY, minute: 700 },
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
  const linesOf = async (entryId: string) => {
    const lines = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, entryId))
      .orderBy(s.entryLines.position);
    return Promise.all(
      lines.map(async (l) => ({
        ...l,
        values: Object.fromEntries(
          (
            await db
              .select()
              .from(s.entryLineValues)
              .where(eq(s.entryLineValues.lineId, l.id))
          ).map((v) => [v.field, String(Number(v.num))]),
        ),
      })),
    );
  };
  /** What a day reads of the voce's micros. */
  const microsIn = async (entryId: string) => {
    const lines = await linesOf(entryId);
    const ids = lines.flatMap((l) => (l.itemId ? [l.itemId] : []));
    const est = await readFoodEstimates(db, a, ids, await readFoodChoices(db, a, DAY));
    return dayMicros([foodOf({ status: "done", values: {}, lines }, est)]);
  };
  const row = async (itemId: string, field: string) =>
    (
      await db
        .select()
        .from(s.catalogValues)
        .where(and(eq(s.catalogValues.itemId, itemId), eq(s.catalogValues.field, field)))
    )[0];

  it("1 its title: changed in the Elenco (PAT-13)", async () => {
    const id = await saved();
    expect((await act(db, a, "edit", "recipe", id, { name: "Panino del bar" })).ok).toBe(
      true,
    );
    expect((await one(id)).name).toBe("Panino del bar");
  });

  it("2 its title: changed on the timeline, with «Annulla»", async () => {
    const e = await log(await saved());
    const into: never[] = [];
    expect(await estimate.setEstimateName(db, a, e, "  Panino   grande ", into)).toBe(
      "Panino fuori",
    );
    expect((await linesOf(e))[0]!.name).toBe("Panino grande");
    expect(await estimate.setEstimateName(db, a, e, " ")).toBeUndefined();
    expect((await undo(db, a, into)).ok).toBe(true);
    expect((await linesOf(e))[0]!.name).toBe("Panino fuori");
  });

  it("3 saved with its limits, kinds, micros and price; each typed, at an estimate's confidence (MOD-12)", async () => {
    const id = await saved();
    expect(
      Object.fromEntries(
        Object.entries((await one(id)).estimate!).map(([f, v]) => [f, String(Number(v))]),
      ),
    ).toEqual(BURGER);
    expect(await row(id, "vitC")).toMatchObject({ source: "typed", confidence: "0.60" });
  });

  it("4 each value typed in the Elenco: limits, kinds, micros, price; a source kept; bounds held", async () => {
    const id = await saved({ kcal: "500" });
    for (const [f, v] of Object.entries({ ...BURGER, saturatedFat: "15" }))
      expect(await setEstimate(db, a, id, f, v), f).toMatchObject({});
    for (const f of ["salt", "saturatedFat", "vitC", "protein_high", "cents"])
      expect(await row(id, f), f).toMatchObject({ source: "typed", confidence: "0.60" });
    await setEstimate(db, a, id, "fe", "5", { source: "chatbot", confidence: "0.40" });
    expect(await row(id, "fe")).toMatchObject({ source: "chatbot", confidence: "0.40" });
    expect(await setEstimate(db, a, id, "kcal", "20000")).toBe("field");
    expect(await setEstimate(db, a, id, "dose", "3")).toBe("field");
    expect(await setEstimate(db, a, id, "na", "3")).toBe("field");
    // a pasto of cibi has no totals of its own to type (totals = parts)
    const meal = await createRecipe(db, a, "Riso solo", []);
    expect(await setEstimate(db, a, meal, "kcal", "100")).toBe("gone");
  });

  it("5 logged from the Elenco: its micros and its price in the voce's snapshot, the day counts them (FD-07)", async () => {
    const id = await saved();
    const e = await log(id);
    const lines = await linesOf(e);
    expect(lines[0]!.values).toEqual(BURGER);
    expect(entryCost(lines).cents.toNumber()).toBe(850);
    expect(await microsIn(e)).toMatchObject({ vitC: 12, fe: 4, na: 1200 });
    // changed later in the Elenco, the day it was eaten does not move (ADR-0007)
    await setEstimate(db, a, id, "vitC", "90");
    expect((await microsIn(e)).vitC).toBe(12);
  });

  it("6 each value typed on the timeline too, then «Nell'Elenco» carries them all", async () => {
    const e = await log(await saved({ kcal: "500" }));
    for (const [f, v] of [
      ["cents", 700],
      ["vitC", 20],
      ["fat_mufa", 9],
      ["b12", 0.0125],
    ] as const)
      expect(await estimate.setEstimateNum(db, a, e, f, v), f).toBeNull();
    expect((await linesOf(e))[0]!.values).toMatchObject({
      cents: "700",
      vitC: "20",
      fat_mufa: "9",
      b12: "0.0125",
    });
    const r = await toLibrary(db, a, e);
    expect(r).toMatchObject({ ok: true, did: "updated" });
    if (!r.ok) return;
    expect((await one(r.itemId)).estimate).toMatchObject({
      cents: "700.0000",
      vitC: "20.0000",
    });
    expect(await toLibrary(db, a, e)).toMatchObject({ did: "same" });
  });

  it("6b its weight typed on the day: no total moves, kept with it, logged again; taken away it is not known (W-56)", async () => {
    const id = await saved({ kcal: "500" });
    const e = await log(id);
    expect(await estimate.setEstimateNum(db, a, e, GRAMS_FIELD, 220)).toBeNull();
    const [l] = await linesOf(e);
    expect(l).toMatchObject({
      quantity: "100.00",
      values: { kcal: "500", grams: "220" },
    });
    expect(lineGrams(l!, "typed")).toBe(220);
    expect(await toLibrary(db, a, e)).toMatchObject({ did: "updated", itemId: id });
    expect((await one(id)).estimate).toMatchObject({ grams: "220.0000" });
    expect((await linesOf(await log(id)))[0]!.values["grams"]).toBe("220");
    expect(await estimate.setEstimateNum(db, a, e, GRAMS_FIELD, 0)).toBeUndefined();
    expect(await estimate.setEstimateNum(db, a, e, GRAMS_FIELD, null)).toBe(220);
    expect(lineGrams((await linesOf(e))[0]!, "typed")).toBeNull();
  });

  it("6c a quantity is a weight only on an entry of the import, and kept as one", async () => {
    const line = { quantity: "250", values: {} };
    expect(lineGrams(line, "import")).toBe(250);
    expect(lineGrams(line, "typed")).toBeNull();
    expect(lineGrams({ ...line, quantity: "100" }, "import")).toBeNull();
    const e = await log(await saved({ kcal: "500" }, "Panino vecchio"));
    await db.update(s.entries).set({ source: "import" }).where(eq(s.entries.id, e));
    await db
      .update(s.entryLines)
      .set({ quantity: "250" })
      .where(eq(s.entryLines.entryId, e));
    const r = await toLibrary(db, a, e);
    if (!r.ok) throw new Error(r.refused);
    expect((await one(r.itemId)).estimate).toMatchObject({ grams: "250.0000" });
    expect(await toLibrary(db, a, e)).toMatchObject({ did: "same" });
  });

  it("7 «Nell'Elenco» changes only what changed: the other values keep their source (W-201)", async () => {
    const id = await saved({ kcal: "500", protein: "20" });
    await setEstimate(db, a, id, "protein", "20", {
      source: "chatbot",
      confidence: "0.40",
    });
    const e = await log(id);
    await estimate.setEstimateNum(db, a, e, "kcal", 600);
    expect(await toLibrary(db, a, e)).toMatchObject({ did: "updated" });
    expect(await row(id, "protein")).toMatchObject({
      source: "chatbot",
      confidence: "0.40",
    });
    expect(Number((await row(id, "kcal"))!.num)).toBe(600);
  });

  const withMealEstimate = async (k = 2) => {
    const mealEstimate = await saved();
    const meal = await createRecipe(db, a, "Riso e panino", []);
    await setRecipeFood(db, a, meal, rice, 100);
    expect(await addParent(db, a, meal, mealEstimate)).toBe(true);
    if (k !== 1) expect(await setParentK(db, a, meal, mealEstimate, k)).toBe(true);
    return { mealEstimate, meal };
  };

  it("8 a line × k of another pasto: logged, its totals sum with the cibi's, unknown stays unknown (MOD-23, FD-06)", async () => {
    const { meal, mealEstimate } = await withMealEstimate(1.5);
    expect((await one(meal)).parents).toEqual([{ id: mealEstimate, k: 1.5 }]);
    const e = await log(meal);
    const lines = await linesOf(e);
    expect(lines).toHaveLength(2);
    const t = lineTotals(lines);
    expect(Number(t["kcal"])).toBe(350 + 1.5 * 900);
    expect(Number(t["protein"])).toBe(8 + 1.5 * 40);
    expect(entryCost(lines).cents.toNumber()).toBe(1275);
    expect(await microsIn(e)).toMatchObject({ vitC: 18, fe: 7 });
    // the rice has no salt, the stima no fibre: absent, never 0
    expect(lines.find((l) => l.itemId)!.values).not.toHaveProperty("salt");
    expect(lines.find((l) => !l.itemId)!.values).not.toHaveProperty("fibre");
    expect(t).not.toHaveProperty("fibre");
  });

  it("9 a pasto holding one, logged and put back: the same, and still held", async () => {
    const { meal, mealEstimate } = await withMealEstimate(2);
    const e = await log(meal);
    expect(await toLibrary(db, a, e)).toMatchObject({ ok: true, did: "same" });
    const [r] = await db
      .select()
      .from(s.entryLines)
      .where(and(eq(s.entryLines.entryId, e), eq(s.entryLines.itemId, rice)));
    await db
      .update(s.entryLines)
      .set({ quantity: "120" })
      .where(eq(s.entryLines.id, r!.id));
    expect(await toLibrary(db, a, e)).toMatchObject({ ok: true, did: "updated" });
    const m = await one(meal);
    expect(m.parents).toEqual([{ id: mealEstimate, k: 2 }]);
    expect(m.parts.find((p) => p.key === rice)!.quantity).toBe("120.00");
  });

  it("10 held, it is not let go for nothing: archived it still counts, deleted is refused (MOD-23)", async () => {
    const { meal, mealEstimate } = await withMealEstimate(1);
    expect(await act(db, a, "delete", "recipe", mealEstimate, {})).toMatchObject({
      ok: false,
      refused: "in_use",
    });
    expect((await act(db, a, "archive", "recipe", mealEstimate, {})).ok).toBe(true);
    const e = await log(meal);
    expect(Number(lineTotals(await linesOf(e))["kcal"])).toBe(1250);
    expect(await act(db, a, "delete", "recipe", mealEstimate, {})).toMatchObject({
      ok: false,
    });
    // nothing is put inside a stima: it has no ingredienti
    const other = await saved({ kcal: "100" }, "Dolce");
    expect(await addParent(db, a, other, meal)).toBe(false);
    expect(await setRecipeFood(db, a, other, rice, 50)).toBe(false);
  });

  it("11 a ricetta copied from a stima takes every value of it (MOD-21)", async () => {
    const id = await saved();
    const w = (await createWay(db, a, id, "Doppio", id)) as { id: string };
    expect(await row(w.id, "vitC")).toMatchObject({ confidence: "0.60" });
    expect(Number((await row(w.id, "cents"))!.num)).toBe(850);
  });

  it("12 a cibo is logged from the Elenco by its id", async () => {
    expect((await linesOf(await log(rice)))[0]).toMatchObject({
      itemId: rice,
      quantity: "100.00",
    });
  });

  it("13 an old stima, its 8 totals: read, logged and counted as before", async () => {
    const old = {
      kcal: "650",
      protein: "30",
      carbs: "60",
      sugars: "8",
      fat: "25",
      saturatedFat: "9",
      fibre: "5",
      salt: "2",
    };
    const e = await log(await saved(old));
    const lines = await linesOf(e);
    expect(lines[0]!.values).toEqual(old);
    expect(await microsIn(e)).toEqual({ na: 800 });
    expect(entryCost(lines).missing).toEqual(["Panino fuori"]);
  });

  it("14 a kind typed is its own grams, the rest unsplit; a cibo's kinds stay shares", () => {
    const values = { carbs: "70", carbs_free: "5" };
    const split = (l: KindLine) => macroKinds([l]).carbs;
    expect(split({ quantity: "100", values, estimates: { carbs_free: "5" } })).toEqual({
      free: 5,
      none: 65,
    });
    expect(
      split({
        quantity: "100",
        values: { carbs: "70" },
        estimates: { carbs_free: "5" },
      }),
    ).toEqual({ free: 70 });
  });
});
