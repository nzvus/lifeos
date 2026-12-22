import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "./schema";
import { createTestDb, createTestUser } from "./test-db";

// The repair 0019, as migrate applies it: statements split on drizzle's breakpoint.
const OWN_FACTORS = readFileSync(
  join(__dirname, "../../../../drizzle/0019_data_repair_own_factors.sql"),
  "utf8",
)
  .split("--> statement-breakpoint")
  .map((x) => x.trim())
  .filter(Boolean);

/** As 0014 wrote it: a table's row named in the source. */
const TABLE = { source: "USDA R6 0001 «MADE UP,BOILED»", confidence: "0.8" };
const TYPED = { source: "typed", confidence: "1" };

describe("data repair W-240, Q-628 (a): the cooking factors 0014 wrote as a food's own go", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(() => t.close());

  const run = async () => {
    for (const q of OWN_FACTORS) await t.client.exec(q);
  };
  const food = async (
    userId: string,
    name: string,
    values: Record<string, { source: string; confidence: string }>,
  ) => {
    const [item] = await t.db
      .insert(s.catalogItems)
      .values({ userId, catalog: "food", name })
      .returning({ id: s.catalogItems.id });
    await t.db.insert(s.catalogValues).values(
      Object.entries(values).map(([field, as]) => ({
        userId,
        itemId: item!.id,
        field,
        num: "70",
        ...as,
      })),
    );
    return item!.id;
  };
  const rows = () =>
    t.db
      .select()
      .from(s.catalogValues)
      .orderBy(s.catalogValues.itemId, s.catalogValues.field);
  const fields = async (id: string) =>
    (await t.db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, id)))
      .map((v) => v.field)
      .sort();

  it("every user's table-made factors go; a typed one and every other field stay; twice = once", async () => {
    const [a, b] = [
      await createTestUser(t.db, "a@example.test"),
      await createTestUser(t.db, "b@example.test"),
    ];
    const micros = ["vitA", "vitC", "folate", "b12", "ca", "fe", "mg", "k", "na"];
    const all = await food(
      a,
      "Food one",
      Object.fromEntries(micros.map((m) => ["stato.lessato." + m, TABLE])),
    );
    const mixed = await food(a, "Food two", {
      "stato.inPadella.vitC": TABLE,
      // typed by hand: over a table's number, on another micro, turned off, its starch
      "stato.inPadella.folate": TYPED,
      "stato.inPadella.off": TYPED,
      "stato.inFrigo.rs": TYPED,
      // the same source on a field that is no factor, and a factor from another source
      vitC: TABLE,
      "stato.inPadella.off.vitC": TABLE,
      "stato.alForno.vitC": { source: "a study, not USDA R6", confidence: "0.8" },
      kcal: { source: "label", confidence: "1" },
    });
    const other = await food(b, "Food one", {
      "stato.alVapore.k": TABLE,
      "stato.alVapore.mg": TYPED,
    });
    const before = await rows();

    await run();
    expect(await fields(all)).toEqual([]);
    expect(await fields(mixed)).toEqual(
      [
        "kcal",
        "stato.alForno.vitC",
        "stato.inFrigo.rs",
        "stato.inPadella.folate",
        "stato.inPadella.off",
        "stato.inPadella.off.vitC",
        "vitC",
      ].sort(),
    );
    expect(await fields(other)).toEqual(["stato.alVapore.mg"]);
    // what stays is as it was, value by value
    const once = await rows();
    const kept = new Set(once.map((r) => r.itemId + r.field));
    expect(once).toEqual(before.filter((r) => kept.has(r.itemId + r.field)));

    await run();
    expect(await rows()).toEqual(once);
  });
});
