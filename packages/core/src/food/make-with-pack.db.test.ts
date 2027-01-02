// One command for what was two or three (W-286 (2)): on random inputs the same answer and the same
// rows as an ingrediente, its marca and its confezione made one after the other, one line in the list;
// one «Annulla» takes all of it back (on random inputs: `verbs/test-catalog.ts`).
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { createEntryVerb } from "../entries/write";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { run } from "../verbs/door";
import { ownerTables, seeded } from "../verbs/property";
import { revert } from "../verbs/writer";
import { liveTwin } from "../catalog/live";
import { createFood, createFormat, createProduct } from "./edit";
import { makeWithPackVerb } from "./make-with-pack";

let db: Db;
let close: () => Promise<void>;
let [a, b] = [] as unknown as [Owner, Owner];
let n = 0;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
/** An ingrediente with a marca, a confezione with no code and one with a code, eaten once. */
async function furnish(o: Owner) {
  const made = (x: unknown) => (x as { id: string }).id;
  const food = made(
    await createFood(db, o, "Riso", "g", { kcal: "350" }, null, { vitC: "50" }),
  );
  const brand = made(await createProduct(db, o, food, "Lidl", { kcal: "340" }));
  const pack = (size: string, barcode: string | null) =>
    createFormat(db, o, brand, { name: `${size} g`, unit: "g", size, barcode });
  await pack("500", null);
  await pack("250", "8001");
  const line = { itemId: food, productId: null, name: "Riso", quantity: "80", unit: "g" };
  const e = { kind: "meal", day: "2026-12-20", status: "done", note: "", values: [] };
  const at = { startAt: null, endAt: null };
  const lines = [{ ...line, per100: { kcal: "350" } }];
  expect((await run(db, o, createEntryVerb, { ...e, ...at, lines })).ok).toBe(true);
  return food;
}
beforeEach(async () => {
  const user = async () =>
    ownerFromVerifiedSession(await createTestUser(db as never, `m${n++}@x.test`));
  [a, b] = [await user(), await user()];
});

