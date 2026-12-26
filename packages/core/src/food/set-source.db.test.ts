// Where a number comes from, said on its tile (MOD-12, PAT-13; the user's 26 Dec): the source
// alone moves, in the Elenco and on the day; never another person's. Invented numbers.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { setEstimateNum } from "../entries/estimate";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { logEstimate } from "../things/log";
import { act } from "../verbs";
import type { Verb } from "../verbs/door";
import { ownerTables, seeded, undoLoop } from "../verbs/property";
import { readFoodChoices, readFoodEstimates } from "./catalog";
import { createFood, createProduct, setEstimate } from "./edit";
import { macroKinds } from "./kinds";
import { createEstimateRecipe } from "./recipes";
import { setSource, setSourceVerb } from "./set-source";
import { SOURCES } from "./source";

const DAY = "2026-12-15";
const ctx = {
  clock: { timeZone: "Europe/Rome", boundaryMin: 240 },
  now: new Date("2026-12-15T12:00:00Z"),
  today: DAY,
};

describe("setSource (MOD-12)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let food: string;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  const made = async (r: Promise<unknown>) => ((await r) as { id: string }).id;
  beforeEach(async () => {
    a = ownerFromVerifiedSession(await createTestUser(db as never, `sa${n}@x.test`));
    b = ownerFromVerifiedSession(await createTestUser(db as never, `sb${n++}@x.test`));
    food = await made(createFood(db, a, "Mela", "g", { kcal: "52", fibre: "3" }));
  });

  const row = async (id: string, field: string) =>
    (
      await db
        .select({
          num: s.catalogValues.num,
          source: s.catalogValues.source,
          sure: s.catalogValues.confidence,
        })
        .from(s.catalogValues)
        .where(and(eq(s.catalogValues.itemId, id), eq(s.catalogValues.field, field)))
    )[0];
  const rough = async () => {
    const r = (await logEstimate(
      db,
      a,
      { name: "Panino", day: DAY, minute: null },
      ctx as never,
    )) as { id: string };
    await setEstimateNum(db, a, r.id, "kcal", 500);
    return r.id;
  };
  const onDay = () =>
    db
      .select({
        field: s.entryLineValues.field,
        num: s.entryLineValues.num,
        source: s.entryLineValues.source,
      })
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.userId, a.id));

  it("an ingrediente's, a marca's, a typed pasto's: the source alone moves", async () => {
    const brand = await made(createProduct(db, a, food, "Uno", { kcal: "50" } as never));
    const meal = await createEstimateRecipe(db, a, "Pizza", { kcal: "900" } as never);
    for (const id of [food, brand, meal]) {
      const was = (await row(id, "kcal"))!;
      expect(await setSource(db, a, "item", id, "kcal", "label")).toBe(true);
      expect(await row(id, "kcal")).toEqual({ ...was, source: "label" });
    }
  });

  // the Elenco's is undone with the catalog's verbs (`catalog-inputs.ts`)
  it("undone on the day, every table as it was (PAT-21)", async () => {
    const id = await rough();
    const r = seeded(26);
    const verb = setSourceVerb as unknown as Verb<unknown, unknown>;
    const input = () => ({
      of: "entry",
      id,
      field: r.pick(["kcal", "kcal", "protein"]),
      source: r.pick(SOURCES),
    });
    await undoLoop({ db, a, b }, [verb], verb, r, input);
  });

  it("a table's name stays when it is said to be a table", async () => {
    await setEstimate(db, a, food, "fe", "1", { source: "ciqual", confidence: "0.8" });
    expect(await setSource(db, a, "item", food, "fe", "table")).toBe(true);
    expect((await row(food, "fe"))!.source).toBe("ciqual");
    await setSource(db, a, "item", food, "fe", "estimate");
    expect(await row(food, "fe")).toMatchObject({ source: "estimate", num: "1.0000" });
  });

  it("typed again by hand, it says none", async () => {
    await setEstimate(db, a, food, "fe", "1");
    await setSource(db, a, "item", food, "fe", "label");
    await setSource(db, a, "item", food, "kcal", "label");
    await setEstimate(db, a, food, "fe", "2");
    await act(db, a, "edit", "food", food, { values: { kcal: 60 } });
    expect((await row(food, "fe"))!.source).toBe("typed");
    expect((await row(food, "kcal"))!.source).toBe("typed");
  });

  it("a kind typed by hand keeps its grams, whatever it is said to come from (Q-689 (a))", async () => {
    await setEstimate(db, a, food, "fibre_pectin", "2");
    const fibre = async () => {
      const choices = await readFoodChoices(db, a, DAY);
      const day = (await readFoodEstimates(db, a, [food], choices)).get(food);
      const list = choices.find((c) => c.foodId === food)!.estimates;
      return [day, list].map(
        (estimates) =>
          macroKinds([
            {
              quantity: "100",
              values: { fibre: "3" },
              ...(estimates ? { estimates } : {}),
            },
          ]).fibre,
      );
    };
    const was = await fibre();
    expect(was[0]).toEqual({ pectin: 2, none: 1 });
    for (const to of ["label", "table", "estimate"] as const) {
      await setSource(db, a, "item", food, "fibre_pectin", to);
      expect(await fibre()).toEqual(was);
    }
    // … a marca's too, and its ingrediente's mean
    const brand = await made(createProduct(db, a, food, "Uno", { fibre: "3" } as never));
    await setEstimate(db, a, brand, "fibre_pectin", "2");
    const both = await fibre();
    await setSource(db, a, "item", brand, "fibre_pectin", "label");
    expect(await fibre()).toEqual(both);
  });

  it("a rough food's on the day; typed again, it says none", async () => {
    const id = await rough();
    const [was] = await onDay();
    expect(await setSource(db, a, "entry", id, "kcal", "table")).toBe(true);
    expect(await onDay()).toEqual([{ ...was, source: "table" }]);
    await setEstimateNum(db, a, id, "kcal", 510);
    expect((await onDay())[0]!.source).toBeNull();
  });

  it("refused where there is no number of its own, and to another person", async () => {
    const id = await rough();
    expect(await setSource(db, a, "item", food, "fe", "label")).toBe(false);
    expect(await setSource(db, a, "entry", id, "protein", "label")).toBe(false);
    const before = await ownerTables(db, a);
    expect(await setSource(db, b, "item", food, "kcal", "label")).toBe(false);
    expect(await setSource(db, b, "entry", id, "kcal", "label")).toBe(false);
    expect(await ownerTables(db, a)).toEqual(before);
  });
});
