import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "./schema";
import { createTestDb, createTestUser } from "./test-db";

// The food data repairs (0012, 0013), as migrate applies them: statements split on drizzle's
// breakpoint. The older repairs are in data-repair.test.ts.
const repair = (name: string) =>
  readFileSync(join(__dirname, "../../../drizzle/" + name + ".sql"), "utf8")
    .split("--> statement-breakpoint")
    .map((x) => x.trim())
    .filter(Boolean);

const PACKS = repair("0012_data_repair_packs");

describe("data repair FD-95, PAT-111: cooked onto its cibo, a riga's confezione when nothing is guessed (Q-293, Q-297, Q-298 (a))", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let user: string;
  beforeAll(async () => {
    t = await createTestDb();
    user = await createTestUser(t.db, "g@example.test");
  });
  afterAll(() => t.close());

  const run = async () => {
    for (const q of PACKS) await t.client.exec(q);
  };
  const item = async (catalog: string, name: string, parentId: string | null = null) =>
    (
      await t.db
        .insert(s.catalogItems)
        .values({ userId: user, catalog, name, parentId })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const day = async () =>
    (
      await t.db
        .insert(s.entries)
        .values({ userId: user, kind: "meal", day: "2026-11-30", status: "done" })
        .returning({ id: s.entries.id })
    )[0]!.id;
  const riga = async (
    entryId: string,
    position: number,
    itemId: string,
    productId: string,
    formatId: string | null = null,
  ) =>
    (
      await t.db
        .insert(s.entryLines)
        .values({
          userId: user,
          entryId,
          position,
          itemId,
          productId,
          formatId,
          name: "x",
          quantity: "60",
          unit: "g",
        })
        .returning({ id: s.entryLines.id })
    )[0]!.id;
  const line = async (id: string) =>
    (await t.db.select().from(s.entryLines).where(eq(s.entryLines.id, id)))[0]!;

  it("his shapes: Carote Cotte, one confezione, two of which one used, two both used; twice = once", async () => {
    const carote = await item("food", "Carote");
    const cotte = await item("product", "Cotte", carote);
    const cotte800 = await item("format", "800 g", cotte);
    await t.db.insert(s.catalogValues).values([
      {
        userId: user,
        itemId: cotte,
        field: "kcal",
        num: "37",
        source: "USDA × R6 90%",
        confidence: "0.8",
      },
      { userId: user, itemId: cotte, field: "cents", num: "14" },
    ]);
    const nonInd = await item("product", "marca non indicata", carote);
    const p800 = await item("format", "800 g", nonInd);
    await item("format", "1.250 g", nonInd);
    const gnocchi = await item("food", "Gnocchi di patate");
    const nonna = await item("product", "Nonna Mia", gnocchi);
    const gA = await item("format", "gnocchi", nonna);
    const gB = await item("format", "gnocchetti", nonna);
    const avena = await item("food", "Fiocchi d'avena");
    const lidl = await item("product", "Lidl", avena);
    const l500 = await item("format", "500 g", lidl);
    const e = await day();
    const rCooked = await riga(e, 0, carote, cotte);
    await t.db
      .insert(s.entryLineValues)
      .values({ userId: user, lineId: rCooked, field: "kcal", num: "37" });
    const rUsed = await riga(e, 1, carote, nonInd, p800);
    const rCarote = await riga(e, 2, carote, nonInd);
    await riga(e, 3, gnocchi, nonna, gA);
    await riga(e, 4, gnocchi, nonna, gB);
    const rGnocchi = await riga(e, 5, gnocchi, nonna);
    const rAvena = await riga(e, 6, avena, lidl);

    await run();
    await run();

    // the cibo holds the cooked numbers with their source; the price per 100 g is not copied
    const vals = await t.db
      .select()
      .from(s.catalogValues)
      .where(eq(s.catalogValues.itemId, carote));
    expect(vals.map((v) => [v.field, v.num, v.source, v.confidence])).toEqual([
      ["cooked.kcal", "37.0000", "USDA × R6 90%", "0.80"],
    ]);
    // the riga eaten cooked: marked, its numbers kept, no marca
    expect(await line(rCooked)).toMatchObject({ productId: null, formatId: null });
    const kept = await t.db
      .select({ field: s.entryLineValues.field, num: s.entryLineValues.num })
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.lineId, rCooked));
    expect(kept.sort((a, b) => a.field.localeCompare(b.field))).toEqual([
      { field: "cooked", num: "1.0000" },
      { field: "kcal", num: "37.0000" },
    ]);
    // the marca and its confezione are marked deleted, not erased
    const gone = await t.db
      .select({ id: s.catalogItems.id, deletedAt: s.catalogItems.deletedAt })
      .from(s.catalogItems)
      .where(eq(s.catalogItems.userId, user));
    const deleted = gone
      .filter((g) => g.deletedAt)
      .map((g) => g.id)
      .sort();
    expect(deleted).toEqual([cotte, cotte800].sort());
    // the confezioni: the only one; the only one used; two used → left as it was
    expect((await line(rAvena)).formatId).toBe(l500);
    expect((await line(rCarote)).formatId).toBe(p800);
    expect((await line(rUsed)).formatId).toBe(p800);
    expect((await line(rGnocchi)).formatId).toBeNull();
  });
});

