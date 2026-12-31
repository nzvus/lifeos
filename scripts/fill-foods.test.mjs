// W-201: what a fill writes on a new marca, run whole on a made-up account in a folder of its own.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as s from "../packages/core/src/db/schema";
import { createLocalDb } from "../packages/core/src/db/client";

const EMAIL = "fill@example.test";
const OFF = "Open Food Facts 4335619031630, read 14 Dec 2026";
const USDA = "USDA SR Legacy 170393 «Carrots, raw»";

let dir;

/** Opens the folder's database, does `f`, closes it: PGlite takes one owner at a time. */
const withDb = async (f) => {
  const db = await createLocalDb(path.join(dir, "db"));
  try {
    return await f(db);
  } finally {
    await db.$client.close();
  }
};
const fill = (data) => {
  const file = path.join(dir, "data.json");
  fs.writeFileSync(file, JSON.stringify({ fill: [], brands: [], ...data }));
  const { DATABASE_URL: _, ...env } = process.env;
  return execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/fill-foods.ts", file, "--email", EMAIL, "--write"],
    {
      env: { ...env, PGLITE_DIR: path.join(dir, "db") },
      encoding: "utf8",
      stdio: "pipe",
    },
  );
};
/** A brand's values as [number, source, confidence] by field. */
const valuesOf = (brand) =>
  withDb(async (db) => {
    const rows = await db
      .select({ v: s.catalogValues })
      .from(s.catalogValues)
      .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogValues.itemId))
      .where(eq(s.catalogItems.name, brand));
    return Object.fromEntries(
      rows.map(({ v }) => [v.field, [Number(v.num), v.source, Number(v.confidence)]]),
    );
  });

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "fill-foods-"));
  await withDb(async (db) => {
    const [u] = await db
      .insert(s.user)
      .values({ name: "fill", email: EMAIL })
      .returning({ id: s.user.id });
    const [food] = await db
      .insert(s.catalogItems)
      .values({ userId: u.id, catalog: "food", name: "Zuppa finta" })
      .returning({ id: s.catalogItems.id });
    await db.insert(s.catalogValues).values([
      { userId: u.id, itemId: food.id, field: "unit", text: "g" },
      { userId: u.id, itemId: food.id, field: "kcal", num: "50", source: "v1" },
      {
        userId: u.id,
        itemId: food.id,
        field: "salt",
        num: "0.7",
        source: USDA,
        confidence: "0.8",
      },
      { userId: u.id, itemId: food.id, field: "fat", num: "2" },
    ]);
  });
}, 120_000);
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("a marca made by a fill keeps its values' sources (W-201)", () => {
  const copied = {
    kcal: [50, "v1", 1],
    salt: [0.7, USDA, 0.8],
    fat: [2, "typed", 1],
  };

  it("copied from its cibo, by each step that makes one; its own label names its source", async () => {
    fill({
      brands: [
        { cibo: "Zuppa finta", name: "Una", estimates: {} },
        {
          cibo: "Zuppa finta",
          name: "Due",
          estimates: {},
          label: { kcal: "61" },
          labelSource: OFF,
        },
      ],
      prices: [
        {
          cibo: "Zuppa finta",
          marca: "Tre",
          size: 500,
          unit: "g",
          cents: 120,
          day: "2026-12-01",
          source: "receipt",
        },
      ],
      packs: [{ cibo: "Zuppa finta", marca: "Quattro", size: 250, unit: "g", why: "x" }],
    });
    expect(await valuesOf("Una")).toEqual(copied);
    expect(await valuesOf("Due")).toEqual({ kcal: [61, OFF, 0.8] });
    expect(await valuesOf("Tre")).toEqual(copied);
    expect(await valuesOf("Quattro")).toEqual(copied);
  }, 120_000);

  it("a label corrected in the same run is copied with its new source", async () => {
    fill({
      label: [{ cibo: "Zuppa finta", values: { salt: "0.5" }, source: OFF }],
      brands: [{ cibo: "Zuppa finta", name: "Cinque", estimates: {} }],
    });
    expect(await valuesOf("Cinque")).toEqual({ ...copied, salt: [0.5, OFF, 0.8] });
  }, 120_000);

  it("a marca's label read again gives a number with no source the label's, and keeps a named one", async () => {
    fill({
      label: [
        {
          cibo: "Zuppa finta",
          marca: "Una",
          values: { kcal: "50", fat: "2", salt: "0.7" },
          source: OFF,
        },
      ],
    });
    expect(await valuesOf("Una")).toEqual({
      kcal: [50, OFF, 0.8],
      fat: [2, OFF, 0.8],
      salt: [0.7, USDA, 0.8],
    });
  }, 120_000);

  it("a marca's label with no source is refused before anything is written", async () => {
    expect(() =>
      fill({
        brands: [
          { cibo: "Zuppa finta", name: "Sei", estimates: {}, label: { kcal: "61" } },
        ],
      }),
    ).toThrow(/name no row/);
    expect(await valuesOf("Sei")).toEqual({});
  }, 120_000);
});

