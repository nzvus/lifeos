// «Tipo» on a pasto eaten more times than one statement takes (W-286 (2)): there, the totals every voce
// had; «Annulla», the rows that were there; there and back, the same numbers again.
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession } from "../identity/owner";
import { run } from "../verbs/door";
import { ownerTables } from "../verbs/property";
import { revert } from "../verbs/writer";
import { createEstimateRecipe } from "./recipes";
import { turnFoodVerb } from "./turn";

const TOTALS = { kcal: "620", protein: "31", carbs: "70", fat: "24.5", fibre: "5" };
const TIMES = 230;

it("230 voci turned, and back", async () => {
  const t = await createTestDb();
  const db = t.db as unknown as Db;
  const a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
  const id = await createEstimateRecipe(db, a, "Panino", { ...TOTALS, grams: "330" });
  const own = { userId: a.id };
  const day = { kind: "meal", day: "2026-12-10", status: "done" as const, itemId: id };
  const made = await db
    .insert(s.entries)
    .values(Array.from({ length: TIMES }, () => ({ ...own, ...day })))
    .returning({ entryId: s.entries.id });
  const rough = { position: 0, name: "Panino", quantity: "100", unit: "g" };
  const lines = await db
    .insert(s.entryLines)
    .values(made.map((e) => ({ ...own, ...e, ...rough })))
    .returning({ lineId: s.entryLines.id });
  for (const [field, num] of Object.entries(TOTALS))
    await db
      .insert(s.entryLineValues)
      .values(lines.map((l, i) => ({ ...own, ...l, field, num: String(+num + i) })));
  const kcal = async () =>
    (
      await db
        .select({ q: s.entryLines.quantity, num: s.entryLineValues.num })
        .from(s.entryLineValues)
        .innerJoin(s.entryLines, eq(s.entryLines.id, s.entryLineValues.lineId))
        .where(eq(s.entryLineValues.field, "kcal"))
    )
      .map((x) => Math.round((Number(x.q) * Number(x.num)) / 10) / 10)
      .sort((x, y) => x - y);
  const [before, eaten] = [await ownerTables(db, a), await kcal()];
  const turn = async (to: "food" | "recipe") => {
    const r = await run(db, a, turnFoodVerb, { id, to });
    if (!r.ok) throw new Error(r.detail);
    expect(r.value).toEqual({ ok: true });
    expect(await kcal()).toEqual(eaten);
    return r.changes;
  };
  expect(await revert(db, a, await turn("food"))).toEqual({ ok: true });
  expect(await ownerTables(db, a)).toEqual(before);
  await turn("food");
  await turn("recipe");
  const back = await db.select().from(s.entries).where(eq(s.entries.itemId, id));
  expect(back).toHaveLength(TIMES);
  await t.close();
}, 60_000);