const GAPS = repair("0013_data_repair_gaps");

describe("data repair Q-302 (a), Q-317, Q-311 (a): a marca · confezione where it has one answer, his two picks, his receipts' prices", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let user: string;
  beforeAll(async () => {
    t = await createTestDb();
    user = await createTestUser(t.db, "q302@example.test");
  });
  afterAll(() => t.close());

  const run = async () => {
    for (const q of GAPS) await t.client.exec(q);
  };
  const item = async (
    catalog: string,
    name: string,
    parentId: string | null = null,
    id?: string,
  ) =>
    (
      await t.db
        .insert(s.catalogItems)
        .values({ userId: user, catalog, name, parentId, ...(id ? { id } : {}) })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const voce = async (status: "done" | "planned" = "done") =>
    (
      await t.db
        .insert(s.entries)
        .values({ userId: user, kind: "meal", day: "2026-11-30", status })
        .returning({ id: s.entries.id })
    )[0]!.id;
  let pos = 0;
  const riga = async (
    entryId: string,
    itemId: string,
    productId: string | null = null,
    formatId: string | null = null,
  ) =>
    (
      await t.db
        .insert(s.entryLines)
        .values({
          userId: user,
          entryId,
          position: pos++,
          itemId,
          productId,
          formatId,
          name: "x",
          quantity: "60",
          unit: "g",
        })
        .returning({ id: s.entryLines.id })
    )[0]!.id;
  const line = async (id: string) =>
    (await t.db.select().from(s.entryLines).where(eq(s.entryLines.id, id)))[0]!;

  it("fills only one answer, leaves the rest, takes his picks by id, writes the prices once; twice = once", async () => {
    // one marca, one confezione → both
    const avena = await item("food", "Fiocchi d'avena");
    const lidl = await item("product", "Lidl", avena);
    const l500 = await item("format", "500 g", lidl);
    // two marche, one used → that one; its confezione the only one used
    const pollo = await item("food", "Petto di pollo");
    const aia = await item("product", "Aia", pollo);
    await item("product", "Amadori", pollo);
    const aia1 = await item("format", "1 kg", aia);
    await item("format", "400 g", aia);
    // two marche never used; no marca → left
    const mandorle = await item("food", "Mandorle");
    await item("product", "A", mandorle);
    await item("product", "B", mandorle);
    const acqua = await item("food", "Acqua");
    // his picks, by their real ids (Q-317)
    const noci = await item("food", "Noci", null, "3e2282db-2ab9-5789-b831-27889c3b2480");
    await item("product", "Fruttabella", noci);
    const alesto = await item(
      "product",
      "Alesto",
      noci,
      "deadd8fe-f15a-4a1b-acfd-564db61c59c6",
    );
    const a200 = await item(
      "format",
      "200 g",
      alesto,
      "41da0691-671a-45a8-a8f6-d6da1af9f688",
    );
    const gnocchi = await item(
      "food",
      "Gnocchi",
      null,
      "f00ae2e6-28c8-55c8-9875-8bffe925d6b1",
    );
    const nonna = await item(
      "product",
      "Nonna Mia",
      gnocchi,
      "50f70ca2-c8c6-5982-afc9-cee3046ce18f",
    );
    const gA = await item("format", "gnocchi", nonna);
    const gB = await item(
      "format",
      "gnocchetti",
      nonna,
      "78abfe24-93be-5d18-b7b1-732ee0d7c050",
    );
    // a priced confezione of his receipts (Q-311), by its real id
    const latte = await item("food", "Latte");
    const ll = await item("product", "Lidl", latte);
    const l1 = await item("format", "1 l", ll, "24ad909b-1cd5-5ec3-a326-7ba1ac8f6ed1");

    // W-78 (L): the crema's marca is Esselunga's, renamed by its id
    const crema = await item("food", "Crema 100% nocciole");
    const cremaM = await item(
      "product",
      "marca non indicata",
      crema,
      "773b0a6a-c05c-5861-bab1-c4b3a10ad43e",
    );
    const otherM = await item(
      "product",
      "marca non indicata",
      await item("food", "Pistacchi"),
    );
    const e = await voce();
    await riga(e, pollo, aia, aia1);
    await riga(e, gnocchi, nonna, gA);
    await riga(e, gnocchi, nonna, gB);
    const oldGnocchi = await riga(e, gnocchi, nonna); // 0012 left it: two used
    const rAvena = await riga(await voce("planned"), avena);
    const rPollo = await riga(e, pollo);
    const rMandorle = await riga(e, mandorle);
    const rAcqua = await riga(e, acqua);
    const rNoci = await riga(e, noci);
    const rGnocchi = await riga(e, gnocchi);

    // a pasto archived with two ingredients without a confezione
    const pasto = await item("recipe", "Porridge");
    await t.db
      .update(s.catalogItems)
      .set({ archivedAt: new Date() })
      .where(eq(s.catalogItems.id, pasto));
    await t.db.insert(s.catalogParts).values([
      { userId: user, itemId: pasto, position: 0, partItemId: avena, defaults: {} },
      {
        userId: user,
        itemId: pasto,
        position: 1,
        partItemId: gnocchi,
        defaults: { preferredProduct: nonna },
      },
      { userId: user, itemId: pasto, position: 2, partItemId: mandorle, defaults: {} },
    ]);

    await run();
    await run();

    expect(await line(rAvena)).toMatchObject({ productId: lidl, formatId: l500 });
    expect(await line(rPollo)).toMatchObject({ productId: aia, formatId: aia1 });
    expect(await line(rMandorle)).toMatchObject({ productId: null, formatId: null });
    expect(await line(rAcqua)).toMatchObject({ productId: null, formatId: null });
    expect(await line(rNoci)).toMatchObject({ productId: alesto, formatId: a200 });
    expect(await line(rGnocchi)).toMatchObject({ productId: nonna, formatId: gB });
    expect((await line(oldGnocchi)).formatId).toBeNull();

    const parts = await t.db
      .select({ position: s.catalogParts.position, defaults: s.catalogParts.defaults })
      .from(s.catalogParts)
      .where(eq(s.catalogParts.itemId, pasto));
    expect(parts.sort((a, b) => a.position - b.position).map((p) => p.defaults)).toEqual([
      { preferredProduct: lidl, preferredFormat: l500 },
      { preferredProduct: nonna, preferredFormat: gB },
      {},
    ]);

    const names = await t.db
      .select({ id: s.catalogItems.id, name: s.catalogItems.name })
      .from(s.catalogItems)
      .where(eq(s.catalogItems.userId, user));
    const nameOf = new Map(names.map((n) => [n.id, n.name]));
    expect([nameOf.get(cremaM), nameOf.get(otherM)]).toEqual([
      "Esselunga",
      "marca non indicata",
    ]);

    const prices = await t.db
      .select()
      .from(s.priceObservations)
      .where(eq(s.priceObservations.formatId, l1));
    expect(prices.length).toBeGreaterThan(0);
    expect(
      new Set(prices.map((p) => `${p.shop} ${p.source} ${p.unit} ${p.packageQty}`)),
    ).toEqual(new Set(["Lidl import ml 1000.00"]));
    expect(new Set(prices.map((p) => p.day)).size).toBe(prices.length);
  });
});