/** The user's rows with no id nor hour of their own: each id is its thing's catalog and names. */
async function plain(o: Owner) {
  const items = await db
    .select()
    .from(s.catalogItems)
    .where(eq(s.catalogItems.userId, o.id));
  const name = (id: string | null): string => {
    const i = items.find((x) => x.id === id);
    return i ? `${i.catalog} ${i.name} < ${name(i.parentId)}` : "";
  };
  let text = JSON.stringify(await ownerTables(db, o));
  for (const i of items) text = text.replaceAll(i.id, name(i.id));
  const lines = await db.select().from(s.entryLines).where(eq(s.entryLines.userId, o.id));
  for (const l of lines)
    text = text.replaceAll(l.id, "line").replaceAll(l.entryId, "entry");
  const all = JSON.parse(text.replaceAll(o.id, "me")) as Record<string, string[]>;
  return Object.fromEntries(
    Object.entries(all).map(([t, rows]) => [
      t,
      rows.map((r) => r.replace(/"(created|updated)At":"[^"]*"/g, "")).sort(),
    ]),
  );
}

type Input = Parameters<typeof makeWithPackVerb.write>[1];
/** The same made by the verbs of one thing each, as the screens called them. */
async function oneByOne(o: Owner, { food, brand }: Input) {
  let id = "id" in food ? food.id : "";
  if (!("id" in food)) {
    const { name, unit, values, barcode, extra, sources } = food;
    const made = await createFood(db, o, name, unit, values, barcode, extra, sources);
    if (made === "taken") return made;
    id = made.id;
  }
  if (!brand) return "made";
  const { pack } = brand;
  const its = [id, brand.brand, brand.values, brand.sources, brand.barcode] as const;
  const made = await createProduct(db, o, ...its);
  if (made === "gone" || (made === "taken" && !pack?.barcode)) return made;
  const on =
    made === "taken" ? await liveTwin(db, o, "product", brand.brand, id) : made.id;
  if (pack && (await createFormat(db, o, on!, pack)) === "taken") return "pack";
  return made === "taken" ? "had" : "made";
}

it("the same rows and answers as one after the other, on random inputs", async () => {
  const r = seeded(20270101);
  const foods = new Map<Owner, string>();
  for (const o of [a, b]) foods.set(o, await furnish(o));
  const seen: Record<string, number> = {};
  for (let i = 0; i < 120; i++) {
    const fresh = r.next() < 0.3;
    const stray = r.next() < 0.05;
    const source = { source: "Open Food Facts 1", confidence: "0.8" };
    const size = r.pick(["500", "250", String(r.int(1, 60))]);
    const barcode = r.pick([null, "8001", "8002"]);
    const values = r.pick([{}, { kcal: "64" }, { kcal: "64", vitC: "3" }]);
    const made = {
      ...{ name: r.pick(["Riso", "RISO", `Farro ${i}`]), unit: r.pick(["g", "ml"]) },
      ...{ values, barcode: null, extra: r.pick([{}, { ca: "120" }]) },
      ...(r.next() < 0.5 ? { sources: { ca: source, kcal: source } } : {}),
    };
    const pack = { name: `${size} g`, unit: r.pick(["g", "ml"]), size, barcode };
    const brand = r.pick([
      null,
      ...[null, pack, pack, pack].map((its) => ({
        ...{ brand: r.pick(["Lidl", "lidl", `Coop ${r.int(0, 9)}`]), values, pack: its },
        ...(r.next() < 0.5 ? { sources: { kcal: source } } : {}),
        ...(its ? {} : { barcode: "8003" }),
      })),
    ]);
    const input = (o: Owner) =>
      ({
        food: fresh ? made : { id: stray ? crypto.randomUUID() : foods.get(o)! },
        brand,
      }) as Input;
    if (stray && !fresh && !brand) continue;
    const said = JSON.stringify(input(a));
    const lines = () => db.$count(s.changes, eq(s.changes.userId, a.id));
    const was = await lines();
    const done = await run(db, a, makeWithPackVerb, input(a));
    if (!done.ok) throw new Error(done.detail);
    const v = done.value;
    const word =
      typeof v === "string" ? v : v.brand && !v.brand.made ? "had" : ("made" as const);
    expect(word, said).toBe(await oneByOne(b, input(b)));
    expect(await plain(a), said).toEqual(await plain(b));
    seen[word] = (seen[word] ?? 0) + 1;
    expect((await lines()) - was, said).toBe(done.changes.length ? 1 : 0);
  }
  expect(Object.keys(seen).sort()).toEqual(["gone", "had", "made", "pack", "taken"]);
}, 120_000);

it("one part refused by the database: nothing of it is written", async () => {
  const before = await ownerTables(db, a);
  const pack = { name: "500 g", unit: "g", size: "molto", barcode: null };
  const brand = { brand: "Lidl", values: {}, pack };
  const values = { kcal: "350" };
  const food = { name: "Riso", unit: "g", values, barcode: null, extra: {} };
  await expect(run(db, a, makeWithPackVerb, { food, brand })).rejects.toThrow();
  expect(await ownerTables(db, a)).toEqual(before);
});

it("one «Annulla» takes back the marca, its confezione and what the food's voci kept", async () => {
  const food = { id: await furnish(a) };
  const before = await ownerTables(db, a);
  const pack = { name: "1.000 g", unit: "g", size: "1000", barcode: "8005" };
  const brand = { brand: "Coop", values: { kcal: "64", vitC: "3" }, pack };
  const done = await run(db, a, makeWithPackVerb, { food, brand });
  if (!done.ok) throw new Error(done.detail);
  expect(new Set(done.changes.map((c) => c.table))).toEqual(
    new Set(["catalog_items", "catalog_values", "entry_line_values"]),
  );
  expect(await revert(db, a, done.changes)).toEqual({ ok: true });
  expect(await ownerTables(db, a)).toEqual(before);
});
