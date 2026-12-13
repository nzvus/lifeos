import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "./schema";
import { createTestDb, createTestUser } from "./test-db";

// The repair 0016, as migrate applies it: statements split on drizzle's breakpoint.
const STEWED = readFileSync(
  join(__dirname, "../../../drizzle/0016_data_repair_in_umido.sql"),
  "utf8",
)
  .split("--> statement-breakpoint")
  .map((x) => x.trim())
  .filter(Boolean);

describe("data repair FD-96, Q-451 (a): «Lessato» in a ragù or a porridge becomes «In umido»", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let user: string;
  beforeAll(async () => {
    t = await createTestDb();
    user = await createTestUser(t.db, "um@example.test");
  });
  afterAll(() => t.close());

  const run = async () => {
    for (const q of STEWED) await t.client.exec(q);
  };
  const item = async (catalog: string, name: string) =>
    (
      await t.db
        .insert(s.catalogItems)
        .values({ userId: user, catalog, name })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const entry = async (meal: string, deleted = false) =>
    (
      await t.db
        .insert(s.entries)
        .values({
          userId: user,
          kind: "meal",
          day: "2026-12-08",
          status: "done",
          itemId: meal,
          ...(deleted ? { deletedAt: new Date() } : {}),
        })
        .returning({ id: s.entries.id })
    )[0]!.id;
  let position = 0;
  const line = async (
    entryId: string,
    itemId: string,
    values: Record<string, string>,
  ) => {
    const id = (
      await t.db
        .insert(s.entryLines)
        .values({
          userId: user,
          entryId,
          position: position++,
          itemId,
          name: "x",
          quantity: "60",
          unit: "g",
        })
        .returning({ id: s.entryLines.id })
    )[0]!.id;
    await t.db.insert(s.entryLineValues).values(
      Object.entries(values).map(([field, num]) => ({
        userId: user,
        lineId: id,
        field,
        num,
      })),
    );
    return id;
  };
  const of = async (lineId: string) =>
    Object.fromEntries(
      (
        await t.db
          .select()
          .from(s.entryLineValues)
          .where(eq(s.entryLineValues.lineId, lineId))
      ).map((v) => [v.field, Number(v.num)]),
    );

  it("his shapes: the ragù's and the porridge's righe turn, potatoes, gnocchi, a chain, another pasto and the Cestino stay; twice = once", async () => {
    const ragu = await item("recipe", "Ragù (2)");
    const pure = await item("recipe", "Purè e Ragù");
    const porridge = await item(
      "recipe",
      "Porridge Proteico: Lamponi, Cioccolato, Nocciola",
    );
    const gnocchiAlTuna = await item("recipe", "Gnocchi al tonno");
    const carrots = await item("food", "Carote");
    const oats = await item("food", "Fiocchi d'avena");
    const potatoes = await item("food", "Patate");
    const gnocchi = await item("food", "Gnocchi di patate");
    const onion = await item("food", "Cipolla disidratata in fiocchi");
    const L = { "stato.lessato": "1" };

    const turned = [
      await line(await entry(ragu), carrots, {
        ...L,
        "stato.parteEdibile": "83",
        kcal: "25",
      }),
      await line(await entry(pure), carrots, L),
      await line(await entry(porridge), oats, L),
    ];
    const kept = [
      // boiled and drained
      await line(await entry(ragu), gnocchi, L),
      await line(await entry(pure), potatoes, L),
      // a chain: cooked, kept, warmed
      await line(await entry(pure), carrots, { ...L, "stato.inFrigo": "1" }),
      // another pasto, not on his list
      await line(await entry(gnocchiAlTuna), onion, L),
      // in the Cestino
      await line(await entry(ragu, true), carrots, L),
    ];
    const other = await line(await entry(ragu), carrots, { "stato.alForno": "1" });
    await t.db.insert(s.catalogParts).values([
      {
        userId: user,
        itemId: ragu,
        position: 0,
        partItemId: carrots,
        defaults: { stati: ["lessato"], x: 1 },
      },
      {
        userId: user,
        itemId: ragu,
        position: 1,
        partItemId: gnocchi,
        defaults: { stati: ["lessato"] },
      },
      {
        userId: user,
        itemId: pure,
        position: 0,
        partItemId: potatoes,
        defaults: { stati: ["lessato", "inFrigo", "scaldato"] },
      },
      {
        userId: user,
        itemId: gnocchiAlTuna,
        position: 0,
        partItemId: onion,
        defaults: { stati: ["lessato"] },
      },
      { userId: user, itemId: porridge, position: 0, partItemId: oats, defaults: {} },
    ]);

    const check = async () => {
      expect(await of(turned[0]!)).toEqual({
        "stato.inUmido": 1,
        "stato.parteEdibile": 83,
        kcal: 25,
      });
      for (const id of turned.slice(1))
        expect(await of(id)).toEqual({ "stato.inUmido": 1 });
      for (const id of kept) expect((await of(id))["stato.lessato"]).toBe(1);
      for (const id of kept) expect((await of(id))["stato.inUmido"]).toBeUndefined();
      expect(await of(other)).toEqual({ "stato.alForno": 1 });
      const parts = await t.db.select().from(s.catalogParts);
      expect(
        parts
          .map((p) => [p.itemId === ragu ? "ragu" : "-", p.position, p.defaults])
          .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      ).toEqual(
        [
          ["ragu", 0, { stati: ["inUmido"], x: 1 }],
          ["ragu", 1, { stati: ["lessato"] }],
          ["-", 0, { stati: ["lessato", "inFrigo", "scaldato"] }],
          ["-", 0, { stati: ["lessato"] }],
          ["-", 0, {}],
        ].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
      );
    };
    await run();
    await check();
    await run();
    await check();
  });
});
