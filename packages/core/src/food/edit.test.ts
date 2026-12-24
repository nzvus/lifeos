import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act } from "../verbs";
import {
  checkFood,
  createFood,
  createProduct,
  createProductFrom,
  setEstimate,
  readFoodByBarcode,
} from "./edit";
import { readEstimateSources, readFoodChoices, readFoodEstimates } from "./catalog";

describe("a food's editor", () => {
  it("checks the name and the values per 100", () => {
    expect(checkFood(" Avena ", { kcal: "372", protein: "13,5", fat: "" })).toEqual({
      ok: true,
      name: "Avena",
      values: { kcal: "372", protein: "13.5" },
    });
    expect(checkFood("", { kcal: "1000", nova: "5", salt: "x" })).toEqual({
      ok: false,
      name: "empty",
      at: { kcal: "too_much", nova: "nova", salt: "number" },
    });
  });

  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  let oats: string;
  /** The page's choices, as every reader of a food's values takes them (ADR-0068). */
  const mine = () => readFoodChoices(db, a, "2026-10-17");
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    [{ id: oats }] = (await db
      .insert(s.catalogItems)
      .values([
        { userId: a.id, catalog: "food", name: "Avena" },
        { userId: a.id, catalog: "food", name: "Riso" },
      ])
      .returning({ id: s.catalogItems.id })) as [{ id: string }];
    await db.insert(s.catalogValues).values([
      { userId: a.id, itemId: oats, field: "kcal", num: "372", source: "CIQUAL" },
      { userId: a.id, itemId: oats, field: "fat", num: "7", source: "CIQUAL" },
    ]);
  });
  afterAll(() => close());

  it("creates a food with its unit and values, unless the name is taken", async () => {
    expect(await createFood(db, a, "RISO", "g", {})).toBe("taken");
    const made = await createFood(db, a, "Kefir", "ml", { kcal: "41", protein: "3.5" });
    const choices = await readFoodChoices(db, a, "2026-10-17");
    const k = choices.find((c) => typeof made === "object" && c.foodId === made.id);
    expect(k).toMatchObject({
      name: "Kefir",
      unit: "ml",
      per100: { kcal: "41.0000", protein: "3.5000" },
    });
  });

  it("adds a product under a food, its label's values over the food's", async () => {
    const made = await createProduct(db, a, oats, "Lidl", { protein: "14" });
    expect(made).not.toBe("taken");
    expect(await createProduct(db, a, oats, "lidl", {})).toBe("taken");
    expect(await createProduct(db, b, oats, "Coop", {})).toBe("gone");
    const p = (await readFoodChoices(db, a, "2026-10-17")).find(
      (c) => c.brand === "Lidl",
    );
    expect(p).toMatchObject({
      foodId: oats,
      per100: { kcal: "372.0000", protein: "14.0000" },
    });
  });

  it("«+» on the marche starts from the most used one's label (his §197)", async () => {
    const from = await createProduct(db, a, oats, "Quaker", { protein: "13" });
    if (typeof from !== "object") throw new Error("not made");
    expect(await createProductFrom(db, a, oats, "Esselunga", from.id)).not.toBe("taken");
    expect(await createProductFrom(db, a, oats, "esselunga", from.id)).toBe("taken");
    // another owner's product is never copied
    expect(await createProductFrom(db, b, oats, "Conad", from.id)).toBe("gone");
    const p = (await readFoodChoices(db, a, "2026-10-17")).find(
      (c) => c.brand === "Esselunga",
    );
    expect(p).toMatchObject({ foodId: oats, per100: { protein: "13.0000" } });
  });

  it("a copied marca keeps each value's own source; one typed over is typed (W-201)", async () => {
    const from = await createProduct(
      db,
      a,
      oats,
      "Alce",
      { kcal: "370", salt: "0.02", fibre: "9" },
      { salt: { source: "Open Food Facts 4335619031630", confidence: "0.8" } },
    );
    if (typeof from !== "object") throw new Error("not made");
    await db.insert(s.catalogValues).values({
      userId: a.id,
      itemId: from.id,
      field: "sugars",
      num: "1",
      source: "v1",
      confidence: "0.5",
    });
    const copy = await createProductFrom(db, a, oats, "Alce due", from.id);
    if (typeof copy !== "object") throw new Error("not made");
    const sources = async () =>
      Object.fromEntries(
        (
          await db
            .select()
            .from(s.catalogValues)
            .where(eq(s.catalogValues.itemId, copy.id))
        ).map((v) => [v.field, [Number(v.num), v.source, Number(v.confidence)]]),
      );
    expect(await sources()).toEqual({
      kcal: [370, "typed", 1],
      fibre: [9, "typed", 1],
      salt: [0.02, "Open Food Facts 4335619031630", 0.8],
      sugars: [1, "v1", 0.5],
    });
    await act(db, a, "edit", "product", copy.id, { values: { salt: 0.03 } });
    expect((await sources())["salt"]).toEqual([0.03, "typed", 1]);
  });

  it("a micro typed on a marca stays on it, as yours; «Annulla» puts it back (his §224)", async () => {
    const m = await createProduct(db, a, oats, "Conad", {});
    if (typeof m !== "object") throw new Error("not made");
    const before = await setEstimate(db, a, m.id, "vitD", "1.5");
    expect(before).toEqual({ num: null, source: null, confidence: null });
    expect(
      (await readFoodEstimates(db, a, [m.id], await mine())).get(m.id)?.["vitD"],
    ).toBe("1.5000");
    expect(
      (await readEstimateSources(db, a, [m.id], await mine())).get(m.id)?.["vitD"],
    ).toBe("typed");
    // the food stores none of its own, and reads its brands's (ADR-0068, W-188)
    expect(
      (await readFoodEstimates(db, a, [oats], await mine())).get(oats)?.["vitD"],
    ).toBe("1.5000");
    expect(
      (await readEstimateSources(db, a, [oats], await mine())).get(oats)?.["vitD"],
    ).toBe("typed");
    expect(await setEstimate(db, a, m.id, "kcal", "1")).toBe("field");
    // sodium follows the salt: no copy stored, its removal passes (Q-550 (a))
    expect(await setEstimate(db, a, m.id, "na", "120")).toBe("field");
    expect(await setEstimate(db, a, m.id, "na", null)).toEqual({
      num: null,
      source: null,
      confidence: null,
    });
    expect(await setEstimate(db, b, m.id, "vitD", "1")).toBe("gone");
    await setEstimate(db, a, m.id, "vitD", null);
    expect(
      (await readFoodEstimates(db, a, [m.id], await mine())).get(m.id)?.["vitD"],
    ).toBeUndefined();
    expect(
      (await readFoodEstimates(db, a, [oats], await mine())).get(oats)?.["vitD"],
    ).toBeUndefined();
  });

  it("a cibo's own factor per stato (Q-336 (a)): on the cibo only, % kept in range", async () => {
    expect(await setEstimate(db, a, oats, "stato.lessato.vitC", "60")).toEqual({
      num: null,
      source: null,
      confidence: null,
    });
    expect(
      (await readFoodEstimates(db, a, [oats], await mine())).get(oats)?.[
        "stato.lessato.vitC"
      ],
    ).toBe("60.0000");
    // the food's name rides with its estimates, for a study's own factors (Q-449 (a))
    expect(
      (await readFoodEstimates(db, a, [oats], await mine())).get(oats)?.["@name"],
    ).toBeTruthy();
    const m = await createProduct(db, a, oats, "Coop", {});
    if (typeof m !== "object") throw new Error("not made");
    // a brand's preps are its food's
    expect(await setEstimate(db, a, m.id, "stato.lessato.vitC", "60")).toBe("gone");
    expect(await setEstimate(db, a, oats, "stato.lessato.vitC", "0")).toBe("field");
    expect(await setEstimate(db, a, oats, "stato.lessato.kcal", "50")).toBe("field");
  });

  it("keeps the barcode a food came from, and finds it again (the owner's only)", async () => {
    const made = await createFood(
      db,
      a,
      "Arrabbiata · Barilla",
      "g",
      { kcal: "60" },
      "8076809513388",
    );
    expect(made).not.toBe("taken");
    expect(await readFoodByBarcode(db, a, "8076809513388")).toBe(
      (made as { id: string }).id,
    );
    expect(await readFoodByBarcode(db, b, "8076809513388")).toBeNull();
    expect(await readFoodByBarcode(db, a, "96385074")).toBeNull();
  });
});
