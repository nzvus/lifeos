// W-201, W-205, PRD-22: every value of the repo's own catalogue is its source's, and no label breaks
// its own sum.
import { describe, expect, it } from "vitest";
import { faults, fills, held, lookUp, sources } from "./food-values.ts";

const ROWS = {
  "USDA SR Legacy 101": {
    name: "Oranges, raw (Includes foods for USDA's Food Distribution Program)",
    carbs: 12.5,
    fibre: 2.2,
    vitC: 59.1,
    na: 100,
  },
  "USDA SR Legacy 102": { name: "Oranges, dried", vitC: 40 },
  "USDA SR28 NDB 09999": { name: "Oranges, raw", edible: 73 },
  "Open Food Facts 20005733": { name: "Cerneaux", kcal: 712, salt: 0.02, nova: 1 },
  "USDA retention factors R6 109": { name: "FRUIT,STEWED", vitC: 70 },
};
const one = (field, num, source, more = {}) =>
  faults(
    held([{ file: "f", fill: [{ cibo: "Arance", field, num, source }], ...more }]),
    ROWS,
  ).map((f) => `${f.kind} ${f.item} ${f.field}: ${f.why}`);
const OFF = "Open Food Facts 20005733 «Cerneaux»";
const rule = (n) =>
  `derived from its own ingredients «Arance» + rule NOVA group ${n} (Monteiro et al. 2019)`;
const RAW = "USDA SR Legacy 101 «Oranges, raw»";

describe("a value against the row it cites (W-201)", () => {
  it.each([
    ["vitC", "59.1", RAW],
    ["salt", "0.25", RAW],
    ["carbs", "10.3", RAW],
    ["vitC", "49.55", `mean of ${RAW} + USDA SR Legacy 102 «Oranges, dried»`],
    ["vitC", "41.37", `${RAW} × USDA retention factors R6 109 «FRUIT,STEWED» 70%`],
    ["kcal", "712", OFF],
    ["salt", "0.02", OFF],
    ["nova", "1", OFF],
    ["nova", "1", rule(1)],
    ["edible", "73", "USDA SR28 NDB 09999 «Oranges, raw»: refuse 27 % (peel)"],
    ["vitC", "88.65", `${RAW} · scaled to his fat ×1.5`],
  ])("%s %s holds", (f, n, s) => expect(one(f, n, s)).toEqual([]));

  it.each([
    ["vitC", "95.1", RAW, "value Arance vitC: its row gives 59.1"],
    // the US carbs hold the fibre
    ["carbs", "12.5", RAW, "value Arance carbs: its row gives 10.3"],
    ["zn", "1", RAW, "row Arance zn: the row holds no zn"],
    [
      "vitC",
      "40",
      "USDA SR Legacy 102 «Oranges, raw»",
      "row Arance vitC: USDA SR Legacy 102 is «Oranges, dried», not «Oranges, raw»",
    ],
    [
      "vitC",
      "4",
      "CREA 007310 «Arance»",
      "row Arance vitC: CREA 007310 is not in food-sources.json",
    ],
    [
      "edible",
      "27",
      "USDA SR28 NDB 09999 «Oranges, raw»: refuse 27 % (peel)",
      "value Arance edible: its row gives 73",
    ],
    ["nova", "4", OFF, "value Arance nova: its row gives 1"],
    ["nova", "4", rule(1), "value Arance nova: its row gives 1"],
    ["kcal", "1", rule(1), "row Arance kcal: a NOVA rule gives no kcal"],
    ["vitC", "4", "valori tipici", "source Arance vitC: its source names no row"],
  ])("%s %s is a fault", (f, n, s, why) => expect(one(f, n, s)).toEqual([why]));
});

