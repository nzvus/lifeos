import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { creatineDays, readCreatineLines } from "../training/context";
import { readCreatine, readCreatineDoses } from "./creatine-read";

describe("the creatine eaten, by its compound (dossiers/compounds.md §4)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;

  const meal = async (
    owner: Owner,
    day: string,
    itemId: string | null,
    name: string,
    quantity: string,
    over: { servings?: string; status?: "done" | "planned" } = {},
  ) => {
    const [{ id }] = (await db
      .insert(s.entries)
      .values({ userId: owner.id, kind: "intake", day, status: over.status ?? "done" })
      .returning({ id: s.entries.id })) as [{ id: string }];
    await db.insert(s.entryLines).values({
      userId: owner.id,
      entryId: id,
      position: 0,
      itemId,
      name,
      quantity,
      unit: "g",
    });
    if (over.servings)
      await db
        .insert(s.entryValues)
        .values({ userId: owner.id, entryId: id, field: "servings", num: over.servings });
  };

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const food = async (owner: Owner, name: string, creatine?: string) => {
      const [{ id }] = (await db
        .insert(s.catalogItems)
        .values({ userId: owner.id, catalog: "food", name })
        .returning({ id: s.catalogItems.id })) as [{ id: string }];
      if (creatine)
        await db
          .insert(s.catalogValues)
          .values({ userId: owner.id, itemId: id, field: "creatine", num: creatine });
      return id;
    };
    const mono = await food(a, "Creatina monoidrato", "100");
    // A pre-workout named without «creatin»: 30 % creatine by weight.
    const mix = await food(a, "Pre-allenamento", "30");
    const oats = await food(a, "Avena");
    await meal(a, "2026-11-01", mono, "Creatina monoidrato", "3.41");
    await meal(a, "2026-11-02", mono, "Creatina monoidrato", "1.70", { servings: "2" });
    await meal(a, "2026-11-02", mix, "Pre-allenamento", "10");
    await meal(a, "2026-11-03", mono, "Creatina monoidrato", "5", { status: "planned" });
    await meal(a, "2026-11-03", oats, "Creatina? no, avena", "80");
    await meal(b, "2026-11-01", await food(b, "Creatina", "100"), "Creatina", "5");
  });
  afterAll(() => close());

  it("sums each day's grams by the food's compound and servings, done only, the owner's", async () => {
    // the session's days by name: 1.70 g × 2 porzioni is a day of 3 g
    const named = await readCreatineLines(db, a, "2026-11-02");
    expect(creatineDays(named)).toBe(2);
    const doses = await readCreatineDoses(db, a, "2026-11-03");
    expect([...doses].map(([d, g]) => [d, Math.round(g * 100) / 100])).toEqual([
      ["2026-11-01", 3.41],
      ["2026-11-02", 6.4],
    ]);
  });

  it("the lines named creatine: the 28 days to the session's, as eaten, done only, the owner's", async () => {
    const line = (day: string, quantity: string) => ({ day, quantity, unit: "g" });
    const put = (day: string, over?: Parameters<typeof meal>[5]) =>
      meal(a, day, null, "La CREATINA", "4", over);
    await put("2027-01-29");
    await put("2027-01-28", { servings: "1.5" });
    await put("2027-01-20", { status: "planned" });
    await put("2027-01-01"); // the 28th day, the session's the first
    await put("2026-12-31");
    await meal(a, "2027-01-20", null, "Avena", "80");
    expect(await readCreatineLines(db, a, "2027-01-28")).toEqual([
      line("2027-01-01", "4"),
      line("2027-01-28", "6"),
    ]);
    expect(await readCreatineLines(db, b, "2026-11-02")).toEqual([
      line("2026-11-01", "5"),
    ]);
  });

  it("a session's stores: its doses, sized by the last weigh-in of the 28 days before (FD-63)", async () => {
    for (const [day, kg] of [
      ["2026-10-03", "50"],
      ["2026-10-04", "80"],
      ["2026-11-02", "100"],
    ] as const) {
      const [e] = await db
        .insert(s.entries)
        .values({ userId: b.id, kind: "weigh_in", day, status: "done" })
        .returning({ id: s.entries.id });
      await db
        .insert(s.entryValues)
        .values({ userId: b.id, entryId: e!.id, field: "weightKg", num: kg });
    }
    // 5 g on 1 Nov: 0.5 × 5 ÷ (0.35 × 80 kg); the day after, 0.94 of it on 100 kg
    const stores = async (owner: Owner, day: string) =>
      (await readCreatine(db, owner, day))?.stores;
    expect(await stores(b, "2026-11-01")).toBeCloseTo(0.08929, 5);
    expect(await stores(b, "2026-11-02")).toBeCloseTo(0.06714, 5);
    expect(await readCreatine(db, b, "2026-10-31")).toBeNull();
  });
});