describe("a pack named with a word, and a value that does not hold (W-201)", () => {
  it("the word goes to a marca of its own, the pack takes its weight, its line follows", async () => {
    const ids = await withDb(async (db) => {
      const [u] = await db.select().from(s.user);
      const [food] = await db
        .select()
        .from(s.catalogItems)
        .where(eq(s.catalogItems.name, "Zuppa finta"));
      const item = async (catalog, name, parentId) =>
        (
          await db
            .insert(s.catalogItems)
            .values({ userId: u.id, catalog, name, parentId })
            .returning()
        )[0].id;
      const brand = await item("product", "Nonna", food.id);
      const big = await item("format", "grande", brand);
      const small = await item("format", "piccola", brand);
      await item("format", "ignota", brand);
      await db.insert(s.catalogValues).values([
        { userId: u.id, itemId: brand, field: "salt", num: "0.9", source: OFF },
        ...[big, small].flatMap((itemId) => [
          { userId: u.id, itemId, field: "unit", text: "g" },
          { userId: u.id, itemId, field: "size", num: "1000" },
        ]),
      ]);
      const [entry] = await db
        .insert(s.entries)
        .values({ userId: u.id, kind: "meal", day: "2026-12-01", status: "done" })
        .returning();
      await db.insert(s.entryLines).values({
        userId: u.id,
        entryId: entry.id,
        position: 0,
        itemId: food.id,
        productId: brand,
        formatId: small,
        name: "Zuppa finta",
        quantity: "100",
        unit: "g",
      });
      return { brand, big, small };
    });
    const word = (pack, more) => ({
      cibo: "Zuppa finta",
      marca: "Nonna",
      pack,
      why: "x",
      ...more,
    });
    const data = {
      packWords: [
        word("grande"),
        word("piccola", { to: "Nonna piccola" }),
        word("ignota"),
      ],
    };
    expect(fill(data)).toMatch(/ignota: no size, to read on the pack/);
    const at = await withDb(async (db) => {
      const rows = await db.select().from(s.catalogItems);
      const of = (id) => rows.find((r) => r.id === id);
      const [line] = await db.select().from(s.entryLines);
      return {
        big: [of(ids.big).name, of(ids.big).parentId === ids.brand],
        small: [of(ids.small).name, of(of(ids.small).parentId).name],
        line: of(line.productId).name,
      };
    });
    expect(at).toEqual({
      big: ["1.000\u00a0g", true],
      small: ["1.000\u00a0g", "Nonna piccola"],
      line: "Nonna piccola",
    });
    expect(await valuesOf("Nonna piccola")).toEqual({ salt: [0.9, OFF, 1] });
    expect(fill(data)).toMatch(/0 to write/);
  }, 120_000);

  it("a value of a marca is corrected only while its source is the one named", async () => {
    const to = { cibo: "Zuppa finta", marca: "Nonna", field: "salt", num: "0.17" };
    fill({ correct: [{ ...to, was: "typed", source: USDA }] });
    expect((await valuesOf("Nonna")).salt).toEqual([0.9, OFF, 1]);
    fill({ correct: [{ ...to, was: OFF, source: USDA }] });
    expect((await valuesOf("Nonna")).salt).toEqual([0.17, USDA, 0.8]);
  }, 120_000);

  it("the water is filled, corrected and taken out, each listed as a change (W-248)", async () => {
    const at = { cibo: "Zuppa finta", field: "water" };
    const [CARROT, ONION] = [
      "USDA SR Legacy 170393 «Carrots, raw»",
      "USDA SR Legacy 170000 «Onions, raw»",
    ];
    const listed = () => withDb(async (db) => (await db.select().from(s.changes)).length);
    const start = await listed();
    const first = { fill: [{ ...at, num: "88.29", source: CARROT }] };
    expect(fill(first)).toMatch(/1 to write/);
    expect((await valuesOf("Zuppa finta")).water).toEqual([88.29, CARROT, 0.8]);
    expect(fill(first)).toMatch(/0 to write/);
    fill({ correct: [{ ...at, num: "89.11", was: CARROT, source: ONION }] });
    expect((await valuesOf("Zuppa finta")).water).toEqual([89.11, ONION, 0.8]);
    fill({ correct: [{ ...at, num: null, was: ONION, source: "taken out: no row" }] });
    expect((await valuesOf("Zuppa finta")).water).toBeUndefined();
    expect(await listed()).toBe(start + 3);
    const wrong = { ...at, num: "60", source: CARROT };
    expect(() => fill({ fill: [wrong] })).toThrow(/its row gives 88.29/);
  }, 120_000);

  const packValues = () =>
    withDb(async (db) => {
      const rows = await db
        .select({ v: s.catalogValues, brand: s.catalogItems.parentId })
        .from(s.catalogValues)
        .innerJoin(s.catalogItems, eq(s.catalogItems.id, s.catalogValues.itemId))
        .where(eq(s.catalogItems.name, "1.000\u00a0g"));
      const [brandRow] = await db
        .select()
        .from(s.catalogItems)
        .where(eq(s.catalogItems.name, "Nonna"));
      return Object.fromEntries(
        rows
          .filter((r) => r.brand === brandRow.id && r.v.num !== null)
          .map(({ v }) => [v.field, [Number(v.num), v.source]]),
      );
    });

  it("a pack's own label is written, corrected and taken out, its marca's kept (W-201)", async () => {
    const at = { cibo: "Zuppa finta", marca: "Nonna", pack: "1.000 g" };
    const size = { size: [1000, "typed"] };
    const label = { label: [{ ...at, values: { salt: "0.8" }, source: OFF }] };
    expect(fill(label)).toMatch(/1 to write/);
    expect(await packValues()).toEqual({ ...size, salt: [0.8, OFF] });
    expect(fill(label)).toMatch(/0 to write/);
    const to = { ...at, field: "salt" };
    fill({ correct: [{ ...to, num: "0.17", was: OFF, source: USDA }] });
    expect(await packValues()).toEqual({ ...size, salt: [0.17, USDA] });
    const out = { correct: [{ ...to, num: null, was: USDA, source: "taken out: x" }] };
    expect(fill(out)).toMatch(/1 to write/);
    expect(await packValues()).toEqual(size);
    expect(fill(out)).toMatch(/0 to write/);
    expect((await valuesOf("Nonna")).salt).toEqual([0.17, USDA, 0.8]);
    const gone = { ...to, pack: "2.000 g", num: "1", was: OFF, source: OFF };
    expect(fill({ correct: [gone] })).toMatch(/no cibo named: .*Nonna › 2\.000 g/);
  }, 120_000);

  it("the edible share is filled, kept, refused off its row and taken out (W-201)", async () => {
    const source = "USDA SR28 NDB 09433 «Clementines, raw»: refuse 23 %";
    const at = { cibo: "Zuppa finta", field: "edible" };
    const share = async () => (await valuesOf("Zuppa finta")).edible;
    const wrong = { fill: [{ ...at, num: "80", source }] };
    expect(() => fill(wrong)).toThrow(/its row gives 77/);
    expect(await share()).toBeUndefined();
    const right = { fill: [{ ...at, num: "77", source }] };
    expect(fill(right)).toMatch(/1 to write/);
    expect(await share()).toEqual([77, source, 0.8]);
    expect(fill(right)).toMatch(/0 to write/);
    fill({ correct: [{ ...at, num: null, was: source, source: "taken out: x" }] });
    expect(await share()).toBeUndefined();
  }, 120_000);

  it("a row of no table here, or a right row with another number, stops it, however written (W-282)", () => {
    const at = { cibo: "Zuppa finta", field: "vitC" };
    const run = (num, source) => () => fill({ fill: [{ ...at, num, source }] });
    const wrongRow = "USDA SR Legacy 999999 «Carrots, raw»";
    expect(run("5.9", wrongRow)).toThrow(/Zuppa finta · vitC = 5\.9: .*999999 is not in/);
    for (const row of ["USDA FDC 999999", "USDA FDC 170393 Carrots, raw", "CIQUAL 20047"])
      expect(run("59", row)).toThrow(new RegExp(`vitC = 59: a row not written.*${row}`));
    const right = "USDA SR Legacy 170393 «Carrots, raw»";
    expect(run("59", right)).toThrow(
      /vitC = 59: its row gives 5\.9 {2}\[USDA SR Legacy 170393/,
    );
    const twice = [
      { ...at, num: "59", source: right },
      { ...at, num: "5.9", source: right },
    ];
    expect(() => fill({ fill: twice })).toThrow(/vitC = 59: its row gives 5\.9/);
    const out = fill({
      fill: [
        { ...at, num: "5.9", source: right },
        { ...at, field: "ca", num: "20", source: "label Zuppa, photo 1 Dec" },
      ],
    });
    expect(out).toMatch(/1 of the file's 2 values have no table .*: label photo 1/);
    expect(out).toMatch(/2 to write/);
  }, 120_000);

  it("a number its row does not give stops the run", () => {
    const source = "USDA SR Legacy 170393 «Carrots, raw»";
    const fills = [{ cibo: "Zuppa finta", field: "vitC", num: "59", source }];
    expect(() => fill({ fill: fills })).toThrow(/do not hold[^]*its row gives 5.9/);
  }, 120_000);
});
