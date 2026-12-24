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
const OFF = "Open Food Facts 4335619031630";
const USDA = "USDA FDC 170393";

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
