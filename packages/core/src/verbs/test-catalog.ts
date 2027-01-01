/**
 * core/verbs/test-catalog.ts — the food catalog verbs' property tests (PAT-24, floors.md 5; W-215):
 * the seeded world and the assertions, once; `catalog-<n>.db.test.ts` runs one slice of
 * `CATALOG_VERBS` each, so the slices run on different workers.
 */
import { readdirSync, readFileSync } from "node:fs";
import { and, asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { CATALOG_VERBS } from "./all";
import { run, type Verb } from "./door";
import { DAYS, FIELDS, INPUTS, type Item, type Pool } from "./catalog-inputs";
import { ownerTables, seeded, undoLoop } from "./property";

// PAT-24, PAT-21 on the food catalog (task 6a of change 2026-12-15-write-door): a food, a
// brand, a pack, a meal and its lines, «Unisci» and «È una marca di». Every verb on 60 seeded
// inputs over a person's catalog earlier runs left (foods with brands and packs, a sizeless pack
// with a barcode, a price, a day's line naming a brand and a pack, a meal held by another, a
// saved estimate, a ciclo's step), ids of the other person's and of nothing among them: do then
// `revert` = every `V2_TABLES` table as before; refused or thrown = nothing written; the command
// parsed again from its JSON is the same input; the other person untouched.

/** How many files share the verbs; every `PARTS`-th verb is a file's. */
const PARTS = 3;
const slice = (n: number) => CATALOG_VERBS.filter((_, i) => i % PARTS === n - 1);

const asVerb = (v: (typeof CATALOG_VERBS)[number]) => v as Verb<unknown, unknown>;

/** The slices' files, each running its own number: together the whole of `CATALOG_VERBS`. */
export function theWholeCatalog() {
  it("the files' slices are every catalog verb, each once, with random inputs (W-215)", () => {
    const dir = new URL(".", import.meta.url);
    const runs = readdirSync(dir)
      .filter((f) => /^catalog-.*\.test\.ts$/.test(f))
      .flatMap((f) => [
        ...readFileSync(new URL(f, dir), "utf8").matchAll(/^catalogSlice\((\d+)\);$/gm),
      ])
      .map((m) => Number(m[1]));
    const names = runs.flatMap((n) => slice(n).map((v) => v.name));
    expect(names.sort()).toEqual(CATALOG_VERBS.map((v) => v.name).sort());
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(INPUTS[name], name).toBeDefined();
  });
}

/** One file's verbs, each refused on a bad input and undone on 60 random ones. */
export function catalogSlice(n: number) {
  const mine = slice(n).map((v) => [v.name, v] as const);
  describe(`the food catalog through the door, slice ${n} (PAT-24, ADR-0070)`, () => {
    let db: Db;
    let close: () => Promise<void>;
    let a: Owner;
    let b: Owner;
    let pool: Pool;

    const tables = (o: Owner) => ownerTables(db, o);

    // in a fixed order: read as the heap has them, the same seed picked other rows on another
    // run, and one in six took none of the losses (`expectTaken`; W-250)
    const itemsOf = async (o: Owner): Promise<Item[]> =>
      (
        await db
          .select({
            id: s.catalogItems.id,
            catalog: s.catalogItems.catalog,
            name: s.catalogItems.name,
            deletedAt: s.catalogItems.deletedAt,
            archivedAt: s.catalogItems.archivedAt,
          })
          .from(s.catalogItems)
          .where(eq(s.catalogItems.userId, o.id))
          .orderBy(
            asc(s.catalogItems.createdAt),
            asc(s.catalogItems.catalog),
            asc(s.catalogItems.name),
          )
      ).map(({ deletedAt, archivedAt, ...i }) => ({
        ...i,
        live: !deletedAt && !archivedAt,
      }));

    /** A person's food catalog, written as rows. */
    async function seed(o: Owner) {
      const item = async (
        catalog: string,
        name: string,
        parentId: string | null = null,
        values: { field: string; num?: string; text?: string; bool?: boolean }[] = [],
      ) => {
        const [row] = await db
          .insert(s.catalogItems)
          .values({ userId: o.id, catalog, name, parentId })
          .returning({ id: s.catalogItems.id });
        if (values.length)
          await db
            .insert(s.catalogValues)
            .values(values.map((v) => ({ userId: o.id, itemId: row!.id, ...v })));
        return row!.id;
      };
      const per100 = [
        { field: "unit", text: "g" },
        { field: "kcal", num: "350" },
        { field: "protein", num: "7" },
      ];
      const rice = await item("food", "Riso", null, per100);
      const milk = await item("food", "Latte", null, [
        { field: "unit", text: "ml" },
        // what the verbs clear, stored (W-235)
        { field: "intake", bool: true },
        { field: "dose", num: "2" },
        { field: "doseName", text: "bicchiere" },
        ...FIELDS.map((field) => ({ field, num: "3" })),
      ]);
      const wholeMilk = await item("food", "Latte intero", null, [
        { field: "kcal", num: "66" },
      ]);
      await item("product", "Lidl", wholeMilk, [{ field: "fat", num: "3.6" }]);
      await item("food", "Passata", null, per100);
      const mutti = await item("food", "Passata (Mutti)", null, [
        { field: "kcal", num: "30" },
        { field: "carbs", num: "5" },
      ]);
      const lidl = await item("product", "Lidl", milk, [{ field: "kcal", num: "62" }]);
      await item("product", "Granarolo", milk);
      const litre = await item("format", "1.000 g", lidl, [
        { field: "size", num: "1000" },
      ]);
      await item("format", "confezione", lidl, [{ field: "barcode", text: "800123" }]);
      await item("format", "500 g", lidl, [{ field: "size", num: "500" }]);
      await db.insert(s.priceObservations).values({
        userId: o.id,
        formatId: litre,
        day: DAYS[0]!,
        cents: 129,
        packageQty: "1000",
        unit: "g",
        source: "receipt",
      });
      // his own price of the day, which «0» takes out (W-235)
      await db.insert(s.priceObservations).values(
        DAYS.map((day) => ({
          userId: o.id,
          formatId: litre,
          day,
          cents: 139,
          packageQty: "1000",
          unit: "g",
          source: "manual" as const,
        })),
      );
      // a day's meal naming the brand and the pack, and one naming the food to be a brand
      const [meal] = await db
        .insert(s.entries)
        .values({
          userId: o.id,
          kind: "meal",
          day: DAYS[1]!,
          status: "done",
          source: "typed",
        })
        .returning({ id: s.entries.id });
      await db.insert(s.entryLines).values([
        {
          userId: o.id,
          entryId: meal!.id,
          position: 0,
          itemId: milk,
          productId: lidl,
          formatId: litre,
          name: "Latte",
          quantity: "200",
          unit: "ml",
        },
        {
          userId: o.id,
          entryId: meal!.id,
          position: 1,
          itemId: mutti,
          name: "Passata",
          quantity: "100",
          unit: "g",
        },
      ]);
      await db.insert(s.entries).values({
        userId: o.id,
        kind: "purchase",
        day: DAYS[1]!,
        status: "done",
        source: "typed",
        itemId: rice,
      });
      // meals: one, another holding it (× 1 plus rice), a saved estimate
      const parts = (itemId: string, ps: [string, string, Record<string, unknown>][]) =>
        db.insert(s.catalogParts).values(
          ps.map(([partItemId, quantity, defaults], position) => ({
            userId: o.id,
            itemId,
            position,
            partItemId,
            quantity,
            defaults,
          })),
        );
      const porridge = await item("recipe", "Porridge");
      await parts(porridge, [
        [rice, "50", {}],
        [milk, "200", { preferredProduct: lidl }],
        [mutti, "30", {}],
      ]);
      const child = await item("recipe", "Porridge (2)");
      await parts(child, [
        [porridge, "1", {}],
        [rice, "10", {}],
      ]);
      // a ricetta of it, whose line is its own dish (MOD-21, MOD-23)
      const fruity = await item("recipe_way", "Porridge ai frutti", porridge);
      await parts(fruity, [
        [porridge, "1", {}],
        [milk, "20", {}],
      ]);
      // made of that ricetta, cooked; its iron no food of it says any more (Q-693 (a))
      const cooked = await item("food", "Porridge cotto", null, [
        ...[per100[0]!, { field: "cookedGrams", num: "200" }],
      ]);
      await db
        .update(s.catalogItems)
        .set({ basedOnId: fruity })
        .where(eq(s.catalogItems.id, cooked));
      await db.insert(s.catalogValues).values({
        ...{ userId: o.id, itemId: cooked, field: "iron", num: "2", source: "cooked" },
      });
      const pizza = await item("recipe", "Pizza", null, [
        { field: "kcal", num: "800" },
        { field: "grams", num: "400" },
        ...["protein", "carbs", "fat", "fibre"].map((field) => ({ field, num: "20" })),
      ]);
      await db
        .insert(s.catalogValues)
        .values({ userId: o.id, itemId: pizza, field: "estimate", bool: true });
      // logged once, and what a stopped «Ripeti» of it remembers (W-56)
      const [out] = await db
        .insert(s.entries)
        .values({
          userId: o.id,
          kind: "meal",
          day: DAYS[0]!,
          status: "done",
          source: "typed",
          itemId: pizza,
        })
        .returning({ id: s.entries.id });
      const [typed] = await db
        .insert(s.entryLines)
        .values({
          userId: o.id,
          entryId: out!.id,
          position: 0,
          name: "Pizza",
          quantity: "100",
          unit: "g",
        })
        .returning({ id: s.entryLines.id });
      await db
        .insert(s.entryLineValues)
        .values({ userId: o.id, lineId: typed!.id, field: "kcal", num: "800" });
      await db
        .insert(s.entryValues)
        .values({ userId: o.id, entryId: out!.id, field: "estimated", bool: true });
      const again = await item("block", "Pizza, ogni venerdì");
      await db
        .insert(s.catalogValues)
        .values({ userId: o.id, itemId: again, field: "of", refItemId: pizza });
      // an ingrediente that was a rough pasto, repeated: a part of its blocco (W-286)
      const toast = await item("food", "Toast", null, [
        ...per100,
        { field: "grams", num: "200" },
      ]);
      const daily = await item("block", "Toast, ogni giorno", null, [
        { field: "kind", text: "meal" },
        { field: "defaults", text: "{}" },
      ]);
      await parts(daily, [[toast, "200", { name: "Toast", per100: { kcal: "350" } }]]);
      // a ciclo's step naming the rice
      const cycle = await item("cycle", "Settimana");
      const [step] = await db
        .insert(s.cycleSteps)
        .values({ userId: o.id, cycleId: cycle, position: 0, label: "Lun" })
        .returning({ id: s.cycleSteps.id });
      await db
        .insert(s.cycleStepItems)
        .values({ userId: o.id, stepId: step!.id, position: 0, itemId: rice });
    }

    /** The owner's rows from the start again (each verb from the same catalog). */
    async function reseed() {
      for (const t of [
        s.cycleStepItems,
        s.cycleSteps,
        s.entryLines,
        s.entries,
        s.priceObservations,
        s.catalogParts,
        s.catalogValues,
      ])
        await db.delete(t).where(eq(t.userId, a.id));
      // children before parents (the parent and «based on» keys restrict)
      for (let left = 1; left > 0;) {
        const rows = await db
          .select({ id: s.catalogItems.id })
          .from(s.catalogItems)
          .where(
            and(
              eq(s.catalogItems.userId, a.id),
              sql`not exists (select 1 from catalog_items c where c.parent_id = ${s.catalogItems.id} or c.based_on_id = ${s.catalogItems.id})`,
            ),
          );
        for (const r of rows)
          await db.delete(s.catalogItems).where(eq(s.catalogItems.id, r.id));
        left = (await itemsOf(a)).length;
      }
      await seed(a);
      pool.items = await itemsOf(a);
    }

    beforeAll(async () => {
      const t = await createTestDb();
      db = t.db as unknown as Db;
      close = t.close;
      a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
      b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
      await seed(b);
      await seed(a);
      pool = { items: await itemsOf(a), theirs: await itemsOf(b) };
    });
    afterAll(() => close());

    it.each(mine)(
      "%s: a bad input is refused and writes nothing",
      async (_name, verb) => {
        const before = await tables(a);
        const r = await run(db, a, asVerb(verb), 42);
        expect(r.ok).toBe(false);
        expect(await tables(a)).toEqual(before);
      },
    );

    /** Runs that wrote, by verb: printed once, the floor's «enough runs really wrote». */
    const wrote: Record<string, number> = {};
    afterAll(() =>
      console.log("catalog verbs, runs that wrote of 60:", JSON.stringify(wrote)),
    );

    it.each(mine)(
      "%s: do then undo leaves every table as it was",
      async (_name, verb) => {
        await reseed();
        const r = seeded(verb.name.length * 7919 + verb.name.charCodeAt(2));
        wrote[verb.name] = await undoLoop(
          { db, a, b },
          CATALOG_VERBS.map(asVerb),
          asVerb(verb),
          r,
          (name) => INPUTS[name]!(r, pool),
          {
            refresh: async () => {
              pool.items = await itemsOf(a);
            },
          },
        );
      },
    );
  });
}
