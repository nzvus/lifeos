/**
 * core/food/states.ts — a cibo's stati: what he does to it between the scale and the plate
 * (Q-303 (a), change 2026-12-04-stato §3, §3b). He always types the weight as bought («come
 * comprato»); a stato changes the numbers of that weight, never the weight he typed. Water lost
 * in a pan changes no nutrient of those grams (100 g of raw chicken has the protein of the ~75 g
 * it becomes): only what cooking destroys or drains does — each micro's **retention** (USDA Table
 * of Nutrient Retention Factors, release 6, 2007: the median of its rows for the cibo's gruppo
 * and the method; `LIFEOS/review/2026-12-04/stato/retention.py`). A stato belongs to a group
 * (preparazione, cottura): one per group, two at most. A cottura starts from crudo, secco or
 * surgelato, never from già cotto (cooking it again is not that change): già cotto offers only
 * «scaldato». Pure.
 */
import Big from "big.js";

/** What a label's values per 100 g are of (§3b): the marca · confezione's, the cibo's default. */
export const STARTS = ["crudo", "secco", "surgelato", "giàCotto"] as const;
export type Start = (typeof STARTS)[number];

export type StateGroup = "preparazione" | "cottura";

/** The micros the retention table gives (USDA nutrient numbers 392, 401, 417, 418, 301, 303, 304, 306, 307). */
export const RETAINED = [
  "vitA",
  "vitC",
  "folate",
  "b12",
  "ca",
  "fe",
  "mg",
  "k",
  "na",
] as const;
export type Retained = (typeof RETAINED)[number];

/** A gruppo's row: % kept of each micro, in RETAINED's order. */
type Row = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export type StatoKey =
  | "lessato"
  | "alVapore"
  | "alForno"
  | "inPadella"
  | "fritto"
  | "allaGriglia"
  | "scaldato";

export type Stato = {
  key: StatoKey;
  group: StateGroup;
  /** The starts it applies to. */
  from: readonly Start[];
  /** % kept per micro, by the cibo's gruppo; a gruppo with no row is not offered this stato. */
  kept: Readonly<Record<string, Row>>;
  /** The table's rows behind it, for its «Perché?». */
  source: string;
};

const RAW: readonly Start[] = ["crudo", "secco", "surgelato"];
const USDA =
  "USDA, Table of Nutrient Retention Factors, release 6 (2007): mediana delle righe";

// grains = pasta and rice rows (USDA group 20), for both grains_whole and grains_refined
const grains = (r: Row) => ({ grains_whole: r, grains_refined: r });

/** The built-in stati of cottura (`retention.py`'s output, 4 Dec; W/ drippings, water used, coatings left out). */
export const STATI: readonly Stato[] = [
  {
    key: "lessato",
    group: "cottura",
    from: RAW,
    source: USDA + " «boiled, drained» e «simmered» del gruppo",
    kept: {
      veg: [90, 70, 68, 100, 95, 95, 95, 90, 95],
      tubers: [100, 75, 75, 100, 95, 95, 95, 90, 95],
      legumes: [85, 65, 45, 100, 85, 80, 75, 70, 90],
      meat: [75, 80, 65, 60, 80, 100, 65, 60, 70],
      fish: [90, 75, 80, 80, 100, 95, 90, 80, 90],
      fruit: [75, 70, 50, 100, 95, 100, 100, 90, 100],
      ...grains([95, 70, 60, 100, 95, 90, 95, 85, 95]),
    },
  },
  {
    key: "alVapore",
    group: "cottura",
    from: RAW,
    source: USDA + " «steamed» del gruppo",
    kept: {
      veg: [92, 80, 82, 100, 100, 100, 100, 100, 100],
      fish: [90, 80, 75, 90, 100, 90, 100, 90, 100],
    },
  },
  {
    key: "alForno",
    group: "cottura",
    from: RAW,
    source: USDA + " «baked» e «roasted» del gruppo",
    kept: {
      veg: [95, 75, 80, 100, 100, 100, 100, 100, 100],
      tubers: [95, 80, 80, 100, 100, 100, 100, 100, 100],
      meat: [75, 80, 80, 68, 95, 100, 75, 78, 78],
      fish: [90, 80, 90, 90, 100, 100, 100, 100, 100],
      eggs: [100, 80, 75, 80, 100, 100, 100, 100, 100],
      fruit: [85, 80, 60, 100, 95, 100, 100, 90, 100],
      ...grains([95, 80, 70, 100, 100, 100, 100, 100, 100]),
    },
  },
  {
    key: "inPadella",
    group: "cottura",
    from: RAW,
    source: USDA + " «sautéed» e «stir fry» del gruppo",
    kept: {
      veg: [85, 75, 70, 100, 100, 100, 100, 100, 100],
      meat: [80, 70, 60, 82, 92, 82, 85, 90, 85],
      fruit: [75, 70, 50, 100, 95, 100, 100, 90, 100],
    },
  },
  {
    key: "fritto",
    group: "cottura",
    from: RAW,
    source: USDA + " «fried», senza impanatura, del gruppo",
    kept: {
      veg: [90, 85, 80, 100, 100, 100, 100, 100, 100],
      tubers: [100, 80, 75, 100, 100, 100, 100, 100, 100],
      meat: [75, 80, 85, 80, 95, 90, 85, 85, 85],
      fish: [90, 80, 90, 85, 100, 100, 100, 100, 100],
      eggs: [100, 80, 75, 85, 100, 100, 100, 100, 100],
    },
  },
  {
    key: "allaGriglia",
    group: "cottura",
    from: RAW,
    source: USDA + " «broiled» del gruppo",
    kept: {
      tubers: [100, 85, 95, 100, 100, 100, 100, 100, 100],
      meat: [75, 80, 80, 80, 95, 92, 85, 85, 85],
      fish: [88, 80, 90, 90, 100, 100, 100, 100, 100],
      fruit: [85, 80, 60, 100, 95, 100, 100, 90, 100],
    },
  },
  {
    key: "scaldato",
    group: "cottura",
    from: ["giàCotto"],
    source: USDA + " «reheated» del gruppo",
    kept: {
      veg: [100, 95, 95, 100, 100, 100, 100, 100, 100],
      tubers: [100, 95, 95, 100, 100, 100, 100, 100, 100],
      legumes: [100, 95, 95, 100, 100, 100, 100, 100, 100],
      meat: [100, 95, 95, 95, 100, 100, 100, 100, 100],
      fish: [100, 95, 100, 100, 100, 100, 100, 100, 100],
      eggs: [100, 95, 95, 95, 100, 100, 100, 100, 100],
      fruit: [95, 95, 95, 100, 100, 100, 100, 100, 100],
      ...grains([100, 95, 95, 100, 100, 100, 100, 100, 100]),
    },
  },
];

