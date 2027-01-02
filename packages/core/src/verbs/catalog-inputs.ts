/**
 * core/verbs/catalog-inputs.ts — the food catalog verbs' seeded random inputs (PAT-24, floors.md 5;
 * task 6a of change 2026-12-15-write-door). Only `test-catalog.ts` imports it.
 */
import { WAS, type TurnTo } from "../food/turn";
import { KIND_FIELDS } from "../food/kinds";
import { MICRO_FIELDS } from "../food/micros";
import { SOURCES } from "../food/source";
import { OWN_FACTOR_FIELDS } from "../food/states";
import { strayId, type Seeded } from "./property";

export const DAYS = ["2026-12-14", "2026-12-15"];
const T0 = Date.parse("2026-12-15T10:00:00Z");
const iso = (r: Seeded) => new Date(T0 + r.int(-600, 600) * 60_000).toISOString();

export type Item = { id: string; catalog: string; name: string; live: boolean };
/** What the inputs pick from: the owner's items now, and the other person's. */
export type Pool = { items: Item[]; theirs: Item[] };

/** An item of these catalogs: mostly a live one of his, now and then any, theirs or nothing. */
const anItem = (r: Seeded, p: Pool, ...catalogs: string[]) => {
  if (r.next() < 0.06) return r.pick(p.theirs).id;
  if (r.next() < 0.05) return strayId(r);
  const of = p.items.filter((i) => catalogs.includes(i.catalog));
  const live = of.filter((i) => i.live);
  return r.pick(live.length && r.next() < 0.85 ? live : of.length ? of : p.items).id;
};
const named = (p: Pool, name: string) => p.items.find((i) => i.name === name)?.id ?? "";
const aName = (r: Seeded, ...taken: string[]) =>
  r.next() < 0.2
    ? r.pick(taken)
    : `${r.pick(["Farro", "Èé nuovo", "Pane"])} ${r.int(1, 999)}`;
const aLine = (r: Seeded, p: Pool) => ({
  itemId: r.next() < 0.1 ? null : anItem(r, p, "food"),
  productId: r.pick([null, null, anItem(r, p, "product")]),
  name: "Riso",
  quantity: r.pick(["50", "120.5"]),
  unit: "g",
  per100: { kcal: "350", protein: "7" },
});
const aPart = (r: Seeded, p: Pool) => ({
  partItemId: anItem(r, p, "food", "recipe"),
  quantity: r.pick(["1", "80", null]),
  unit: r.pick([null, "g"]),
  defaults: r.pick([{}, { preferredProduct: anItem(r, p, "product") }]),
});
/** The values `setEstimate` writes and clears, but for his own factor. */
export const FIELDS = [...KIND_FIELDS.slice(0, 3), ...MICRO_FIELDS.slice(0, 3), "kcal"];

