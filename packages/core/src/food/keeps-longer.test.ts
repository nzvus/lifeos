import { describe, expect, it } from "vitest";
import type { DayItem } from "../day";
import { item, line } from "../day/test-day";
import { gramsPer100, keepsLonger } from "./keeps-longer";

type Line = {
  item?: string | null;
  g: number;
  /** Per 100 g. */
  kcal?: number;
  values?: Record<string, string>;
};
let n = 0;
const meal = (lines: Line[], of: Partial<DayItem> = {}): DayItem =>
  item("meal", {
    id: `m${++n}`,
    subcategory: "dinner",
    lines: lines.map(({ item: itemId = "stew", g, kcal, values }) =>
      line(
        "x",
        String(g),
        {
          ...(kcal === undefined ? {} : { kcal: String(kcal) }),
          ...values,
        },
        { itemId },
      ),
    ),
    ...of,
  });

const foods = new Map<string, Record<string, string>>([
  ["stew", { group: "veg", water: "80" }],
  ["bread", { group: "bakery", water: "30" }],
  ["beans", { group: "legumes", water: "10" }],
  ["orange", { group: "fruit", edible: "70", water: "90" }],
  ["coffee", { group: "drinks", water: "99" }],
  ["milk", { group: "dairy", water: "90" }],
  ["tap", {}],
]);
/** `g` grams that bring `kcal` in all, one food. */
const one = (g: number, kcal: number, of: Partial<DayItem> = {}, values = {}) =>
  meal([{ g, kcal: (kcal * 100) / g, values }], of);
const grams = (...lines: Line[]) => gramsPer100(meal(lines), foods);
const says = (m: DayItem, eaten: DayItem[]) => keepsLonger(m, eaten, foods) !== null;

describe("the grams eaten per 100 kcal (FD-51, W-268)", () => {
  it("all its lines, its servings changing nothing", () => {
    // 300 g at 50 = 150 kcal, 100 g at 250 = 250: 400 g for 400 kcal
    const lines = [
      { g: 300, kcal: 50 },
      { item: "bread", g: 100, kcal: 250 },
    ];
    expect(grams(...lines)).toBe(100);
    expect(gramsPer100(meal(lines, { values: { servings: "2" } }), foods)).toBe(100);
  });
  it("after the peel: the line's own share, else its food's when it was logged before the preps", () => {
    const orange = { item: "orange", g: 200, kcal: 35 };
    // 140 g eaten for 70 kcal
    expect(grams(orange)).toBeCloseTo(200, 9);
    const at = (v: string) => grams({ ...orange, values: { "stato.parteEdibile": v } });
    expect(at("50")).toBeCloseTo(100 / 0.7, 9);
    expect(at("100")).toBeCloseTo(200 / 0.7, 9);
  });
  it("after the cottura's yield, per gram eaten; a cottura with none leaves it as logged", () => {
    // 100 g of dry beans, 350 kcal: boiled 247 g; «in umido» has no yield
    const beans = { item: "beans", g: 100, kcal: 350 };
    const by = (prep: string) => grams({ ...beans, values: { [prep]: "1" } });
    expect(by("stato.lessato")).toBeCloseTo(24700 / 350, 9);
    expect(by("stato.inUmido")).toBeCloseTo(10000 / 350, 9);
    // the peel first: 50 g eaten of 100, a pan keeps 46 % of vegetables
    const both = { "stato.parteEdibile": "50", "stato.inPadella": "1" };
    expect(grams({ g: 100, kcal: 20, values: both })).toBeCloseTo(2300 / 20, 9);
  });
  it("a drink with no energy weighs nothing, one with energy its grams", () => {
    const bread = { item: "bread", g: 100, kcal: 250 };
    expect(grams(bread, { item: "coffee", g: 200, kcal: 2 })).toBeCloseTo(10000 / 254, 9);
    expect(grams(bread, { item: "tap", g: 300, kcal: 0 })).toBe(40);
    expect(grams(bread, { item: "milk", g: 250, kcal: 60 })).toBe(87.5);
    // no drink: a light vegetable is food
    expect(grams(bread, { g: 100, kcal: 4 })).toBeCloseTo(20000 / 254, 9);
  });
  it("not known, never guessed: a rough food with no weight, no kcal, a food not in hand", () => {
    const bread = { item: "bread", g: 100, kcal: 250 };
    const rough = { item: null, g: 100, kcal: 500 };
    expect(grams(bread, rough)).toBeNull();
    // with the weight typed it counts: 100 + 400 g for 750 kcal
    expect(grams(bread, { ...rough, values: { grams: "400" } })).toBeCloseTo(
      50000 / 750,
      9,
    );
    expect(grams(bread, { g: 100 })).toBeNull();
    expect(grams(bread, { item: "gone", g: 100, kcal: 50 })).toBeNull();
    expect(grams({ item: "coffee", g: 200, kcal: 2 })).toBeNull();
  });
});