/** The stati a cibo of this gruppo, bought as `start`, may take: its gruppo has a row and the start fits. */
export function statiFor(group: string | null | undefined, start: Start): Stato[] {
  if (!group) return [];
  return STATI.filter((s) => s.from.includes(start) && group in s.kept);
}

/** What a stato does to a cibo of this gruppo: each micro it changes, with the % kept (< 100 only). */
export function touches(s: Stato, group: string): { field: Retained; kept: number }[] {
  const row = s.kept[group];
  if (!row) return [];
  return RETAINED.flatMap((field, i) =>
    row[i]! < 100 ? [{ field, kept: row[i]! }] : [],
  );
}

/**
 * Values per 100 g as bought → per 100 g as eaten after `stati`: each retained micro × the %
 * kept by each stato in turn; every other value (kcal, macros, price, NOVA, the micros the table
 * does not give: vitamin D, iodine, selenium) as it is. A stato with no row for the gruppo
 * changes nothing (it is not offered, `statiFor`).
 */
export function applyStati<T extends Record<string, string>>(
  per100: T,
  group: string | null | undefined,
  stati: readonly Stato[],
): T {
  if (!group || stati.length === 0) return per100;
  const out: Record<string, string> = { ...per100 };
  for (const s of stati)
    for (const { field, kept } of touches(s, group)) {
      const v = out[field];
      if (v === undefined || v === "" || !Number.isFinite(Number(v))) continue;
      out[field] = new Big(v).times(kept).div(100).round(4).toString();
    }
  return out as T;
}

/**
 * The start guessed from the name (§3c (iii)): a short list of stems, Italian and English, the
 * strongest first; null when none says it (the caller then reads the numbers, §3c (ii), else
 * «crudo»). Accents are folded first (PAT-41's rule).
 */
const STEMS: readonly [RegExp, Start][] = [
  [
    /\b(lessat|bollit|cott|precott|grigliat|arrost|in scatola|al naturale|boiled|cooked|canned|roasted)/,
    "giàCotto",
  ],
  // things sold ready: baked, canned, cooked sauces and dishes (his 155 cibi, 4 Dec)
  [/\b(pane|pan |filone|gallett|sformat|hummus|concentrat|tonno)/, "giàCotto"],
  [/\b(surgelat|congelat|frozen)/, "surgelato"],
  [
    /\b(secc|disidratat|essiccat|fiocchi(?! di latte)|farin|semol|amido|crusca|dried|dry|oats|flour)/,
    "secco",
  ],
  [/\b(crud|fresc|raw|fresh)/, "crudo"],
];

export function startFromName(name: string): Start | null {
  const n = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return STEMS.find(([rx]) => rx.test(n))?.[1] ?? null;
}
