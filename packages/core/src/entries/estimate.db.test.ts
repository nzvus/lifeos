import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { lineTotals } from "../food/totals";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { recorded } from "../verbs/undo";
import { ownerTables } from "../verbs/property";
import { setEstimateNum } from "./estimate";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
  a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
});
afterAll(() => close());

/** A meal «stima» of 300 kcal a serving, eaten `servings` times (null: none stored). */
async function estimate(servings: string | null, quantity = "100") {
  const [e] = await db
    .insert(s.entries)
    .values({ userId: a.id, kind: "meal", day: "2026-12-03", status: "done" })
    .returning({ id: s.entries.id });
  await db
    .insert(s.entryValues)
    .values([
      { userId: a.id, entryId: e!.id, field: "estimated", bool: true },
      ...(servings === null
        ? []
        : [{ userId: a.id, entryId: e!.id, field: "servings", num: servings }]),
    ]);
  const [l] = await db
    .insert(s.entryLines)
    .values({
      userId: a.id,
      entryId: e!.id,
      position: 0,
      name: "Pizza finta",
      quantity,
      unit: "g",
    })
    .returning({ id: s.entryLines.id });
  await db.insert(s.entryLineValues).values({
    userId: a.id,
    lineId: l!.id,
    field: "kcal",
    num: String(30000 / Number(quantity)),
  });
  /** What the box shows of a field: its line × its servings. */
  const shown = async (field: string) => {
    const [v] = await db
      .select({ num: s.entryLineValues.num })
      .from(s.entryLineValues)
      .where(
        and(eq(s.entryLineValues.lineId, l!.id), eq(s.entryLineValues.field, field)),
      );
    const values = v ? { [field]: v.num } : {};
    return Number(lineTotals([{ quantity, values }], servings)[field]);
  };
  return { id: e!.id, shown };
}

it("the kcal typed are the total shown, whatever the porzioni (estimates-3)", async () => {
  const m = await estimate("2");
  expect(await m.shown("kcal")).toBe(600);
  expect(await setEstimateNum(db, a, m.id, "kcal", 700)).toBe(600);
  expect(await m.shown("kcal")).toBe(700);
});

it("every label number, porzioni and amount: what shows is what was typed", async () => {
  for (const servings of [null, "0", "0.33", "0.5", "1", "1.25", "3", "7", "20"])
    for (const quantity of ["100", "30", "350"]) {
      // porzioni of 0 are one, as a missing number is; the total is then of one
      const m = await estimate(servings === "0" ? null : servings, quantity);
      if (servings === "0")
        await db
          .insert(s.entryValues)
          .values({ userId: a.id, entryId: m.id, field: "servings", num: "0" });
      for (const [field, n] of [
        ["kcal", 701],
        ["protein", 45.5],
        ["fibre", 7.1],
        ["salt", 1.37],
      ] as const) {
        await setEstimateNum(db, a, m.id, field, n);
        const at = `${field} × ${servings} of ${quantity} g`;
        expect(+(await m.shown(field)).toFixed(2), at).toBe(n);
        expect(await setEstimateNum(db, a, m.id, field, n), at).toBe(n);
      }
    }
});

it("«Annulla» puts the old rows back; the bounds are one serving's", async () => {
  const m = await estimate("3");
  const before = await ownerTables(db, a);
  const { changes } = await recorded(() => setEstimateNum(db, a, m.id, "kcal", 700));
  expect(await m.shown("kcal")).toBeCloseTo(700, 2);
  expect(await undo(db, a, changes)).toMatchObject({ ok: true });
  expect(await ownerTables(db, a)).toEqual(before);
  expect(await setEstimateNum(db, a, m.id, "kcal", 12_000)).toBe(900);
  expect(await setEstimateNum(db, a, m.id, "kcal", 30_001)).toBeUndefined();
});