describe("«ti tiene di più» against the usual pasto like it (FD-51, W-268)", () => {
  const usual = () => [one(400, 400), one(400, 400), one(400, 400)];

  it("said over a fifth heavier, not at a fifth", () => {
    expect(says(one(480, 400), usual())).toBe(false);
    expect(says(one(481, 400), usual())).toBe(true);
  });
  it("alike within 15 % of its kcal, both ways, and of its ruolo", () => {
    const near = (kcal: number) => [one(400, 400), one(400, 400), one(kcal, kcal)];
    for (const kcal of [340, 460]) expect(says(one(600, 400), near(kcal))).toBe(true);
    for (const kcal of [339, 461]) expect(says(one(600, 400), near(kcal))).toBe(false);
    const lunch = [...usual().slice(1), one(400, 400, { subcategory: "lunch" })];
    expect(says(one(600, 400), lunch)).toBe(false);
  });
  it("three alike at least, never itself, only the done", () => {
    const m = one(600, 400);
    expect(says(m, usual().slice(1))).toBe(false);
    expect(says(m, [...usual().slice(1), m])).toBe(false);
    expect(says(m, [...usual(), m])).toBe(true);
    for (const status of ["planned", "skipped"] as const)
      expect(says(m, [...usual().slice(1), one(400, 400, { status })])).toBe(false);
    const { kind } = item("supplement");
    expect(says(m, [...usual().slice(1), one(400, 400, { kind })])).toBe(false);
  });
  it("the median: one odd pasto of three moves nothing", () => {
    const odd = [...usual().slice(1), one(4000, 400)];
    expect(says(one(481, 400), odd)).toBe(true);
    // two of four: the middle is (100 + 200) / 2 = 150 g, a fifth over it 180
    const four = [...usual().slice(1), one(800, 400), one(800, 400)];
    expect(says(one(720, 400), four)).toBe(false);
    expect(says(one(721, 400), four)).toBe(true);
  });
  it("silent with no ruolo, or one of its parts not weighed", () => {
    expect(says(one(600, 400, { subcategory: null }), usual())).toBe(false);
    const rough = meal([
      { g: 500, kcal: 60 },
      { item: null, g: 100, kcal: 100 },
    ]);
    expect(says(rough, usual())).toBe(false);
    // and such a one is none of the three
    const weightless = meal([{ item: null, g: 100, kcal: 400 }]);
    expect(says(one(600, 400), [...usual().slice(1), weightless])).toBe(false);
  });

  // bread with fibre: 160 g, 400 kcal: per 100 kcal 40 g, 12 g of water, 1 g of fibre
  const bread = (fibre = "2.5"): Line => ({
    item: "bread",
    g: 160,
    kcal: 250,
    values: { fibre },
  });
  const breads = () => [meal([bread()]), meal([bread()]), meal([bread()])];
  /** The same kcal in `g` grams of `item`, `fibre` grams in all. */
  const other = (item: string, g: number, fibre: number): DayItem =>
    meal([{ item, g, kcal: 40000 / g, values: { fibre: String((fibre * 100) / g) } }]);

  it("names the water and the fibre only where it has more", () => {
    const why = (m: DayItem) => keepsLonger(m, breads(), foods);
    // 300 g of stew: 60 g of water per 100 kcal; fibre 8 g in all, 2 per 100 kcal
    expect(why(other("stew", 300, 8))).toEqual({ water: true, fibre: true });
    expect(why(other("stew", 300, 4))).toEqual({ water: true, fibre: false });
    // 200 g of dry beans: 5 g of water
    expect(why(other("beans", 200, 8))).toEqual({ water: false, fibre: true });
    expect(why(other("beans", 200, 4))).toEqual({ water: false, fibre: false });
  });
  it("a tenth of a gram more is more, less is not", () => {
    const fibre = (g: number) => keepsLonger(other("beans", 200, g), breads(), foods);
    expect(fibre(4.4)!.fibre).toBe(true);
    expect(fibre(4.36)!.fibre).toBe(false);
  });
  it("what is not known is never «more»: its own counts for what it is, the others' must be whole", () => {
    const m = other("stew", 300, 8);
    const blank = () => meal([{ item: "bread", g: 160, kcal: 250 }]);
    expect(keepsLonger(m, [...breads().slice(1), blank()], foods)).toEqual({
      water: true,
      fibre: false,
    });
    // its own bread says no fibre: the stew's 8 g alone are more than theirs
    const half = meal([
      { item: "stew", g: 300, kcal: 200 / 3, values: { fibre: "2.67" } },
      { item: "bread", g: 80, kcal: 250 },
    ]);
    expect(keepsLonger(half, breads(), foods)).toEqual({ water: true, fibre: true });
  });
  it("the water of a drink with no energy is no reason", () => {
    const coffee = { item: "coffee", g: 300, kcal: 0 };
    const m = meal([
      { item: "beans", g: 200, kcal: 200, values: { fibre: "2" } },
      coffee,
    ]);
    expect(keepsLonger(m, breads(), foods)).toEqual({ water: false, fibre: false });
  });
});
