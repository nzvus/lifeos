// W-56: a number of a line with no food keeps where it comes from, each time it is written again:
// logged from a saved pasto, set aside, «Tipo», «Nell'Elenco», «Ripeti», its form. One changed by
// hand is typed by eye and says none. Every name and number is made up.
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { createFood } from "../food/edit";
import { mealEstimateLine } from "../food/meal";
import { createEstimateRecipe } from "../food/recipes";
import { toLibrary } from "../food/to-library";
import { turnFood } from "../food/turn";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { keptLines, storedLines } from "../plans/repeat-lines";
import type { CheckedLine } from "./check";
import { setEstimateNum } from "./estimate";
import { addEntryLine, createEntry, removeEntryLine, updateEntry } from "./write";

const DAY = "2026-12-15";
const NUMS = {
  kcal: "620",
  protein: "31",
  carbs: "70",
  fat: "24.5",
  fibre: "5",
  vitC: "12",
  grams: "330",
};
const MEAL = {
  kind: "meal",
  day: DAY,
  status: "done" as const,
  startAt: null,
  endAt: null,
  note: "",
  confidence: "0.6",
  values: [{ field: "estimated", bool: true }],
};
const FROM = { kcal: "label", vitC: "USDA" };

describe("where a number comes from (W-56)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let n = 0;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
  });
  afterAll(() => close());
  beforeEach(async () => {
    a = ownerFromVerifiedSession(await createTestUser(db as never, `s${n++}@x.test`));
  });

  const line = (more: Partial<CheckedLine> = {}): CheckedLine => ({
    ...mealEstimateLine("Panino", NUMS),
    ...more,
  });
  const log = (l: CheckedLine, itemId: string | null = null) =>
    createEntry(db, a, { ...MEAL, lines: [l], itemId });
  /** The sources the entry's lines say, by field. */
  const said = async (id: string) => {
    const rows = await db
      .select({ field: s.entryLineValues.field, source: s.entryLineValues.source })
      .from(s.entryLineValues)
      .innerJoin(s.entryLines, eq(s.entryLines.id, s.entryLineValues.lineId))
      .where(eq(s.entryLines.entryId, id));
    expect(rows.length).toBeGreaterThan(0);
    return Object.fromEntries(
      rows.flatMap((r) => (r.source ? [[r.field, r.source]] : [])),
    );
  };
  const valuesOf = (itemId: string) =>
    db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, itemId));
  const kept = async (itemId: string) =>
    Object.fromEntries(
      (await valuesOf(itemId)).flatMap((r) =>
        r.source !== "typed" ? [[r.field, r.source]] : [],
      ),
    );
  /** A saved pasto with two numbers of a source. */
  const saved = async () => {
    const id = await createEstimateRecipe(db, a, "Panino", NUMS);
    for (const [field, source] of Object.entries(FROM))
      await db
        .update(s.catalogValues)
        .set({ source })
        .where(and(eq(s.catalogValues.itemId, id), eq(s.catalogValues.field, field)));
    return id;
  };

  it("logged from a saved pasto, a number still its own has its source; a changed one none", async () => {
    const id = await saved();
    expect(await said(await log(line(), id))).toEqual(FROM);
    const other = line({ per100: { ...NUMS, kcal: "600" } });
    expect(await said(await log(other, id))).toEqual({ vitC: "USDA" });
    // of no saved pasto: typed by eye
    expect(await said(await log(line()))).toEqual({});
  });

  it("set aside by a food and back, and typed again", async () => {
    const id = await log(line({ sources: FROM }));
    const rice = await createFood(db, a, "Riso", "g", { kcal: "100" });
    const itemId = (rice as { id: string }).id;
    const food = line({ itemId, name: "Riso", per100: { kcal: "100" } });
    const added = await addEntryLine(db, a, id, food);
    expect(await said(id)).toEqual({});
    await removeEntryLine(db, a, id, added!);
    expect(await said(id)).toEqual(FROM);
    await setEstimateNum(db, a, id, "kcal", 700);
    expect(await said(id)).toEqual({ vitC: "USDA" });
  });

  it("written again from its form", async () => {
    const id = await log(line({ sources: FROM }));
    const again = { ...MEAL, lines: [line({ per100: { ...NUMS, vitC: "20" } })] };
    expect(await updateEntry(db, a, id, again, ["estimated"])).toBe(true);
    expect(await said(id)).toEqual({ kcal: "label" });
  });

  it("«Nell'Elenco» makes the saved pasto with them, and writes them on one changed", async () => {
    const id = await log(line({ sources: FROM }));
    const made = await toLibrary(db, a, id);
    if (!made.ok) throw new Error(made.refused);
    expect(await kept(made.itemId)).toEqual(FROM);
    const other = line({ per100: { ...NUMS, kcal: "700" }, sources: { kcal: "CREA" } });
    await toLibrary(db, a, await log(other, made.itemId));
    expect(await kept(made.itemId)).toEqual({ kcal: "CREA", vitC: "USDA" });
  });

  it("«Tipo», there and back", async () => {
    const item = await saved();
    const id = await log(line(), item);
    expect(await turnFood(db, a, item, "food")).toEqual({ ok: true });
    expect(await said(id)).toEqual(FROM);
    expect(await turnFood(db, a, item, "recipe")).toEqual({ ok: true });
    expect(await said(id)).toEqual(FROM);
  });

  it("an ingrediente's voce turned to a rough food says the food's sources", async () => {
    const item = await saved();
    await turnFood(db, a, item, "food");
    const per100 = Object.fromEntries(
      (await valuesOf(item)).flatMap((r) =>
        r.num !== null && r.field in NUMS && r.field !== "grams"
          ? [[r.field, r.num]]
          : [],
      ),
    );
    const id = await log(line({ itemId: item, quantity: "330", per100 }));
    await turnFood(db, a, item, "recipe");
    expect(await said(id)).toEqual(FROM);
  });

  it("«Ripeti» keeps them on a line with no food", () => {
    const { parts, loose } = storedLines([line({ sources: FROM })]);
    const back = keptLines(parts, { lines: loose });
    expect(back![0]!.sources).toEqual(FROM);
  });
});
