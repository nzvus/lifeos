// W-201: the food audit's rules, on made-up foods.
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { audit, farOut, reference, weightOf } from "./audit-foods-rules";

const USDA = "USDA FDC 170393";
const OFF = "Open Food Facts 4335619031630";

/** An export's tables from rows written short: [id, catalog, name, parent, { field: value }]. */
const tables = (rows, more = {}) => ({
  catalog_items: rows.map(([id, catalog, name, parentId, , at = {}]) => ({
    id,
    catalog,
    name,
    parentId,
    archivedAt: null,
    deletedAt: null,
    ...at,
  })),
  catalog_values: rows.flatMap(([itemId, , , , values]) =>
    Object.entries(values).map(([field, given]) => {
      const [v, source = USDA] = Array.isArray(given) ? given : [given];
      const word = typeof v === "string";
      return {
        itemId,
        field,
        num: word ? null : String(v),
        text: word ? v : null,
        source,
      };
    }),
  ),
  price_observations: [],
  entry_lines: [],
  ...more,
});
const kindsOf = (found) => found.map((f) => [f.kind, f.item, f.field]);
const MILK = { group: "dairy", unit: "g", protein: 8, carbs: 5, fat: 0.1 };
/** Nine dairy foods, milks to cheeses: 110 to 900 mg of calcium, each on its own dry matter. */
const DAIRY = [110, 115, 120, 125, 130, 500, 780, 850, 900].map((ca, n) => [
  `d${n}`,
  "food",
  `Formaggio finto ${n}`,
  null,
  { ...MILK, protein: ca > 200 ? 30 : 4, fat: ca > 200 ? 25 : 3, ca },
]);

describe("a value its group cannot hold (W-201)", () => {
  it("names the milk's calcium of 2000, with its marca's 120 to put there", () => {
    const found = audit(
      tables([
        ...DAIRY,
        ["m", "food", "Latte finto", null, { ...MILK, ca: [2000, "typed"] }],
        ["l", "product", "Marca", "m", { ca: [120, OFF] }],
      ]),
    );
    expect(kindsOf(found)).toEqual([
      ["group", "Latte finto", "ca"],
      ["marca", "Latte finto", "ca"],
      ["source", "Latte finto", "ca"],
    ]);
    for (const f of found.slice(0, 2))
      expect(f).toMatchObject({
        now: "2000",
        proposed: { value: "120", source: `its marca Marca: ${OFF}` },
      });
  });

  it("leaves a cheese's 900 and a milk's 120, and a group too small to have a spread", () => {
    const milk = (ca) => ["m", "food", "Latte finto", null, { ...MILK, ca }];
    expect(audit(tables([...DAIRY, milk(120)]))).toEqual([]);
    expect(audit(tables([...DAIRY.slice(0, 7), milk(2000)]))).toEqual([]);
  });

  it("asks both the far fence and twice the next", () => {
    const peers = [10, 10, 11, 11, 12, 12, 13, 13];
    expect(farOut(27, peers)).toBe(true);
    expect(farOut(25, peers)).toBe(false); // past the fence, under twice 13
    expect(farOut(27, [...peers, 14])).toBe(false);
    expect(farOut(5, [0, 0, 0, 0, 0, 0, 0, 0])).toBe(false); // no spread to compare with
  });
});

describe("a marca against its cibo", () => {
  const food = (values) => ["f", "food", "Zuppa finta", null, { unit: "g", ...values }];

  it("a cibo's value outside the label's tolerance of every marca", () => {
    const of = (own, ...brands) =>
      audit(
        tables([
          food({ carbs: own }),
          ...brands.map((carbs, n) => [`b${n}`, "product", `M${n}`, "f", { carbs }]),
        ]),
      ).map((f) => f.kind);
    expect(of(30, 5)).toEqual(["marca"]);
    expect(of(6, 5)).toEqual([]);
    expect(of(30, 5, 29)).toEqual([]);
  });

  it("a copy whose cibo changed since, and one that lost its source", () => {
    const brand = {
      mg: [35, `its cibo's own value (${USDA})`],
      salt: [0.7, "typed"],
      fat: [2, "typed"],
    };
    const found = audit(
      tables([
        food({ mg: 20, salt: 0.7, fat: [2, "v1"] }),
        ["b", "product", "M", "f", brand],
      ]),
    );
    expect(found.filter((f) => f.item.includes("›"))).toMatchObject([
      { kind: "copy", field: "mg", now: "35", proposed: { value: "20", source: USDA } },
      { kind: "lostSource", field: "salt", proposed: { value: "0.7", source: USDA } },
      { kind: "source", field: "fat", why: expect.stringMatching(/^typed/) },
    ]);
  });
});

