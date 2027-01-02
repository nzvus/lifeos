// FD-51, W-268: Oggi says which pasto keeps longer from the days it read already; the voto is the same.
import { afterAll, beforeAll, expect, it } from "vitest";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readClock } from "@lifeos/core/day";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { loadDay } from "./day-load";

const DAY = "2026-12-16";
/** Per 100 g; the bread's 400 kcal are 160 g, the stew's 500. */
const FOODS = {
  Bread: { kcal: 250, protein: 8, fibre: 2.5, water: 35 },
  Soup: { kcal: 80, protein: 3, fibre: 1.5, water: 85 },
};
const MICROS = ["k", "ca", "fe", "mg", "vitC", "folate"];
let db: Db;
let close: () => Promise<unknown>;
const ids: Record<string, string> = {};

async function person(email: string): Promise<Owner> {
  const o = ownerFromVerifiedSession(await createTestUser(db as never, email));
  const mine = { userId: o.id };
  await db
    .insert(s.settings)
    .values({ ...mine, timezone: "Europe/Rome", sex: "male", birthYear: 1990 });
  await db.insert(s.decisions).values({
    ...{ ...mine, kind: "week_targets", day: "2026-12-14" },
    payload: { source: "auto", expenditureKcal: 2600, trendKg: 76, bmr: 1700 },
  });
  for (const [name, values] of Object.entries(FOODS)) {
    const [i] = await db
      .insert(s.catalogItems)
      .values({ ...mine, catalog: "food", name })
      .returning({ id: s.catalogItems.id });
    ids[o.id + name] = i!.id;
    const all = { ...values, ...Object.fromEntries(MICROS.map((m, k) => [m, k + 1])) };
    await db.insert(s.catalogValues).values(
      Object.entries(all).map(([field, n]) => ({
        ...{ ...mine, itemId: i!.id, field },
        num: String(n),
      })),
    );
  }
  return o;
}
async function dinner(o: Owner, name: keyof typeof FOODS, quantity: string, day: string) {
  const mine = { userId: o.id };
  const [e] = await db
    .insert(s.entries)
    .values({
      ...{ ...mine, kind: "meal", day, status: "done" as const },
      startAt: new Date(day + "T19:00:00Z"),
    })
    .returning({ id: s.entries.id });
  const [l] = await db
    .insert(s.entryLines)
    .values({
      ...{ ...mine, entryId: e!.id, position: 0, itemId: ids[o.id + name]! },
      ...{ name, quantity, unit: "g" },
    })
    .returning({ id: s.entryLines.id });
  const { kcal, protein, fibre } = FOODS[name];
  await db.insert(s.entryLineValues).values(
    Object.entries({ kcal, protein, fibre }).map(([field, n]) => ({
      ...{ ...mine, lineId: l!.id, field },
      num: String(n),
    })),
  );
}
/** The voto of each pasto of the day. */
const scores = async (o: Owner) => {
  const known = await readClock(db, o);
  const now = new Date(DAY + "T21:00:00Z");
  const d = await loadDay(db, o, { date: DAY, now, area: "oggi", known, write: false });
  return d.rows.map((r) => r.score!);
};

beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());

it("said from the third like it in the 13 days before, its own alone; the voto does not move", async () => {
  const [a, b] = [await person("a@example.test"), await person("b@example.test")];
  for (const o of [a, b]) await dinner(o, "Soup", "500", DAY);
  await dinner(a, "Bread", "160", "2026-12-15");
  await dinner(a, "Bread", "160", "2026-12-03");
  // the 14th day before is not read
  await dinner(a, "Bread", "160", "2026-12-02");
  const [before] = await scores(a);
  expect(before!.value).toBeGreaterThan(0);
  expect(before).not.toHaveProperty("says");
  await dinner(a, "Bread", "160", "2026-12-09");
  // 106 g of water per 100 kcal against 14, 1,9 g of fibre against 1
  expect(await scores(a)).toEqual([
    { ...before, says: "ti tiene di più: più acqua e fibre" },
  ]);
  expect((await scores(b))[0]).not.toHaveProperty("says");
});