const STATI = repair("0014_data_repair_stati");

describe("data repair FD-96, Q-331 (a), Q-332 (a), Q-329 (a): cooked folded into the cottura stati", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let user: string;
  beforeAll(async () => {
    t = await createTestDb();
    user = await createTestUser(t.db, "st@example.test");
  });
  afterAll(() => t.close());

  const run = async () => {
    for (const q of STATI) await t.client.exec(q);
  };
  const item = async (name: string) =>
    (
      await t.db
        .insert(s.catalogItems)
        .values({ userId: user, catalog: "food", name })
        .returning({ id: s.catalogItems.id })
    )[0]!.id;
  const r6 = (row: string, pct: number) =>
    "its cibo's own value (estimate: valori tipici di composizione ) × USDA retention factors R6 " +
    row +
    " " +
    pct +
    "%";

  it("his shapes: the R6 row's % as the cibo's own factor, the riga's cottura, the tag gone; twice = once", async () => {
    const patate = await item("Patate");
    const cipolla = await item("Cipolla");
    const misurato = await item("Ceci misurati");
    const BOIL = "3308 «POTATOES,BOILED(PARED)DRAIN»";
    await t.db.insert(s.catalogValues).values([
      { userId: user, itemId: patate, field: "vitC", num: "20" },
      {
        userId: user,
        itemId: patate,
        field: "cooked.vitC",
        num: "15",
        source: r6(BOIL, 75),
      },
      {
        userId: user,
        itemId: patate,
        field: "cooked.na",
        num: "5",
        source: r6(BOIL, 100),
      },
      { userId: user, itemId: patate, field: "cooked.kcal", num: "77", source: "typed" },
      { userId: user, itemId: patate, field: "edible", num: "83" },
      { userId: user, itemId: patate, field: "fibreTypes", text: "resistant_starch" },
      {
        userId: user,
        itemId: cipolla,
        field: "cooked.folate",
        num: "7",
        source: r6("3460 «VEG,ROOTS,ETC,SAUTEED»", 70),
      },
      // measured, no R6 row named: kept as it is, never lost
      {
        userId: user,
        itemId: misurato,
        field: "cooked.kcal",
        num: "120",
        source: "typed",
      },
      {
        userId: user,
        itemId: misurato,
        field: "fibreTypes",
        text: "resistant_starch,gos",
      },
    ]);
    const [e] = await t.db
      .insert(s.entries)
      .values({ userId: user, kind: "meal", day: "2026-11-30", status: "done" })
      .returning({ id: s.entries.id });
    const riga = async (itemId: string, position: number) =>
      (
        await t.db
          .insert(s.entryLines)
          .values({
            userId: user,
            entryId: e!.id,
            position,
            itemId,
            name: "x",
            quantity: "60",
            unit: "g",
          })
          .returning({ id: s.entryLines.id })
      )[0]!.id;
    const p = await riga(patate, 0);
    const m = await riga(misurato, 1);
    for (const lineId of [p, m])
      await t.db.insert(s.entryLineValues).values([
        { userId: user, lineId, field: "cooked", num: "1" },
        { userId: user, lineId, field: "kcal", num: "77" },
      ]);
    await run();
    await run();
    const cat = async (id: string) =>
      Object.fromEntries(
        (
          await t.db.select().from(s.catalogValues).where(eq(s.catalogValues.itemId, id))
        ).map((v) => [v.field, v.num === null ? v.text : Number(v.num)]),
      );
    const lv = async (id: string) =>
      Object.fromEntries(
        (
          await t.db
            .select()
            .from(s.entryLineValues)
            .where(eq(s.entryLineValues.lineId, id))
        ).map((v) => [v.field, Number(v.num)]),
      );
    // 75 % kept: its own factor, sourced; 100 % is the gruppo's anyway; cooked.* gone
    expect(await cat(patate)).toEqual({ vitC: 20, edible: 83, "stato.lessato.vitC": 75 });
    const [src] = await t.db
      .select({ source: s.catalogValues.source })
      .from(s.catalogValues)
      .where(eq(s.catalogValues.field, "stato.lessato.vitC"));
    expect(src!.source).toBe("USDA R6 3308 «POTATOES,BOILED(PARED)DRAIN»");
    expect(await cat(cipolla)).toEqual({ "stato.inPadella.folate": 70 });
    // the riga: its cottura and its share, its numbers as they were
    expect(await lv(p)).toEqual({
      "stato.lessato": 1,
      "stato.parteEdibile": 83,
      kcal: 77,
    });
    // no R6 row: nothing moved, nothing deleted; the tag with others stays
    expect(await cat(misurato)).toEqual({
      "cooked.kcal": 120,
      fibreTypes: "resistant_starch,gos",
    });
    expect(await lv(m)).toEqual({ cooked: 1, kcal: 77 });
  });
});