describe("values of another nature or limit", () => {
  const food = (values) => ["f", "food", "Zuppa finta", null, values];

  it("limits, FD-08's doubts once, a stored sodium, and what the fill files name", () => {
    const water = (num, source) => ({
      fill: [{ cibo: "Zuppa finta", field: "water", num, source }],
    });
    const found = audit(
      tables([
        food({ unit: "g", carbs: 5, sugars: 9, water: 180, na: 40, dose: [30, "typed"] }),
        ["b", "product", "M", "f", { protein: 3 }],
      ]),
      reference([water("81", USDA), water("80", "a guess")]),
    );
    expect(kindsOf(found)).toEqual([
      ["limit", "Zuppa finta", "water"],
      ["unread", "Zuppa finta", "na"],
      ["doubt", "Zuppa finta", "sugars + carbs"],
    ]);
    expect(found[0].proposed).toEqual({ value: "81", source: USDA });
  });

  it("carbs that hold the fibre too: the cited US row's whole carbs (W-201)", () => {
    const row = "USDA SR Legacy 101 «Pasta, dry»";
    const rows = {
      "USDA SR Legacy 101": { name: "Pasta, dry", carbs: 73.4, fibre: 9.2 },
    };
    const of = (carbs) =>
      audit(
        tables([food({ unit: "g", carbs: [carbs, row], fibre: [9.2, row] })]),
        new Map(),
        rows,
      );
    expect(of(73.4)).toMatchObject([
      { kind: "row", field: "carbs", proposed: { value: "64.2", source: row } },
    ]);
    expect(of(64.2)).toEqual([]);
  });

  it("a confezione: a word for its name, no size, another weight, unit or price", () => {
    const g = { unit: "g" };
    const found = audit(
      tables(
        [
          food(g),
          ["b", "product", "M", "f", {}],
          ["k0", "format", "1.500 g", "b", { ...g, size: 1500, barcode: "40170725" }],
          ["k1", "format", "grosso", "b", { ...g, size: 1000 }],
          ["k2", "format", "confezione", "b", { ...g, barcode: "123" }],
          ["k3", "format", "500 g", "b", { ...g, size: 400 }],
          ["k4", "format", "1 l", "b", { size: 1000, unit: "ml" }],
          ["k5", "format", "fino", "b", {}, { deletedAt: "2026-12-01" }],
        ],
        {
          price_observations: [
            { formatId: "k0", packageQty: "1500", unit: "g" },
            { formatId: "k1", packageQty: "800", unit: "g" },
          ],
          entry_lines: [
            { itemId: "f", unit: "g" },
            { itemId: "f", unit: "ml" },
          ],
        },
      ),
    );
    const at = (end) =>
      found.filter((f) => f.item.endsWith(end)).map((f) => `${f.kind} ${f.field}`);
    expect(at("1.500 g")).toEqual([]);
    expect(at("grosso")).toEqual(["packWord name", "packSize price"]);
    expect(at("confezione")).toEqual([
      "packWord name",
      "packSize size",
      "barcode barcode",
    ]);
    expect(at("› 500 g")).toEqual(["packSize size"]);
    expect(at("1 l")).toEqual(["unit unit"]);
    expect(at("finta")).toEqual(["unit righe"]);
    expect(at("fino")).toEqual([]);
  });

  it("reads a weight as the app writes it", () => {
    expect(weightOf("4.000\u00a0g")).toEqual({ amount: 4000, unit: "g" });
    expect(weightOf("1,5 L")).toEqual({ amount: 1500, unit: "ml" });
    expect(weightOf("1.5 kg")).toEqual({ amount: 1500, unit: "g" });
    expect(weightOf("grosso")).toBeNull();
  });
});

it("refuses to write the findings inside a checkout: the repo is public", () => {
  const r = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/audit-foods.ts", "x.json", "--out", "scripts/w201-out"],
    { encoding: "utf8" },
  );
  expect(r.status).toBe(2);
  expect(r.stderr).toMatch(/git checkout/);
});