describe("a fill looked up before it is ready (W-282 (4))", () => {
  const look = (num, source) => {
    const r = lookUp(
      { file: "f", fill: [{ cibo: "Arance", field: "vitC", num, source }] },
      ROWS,
    );
    return r.refused[0]?.why ?? r.unproven[0]?.kind ?? "its row's";
  };
  it.each([
    ["59.1", RAW, "its row's"],
    ["59.1", `${RAW} (ANSES-CIQUAL 2020)`, "its row's"],
    ["4", "label Succo 1 l, per 100 g, photo 29 Nov (W-29)", "label photo"],
    ["4", "Open Food Facts 4335619031630 (Lidl label), read 14 Dec 2026", "barcode"],
    ["4", "his word 14 Dec: «credo sia 4»", "the user's word"],
    [
      "4",
      "derived from its own sugars + rule WHO free sugars (WHO 2015)",
      "own value + rule",
    ],
  ])("%s %s passes as %s", (n, s, kind) => expect(look(n, s)).toBe(kind));

  it.each([
    ["95.1", RAW, /its row gives 59.1/],
    ["59.1", "USDA SR Legacy 101", /not written/],
    ["59.1", `mean of ${RAW} + USDA SR Legacy 102`, /not written/],
    ["59.1", "label Succo, photo 29 Nov, as USDA SR Legacy 101", /not written/],
    ["4", "Open Food Facts 4335619031630", /names no day/],
    ["4", "label Succo, photo", /names no day/],
    ["4", "his word", /names no day/],
    ["4", `${RAW} · label saturates`, /the label's photo and its day/],
    ["4", "valori tipici", /names no row/],
    ["4", "valori tipici × USDA retention factors R6 109 «FRUIT,STEWED»", /names no row/],
    ["4 g", "label Succo, photo 29 Nov", /not a number/],
  ])("%s %s is refused", (n, s, why) => expect(look(n, s)).toMatch(why));
});

describe("a label against its own sum (FD-08)", () => {
  const photo = "label Zuppa, photo 1 Dec";
  const label = (values) => [{ cibo: "Zuppa", marca: "Una", values, source: photo }];
  const of = (values) =>
    faults(held([{ file: "f", label: label(values) }]), ROWS).map((f) => f.why);
  it("4·P + 4·C + 9·G + 2·F is its kcal, and 100 g hold no more", () => {
    const good = { kcal: "128", protein: "12", carbs: "0.5", fat: "8.7", fibre: "0" };
    expect(of(good)).toEqual([]);
    expect(of({ ...good, kcal: "280" })).toEqual(["its macros make 128 kcal"]);
    expect(of({ protein: "60", carbs: "50" })).toEqual([
      "protein + carbs: 110 g in 100 g",
    ]);
  });
});

describe("the fat kinds of a food against its fat (W-201)", () => {
  const rows = { "CIQUAL 101": { name: "Muffin", fat: 20, fat_mufa: 10, fat_sfa: 5 } };
  const of = (mufa, source) =>
    faults(
      held([
        {
          file: "f",
          fill: [
            { cibo: "Dolce", field: "fat_mufa", num: mufa, source },
            {
              cibo: "Dolce",
              field: "fat_sfa",
              num: "16",
              source: "CIQUAL 101 «Muffin» · label saturates",
            },
          ],
        },
      ]),
      rows,
    ).map((f) => f.why);
  it("all fitted to the whole fat beside the label's own saturates make too much", () => {
    expect(of("10", "CIQUAL 101 «Muffin» · scaled to his fat ×1")).toEqual([
      "its fat kinds make 26 g of 20 g of fat",
    ]);
    const left = "scaled to what the label's fat leaves without its saturates ×0.267";
    expect(of("2.67", `CIQUAL 101 «Muffin» · ${left}`)).toEqual([]);
  });
});

describe("the fills one after the other", () => {
  it("a correction wins, on a marca too; a value taken out is gone; a rename keeps the rest", () => {
    const left = held([
      {
        file: "a",
        fill: [
          { cibo: "Latte X", field: "ca", num: "2000", source: "s" },
          { cibo: "Latte X", field: "i", num: "9", source: "s" },
        ],
        brands: [
          {
            cibo: "Latte X",
            name: "Una",
            estimates: { ca: { num: "1", source: "s" } },
          },
        ],
      },
      {
        file: "b",
        renames: [{ cibo: "Latte X", to: "Latte" }],
        correct: [
          { cibo: "Latte", field: "ca", num: "120", was: "s", source: "t" },
          { cibo: "Latte", field: "i", num: null, was: "s", source: "t" },
          { cibo: "Latte", marca: "Una", field: "ca", num: "2", was: "s", source: "t" },
        ],
      },
    ]);
    expect(left.map((h) => [h.item, h.field, h.num])).toEqual([
      ["Latte", "ca", 120],
      ["Latte › Una", "ca", 2],
    ]);
  });
});

describe("a pack's own number", () => {
  it("is the pack's, not its marca's", () => {
    const at = { cibo: "Latte", marca: "Una", field: "salt", was: "s", source: "s" };
    const all = held([
      {
        file: "a",
        correct: [
          { ...at, num: "1" },
          { ...at, pack: "500 g", num: "2" },
        ],
      },
      { file: "b", correct: [{ ...at, pack: "500 g", num: null }] },
    ]);
    expect(all.map((h) => [h.item, h.num])).toEqual([["Latte › Una", 1]]);
  });
});

describe("the repo's catalogue (scripts/data)", () => {
  it("every value has its source's number, and no fault is left", () => {
    const all = held(fills());
    expect(all.length).toBeGreaterThan(2000);
    expect(
      faults(all, sources()).map(
        (f) => `${f.item} · ${f.field} = ${f.num}: ${f.why} [${f.file}]`,
      ),
    ).toEqual([]);
  });

  // the fills run before W-282's look-up; a new file has none, and these only shrink
  it("no fill but the old ones writes a value the look-up refuses", () => {
    const rows = sources();
    const left = fills().map((f) => [
      f.file.slice(11, -5),
      lookUp(f, rows).refused.length,
    ]);
    expect(Object.fromEntries(left.filter(([, n]) => n > 0))).toEqual({
      "2026-11-26": 108,
      "2026-11-26-q54": 11,
      "2026-11-26-r324": 4,
      "2026-11-30-q118": 80,
      "2026-12-12-barcodes": 9,
      "2026-12-12-doubts": 1,
      "2026-12-15-q545": 83,
      "2026-12-24-w201": 11,
    });
  });
});
