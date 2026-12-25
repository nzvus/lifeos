/**
 * The made-up account of the pictures of `2026-12-24-recipe-rough`, on top of `made-up.ts`: three
 * saved meals of one dish (two made differently, the third as the first), logged some days, and one
 * of them changed on the day the pages stand at. Every name and number is invented. Never merged.
 *
 *   npx tsx e2e/made-up.ts <folder> && npx tsx e2e/made-up-rough.ts <folder>
 */
import { sql } from "drizzle-orm";
import { createLocalDb } from "../packages/core/src/db/client";
import * as s from "../packages/core/src/db/schema";
import { idOf as id, TODAY } from "./places";

const db = await createLocalDb(process.argv[2]!);
const userId = id("user");
const food = (name: string) => id("food" + name);
type Line = [string, number];
const oil: Line = ["Olio extravergine di oliva", 10];
const MEALS: Record<string, Line[]> = {
  "Insalata di riso": [
    ["Riso basmati", 80],
    ["Petto di pollo", 100],
    ["Zucchine", 100],
    oil,
  ],
  "Insalata di riso 2": [["Riso basmati", 80], ["Mandorle", 20], ["Zucchine", 100], oil],
  "Insalata di riso 3": [
    ["Riso basmati", 80],
    ["Petto di pollo", 100],
    ["Zucchine", 100],
    oil,
  ],
};
for (const [name, lines] of Object.entries(MEALS)) {
  await db
    .insert(s.catalogItems)
    .values({ id: id("recipe" + name), userId, catalog: "recipe", name });
  await db.insert(s.catalogParts).values(
    lines.map(([f, q], position) => ({
      userId,
      itemId: id("recipe" + name),
      position,
      partItemId: food(f),
      quantity: String(q),
      unit: "g",
    })),
  );
}
// some micros and prices, invented, so the boxes are measured full
const MICROS: Record<string, Record<string, number>> = {
  "Riso basmati": { mg: 35, k: 115, fe: 0.8, zn: 1.1, folate: 8, cents: 30 },
  "Petto di pollo": {
    k: 330,
    b12: 0.3,
    zn: 0.8,
    mg: 28,
    se: 24,
    choline: 80,
    cents: 110,
  },
  Zucchine: { vitC: 18, k: 260, folate: 24, vitK: 4, mg: 18, cents: 25 },
  Mandorle: { vitE: 26, mg: 270, ca: 270, fe: 3.7, zn: 3.1, k: 730, cents: 160 },
  "Olio extravergine di oliva": { vitE: 14, vitK: 60, cents: 95 },
  Mela: { vitC: 5, k: 107, vitK: 2, folate: 3, cents: 22 },
};
for (const [name, of] of Object.entries(MICROS))
  await db.insert(s.catalogValues).values(
    Object.entries(of).map(([field, n]) => ({
      userId,
      itemId: food(name),
      field,
      num: String(n),
      ...(field === "cents" ? {} : { confidence: "0.6", source: "stima" }),
    })),
  );
const values = await db.select().from(s.catalogValues);
const macros = (itemId: string) =>
  values.filter((v) => v.itemId === itemId && v.num !== null);
async function log(day: string, hm: string, name: string, lines: Line[]) {
  const entryId = id("rough" + day + hm);
  await db.insert(s.entries).values({
    id: entryId,
    userId,
    kind: "meal",
    day,
    status: "done",
    startAt: new Date(`${day}T${hm}:00+01:00`),
    itemId: id("recipe" + name),
  });
  await db
    .insert(s.entryValues)
    .values({ userId, entryId, field: "role", text: "snack" });
  for (const [position, [f, q]] of lines.entries()) {
    const lineId = id(entryId + position);
    await db.insert(s.entryLines).values({
      id: lineId,
      userId,
      entryId,
      position,
      itemId: food(f),
      name: f,
      quantity: String(q),
      unit: "g",
    });
    await db
      .insert(s.entryLineValues)
      .values(
        macros(food(f)).map((v) => ({ userId, lineId, field: v.field, num: v.num! })),
      );
  }
}
const back = (n: number) =>
  new Date(Date.parse(TODAY + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
for (const [name, days] of [
  ["Insalata di riso", [3, 6, 9, 12, 15, 18, 21]],
  ["Insalata di riso 2", [4, 11, 19]],
  ["Insalata di riso 3", [8, 25]],
] as const)
  for (const n of days) await log(back(n), "18:40", name, MEALS[name]!);
// today: the first one with other foods, and with its foods in other amounts
await log(TODAY, "11:10", "Insalata di riso", [
  ["Riso basmati", 80],
  ["Mela", 120],
  ["Zucchine", 100],
  oil,
]);
await log(TODAY, "11:40", "Insalata di riso", [
  ["Riso basmati", 110],
  ["Petto di pollo", 100],
  ["Zucchine", 100],
  oil,
]);
for (const t of ["catalog_items", "entries"])
  await db.execute(
    sql.raw(
      `update ${t} set created_at = '2026-11-15T08:00:00Z', updated_at = '2026-11-15T08:00:00Z'`,
    ),
  );
await db.execute(sql.raw("analyze"));
process.exit(0);