export const INPUTS: Record<string, (r: Seeded, p: Pool) => unknown> = {
  mergeItems: (r, p) => {
    const pair = r.pick([
      ["Latte", "Latte intero"],
      ["Riso", "Passata (Mutti)"],
      ["Lidl", "Granarolo"],
      // a meal into one that holds it
      ["Porridge (2)", "Porridge"],
    ]);
    return r.next() < 0.6
      ? { keepId: named(p, pair[0]!), goneId: named(p, pair[1]!), at: iso(r) }
      : {
          keepId: anItem(r, p, "food", "product", "recipe"),
          goneId: anItem(r, p, "food", "product", "recipe"),
          at: iso(r),
        };
  },
  makeBrandOf: (r, p) => ({
    goneId: r.next() < 0.6 ? named(p, "Passata (Mutti)") : anItem(r, p, "food"),
    keepId: r.next() < 0.6 ? named(p, "Passata") : anItem(r, p, "food"),
    brand: r.pick(["Mutti", "  ", "Lidl"]),
    at: iso(r),
  }),
  createFood: (r) => ({
    name: aName(r, "Riso", "riso"),
    unit: r.pick(["g", "ml"]),
    values: r.pick([{}, { kcal: "350", protein: "7.5" }]),
    barcode: r.pick([null, "8001234"]),
    extra: r.pick([{}, { caffeine: "40" }]),
  }),
  createProduct: (r, p) => ({
    foodId: anItem(r, p, "food"),
    brand: aName(r, "Lidl", "LIDL"),
    values: r.pick([{}, { kcal: "64" }]),
  }),
  setEstimate: (r, p) => ({
    // one in five a value the seed holds (W-235), taken away
    ...(r.next() < 0.2
      ? { itemId: named(p, "Latte"), field: "vitA", num: null }
      : {
          itemId: anItem(r, p, "food", "product", "recipe"),
          field: r.pick([...FIELDS, OWN_FACTOR_FIELDS[0]!]),
          num: r.pick([null, "12.5", "0", "300"]),
        }),
    as: r.pick([
      { source: "typed", confidence: "1" },
      { source: "ciqual", confidence: "0.8" },
    ]),
  }),
  setSource: (r, p) => ({
    of: r.pick(["item", "item", "entry"]),
    id: anItem(r, p, "food", "product", "recipe"),
    field: r.pick(FIELDS),
    source: r.pick(SOURCES),
  }),
  setPackPrice: (r, p) => ({
    formatId: anItem(r, p, "format"),
    cents: r.pick([0, 199, 250.6, -5]),
    day: r.pick(DAYS),
  }),
  setUnit: (r, p) => ({ foodId: anItem(r, p, "food"), unit: r.pick(["g", "ml"]) }),
  retypePack: (r, p) => ({
    formatId: anItem(r, p, "format"),
    productId: anItem(r, p, "product"),
    name: r.pick(["1.000 g", "500 g", `${r.int(1, 999)} ml`]),
    unit: r.pick(["g", "ml"]),
    size: r.pick(["250", "1000"]),
    barcode: r.pick([null, "8009"]),
  }),
  setPackSize: (r, p) => ({
    formatId: anItem(r, p, "format"),
    size: r.pick(["750", "1000"]),
    name: r.pick(["750 g", "1.000 g", "500 g"]),
  }),
  createFormat: (r, p) => ({
    productId: anItem(r, p, "product"),
    // a weight; now and then a word, refused (W-201)
    name:
      r.next() < 0.1
        ? "confezione"
        : r.pick(["1.000 g", "500 g", `${r.int(1, 999)} g`, `${r.int(1, 999)} ml`]),
    unit: r.pick(["g", "ml"]),
    size: r.pick([null, "250"]),
    barcode: r.pick([null, "8009"]),
  }),
  joinPack: (r, p) =>
    r.next() < 0.6
      ? { sizelessId: named(p, "confezione"), intoId: named(p, "1.000 g"), at: iso(r) }
      : {
          sizelessId: anItem(r, p, "format"),
          intoId: anItem(r, p, "format"),
          at: iso(r),
        },
  setIntake: (r, p) => ({
    // half on the food seeded with a dose (W-235), so some run takes it away
    foodId: r.next() < 0.5 ? named(p, "Latte") : anItem(r, p, "food"),
    intake: r.next() < 0.7,
    dose: r.pick([null, "1", "2.5"]),
    doseName: r.pick([null, "capsula"]),
  }),
  turnFood: (r, p) => {
    const pick = r.next();
    const id =
      pick < 0.3
        ? named(p, "Pizza")
        : pick < 0.5
          ? named(p, "Toast")
          : anItem(r, p, "food", "recipe", "recipe_way");
    const at = p.items.find((i) => i.id === id)?.catalog as TurnTo;
    return { id, to: (r.next() < 0.1 ? null : WAS[at]) ?? "food" };
  },
  weighDish: (r, p) => ({
    id:
      r.next() < 0.7
        ? named(p, "Porridge ai frutti")
        : anItem(r, p, "recipe", "recipe_way"),
    grams: r.pick([250, 312.5, 900, 1, 0]),
    today: DAYS[1],
  }),
  cookDish: (r, p) => {
    const again = r.next() < 0.5;
    const id =
      r.next() < 0.7
        ? named(p, again ? "Porridge cotto" : "Porridge ai frutti")
        : anItem(r, p, ...(again ? ["food"] : ["recipe", "recipe_way"]));
    return { id, again, grams: r.pick([250, 312.5, 900, 1, 0]), today: DAYS[1] };
  },
  setParentK: (r, p) =>
    r.next() < 0.6
      ? {
          childId: named(p, "Porridge (2)"),
          parentId: named(p, "Porridge"),
          k: r.pick([2, 0, 100, 1.5, null]),
        }
      : {
          childId: anItem(r, p, "recipe"),
          parentId: anItem(r, p, "recipe"),
          k: r.pick([2, 0.5]),
        },
  addParent: (r, p) => ({
    childId: anItem(r, p, "recipe"),
    parentId: anItem(r, p, "recipe"),
  }),
  swapParent: (r, p) => ({
    ...(r.next() < 0.7
      ? { childId: named(p, "Porridge (2)"), parentId: named(p, "Porridge") }
      : { childId: anItem(r, p, "recipe"), parentId: anItem(r, p, "recipe") }),
    toId: anItem(r, p, "recipe_way", "recipe"),
  }),
  createRecipe: (r, p) => ({
    name: aName(r, "Porridge"),
    lines: [aLine(r, p), aLine(r, p)].slice(0, r.int(0, 2)),
    basedOnId: r.pick([null, anItem(r, p, "recipe")]),
  }),
  createWay: (r, p) => {
    const dishId = anItem(r, p, "recipe");
    return {
      dishId,
      name: aName(r, "Porridge", "Porridge ai frutti"),
      fromId: r.next() < 0.6 ? dishId : anItem(r, p, "recipe_way", "recipe"),
    };
  },
  replaceRecipe: (r, p) => {
    const estimate = r.next() < 0.3;
    return {
      id: anItem(r, p, "recipe"),
      name: r.pick(["Porridge", "Pizza", "Porridge salato", "pizza"]),
      checked: {
        lines: estimate
          ? [{ ...aLine(r, p), per100: { kcal: "800", fat: "30" } }]
          : [aLine(r, p), aLine(r, p)].slice(0, r.int(0, 2)),
        estimate,
      },
    };
  },
  createEstimateRecipe: (r) => ({
    name: aName(r, "Pizza"),
    totals: r.pick([{ kcal: "800" }, { kcal: "650", protein: "25", fat: "20" }]),
  }),
  setRecipeParts: (r, p) => ({
    id: anItem(r, p, "recipe", "food"),
    parts: [aPart(r, p), aPart(r, p), aPart(r, p)].slice(0, r.int(0, 3)),
  }),
  removeBrand: (r, p) => ({ productId: anItem(r, p, "product"), at: iso(r) }),
  removePack: (r, p) => ({ formatId: anItem(r, p, "format"), at: iso(r) }),
  makeIntake: (r) => ({
    food: {
      ...{ name: aName(r, "Riso", "riso"), unit: r.pick(["g", "ml"]) },
      ...{ values: { kcal: "0" }, barcode: null, extra: {} },
    },
    dose: r.pick(["3", "2.5"]),
  }),
  makeWithPack: (r, p) => ({
    food:
      r.next() < 0.5
        ? { id: r.next() < 0.5 ? named(p, "Latte") : anItem(r, p, "food") }
        : {
            ...{ name: aName(r, "Riso", "riso"), unit: "g", barcode: null, extra: {} },
            values: r.pick([{}, { kcal: "350" }]),
          },
    brand: r.pick([
      null,
      ...[null, "8009", "8010"].map((barcode) => ({
        brand: aName(r, "Lidl", "LIDL"),
        values: r.pick([{}, { kcal: "64" }]),
        ...(r.next() < 0.3 ? { barcode: "8011" } : {}),
        pack: r.pick([
          null,
          {
            name: r.pick(["500 g", `${r.int(1, 999)} g`]),
            unit: "g",
            size: "250",
            barcode,
          },
        ]),
      })),
    ]),
  }),
};
