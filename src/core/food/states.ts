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
import { asWeighed } from "./edible";

/** What a label's values per 100 g are of (§3b): the marca · confezione's, the cibo's default. */
export const STARTS = ["crudo", "secco", "surgelato", "giàCotto"] as const;
export type Start = (typeof STARTS)[number];

/** In the order he does them (Q-326 (a)): before cooking, the cooking, after it. */
export type StateGroup = "preparazione" | "cottura" | "dopo";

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
  | "scaldato"
  | "raffreddato"
  | "parteEdibile";

/** What the parte edibile takes off, its name on the tile (Q-325 (a): one stato, named by the refuse). */
export type Refuse = "sbucciato" | "senzaOsso";

export type Stato = {
  key: StatoKey;
  group: StateGroup;
  /** The starts it applies to. */
  from: readonly Start[];
  /** % kept per micro, by the cibo's gruppo; a gruppo with no row is not offered this stato. */
  kept: Readonly<Record<string, Row>>;
  /** A preparazione's share eaten of what is weighed, in % (FD-09): every value × it. */
  share?: number;
  /** The parte edibile's name, by what is taken off. */
  refuse?: Refuse;
  /** The table's rows behind it, for its «Perché?». */
  source: string;
  /**
   * Grams cooked from 100 g as bought, by gruppo (CREA, Tabella C «Variazioni in peso», the median
   * of the gruppo's rows): the weight lost is water (CREA's patate: raw 80.6 g water, a pan's 64 g
   * leave the same solids), the weight gained (pasta, dry legumes) is water taken up. None: not known.
   */
  yieldG?: Readonly<Record<string, number>>;
  /**
   * Resistant starch after cooling, as a multiple of the cibo's own (Q-326 (a)): a ratio, so the
   * basis of the study (dry or as eaten) cancels. The grams gained leave the carbs for the fibre.
   */
  rsRatio?: Readonly<Record<string, number>>;
};

/** The catalog field of resistant starch, a kind of fibre (`kinds.ts` «resistant»). */
export const RESISTANT_FIELD = "fibre_resistant";

const RAW: readonly Start[] = ["crudo", "secco", "surgelato"];
const CREA =
  " · peso: CREA, Tabelle di composizione, Tabella C (2019), mediana del gruppo";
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
    source: USDA + " «boiled, drained» e «simmered» del gruppo" + CREA,
    yieldG: {
      veg: 90,
      tubers: 93,
      legumes: 247,
      meat: 76,
      fish: 86,
      grains_whole: 236,
      grains_refined: 236,
    },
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
    source: USDA + " «steamed» del gruppo" + CREA,
    yieldG: { veg: 92 },
    kept: {
      veg: [92, 80, 82, 100, 100, 100, 100, 100, 100],
      fish: [90, 80, 75, 90, 100, 90, 100, 90, 100],
    },
  },
  {
    key: "alForno",
    group: "cottura",
    from: RAW,
    source: USDA + " «baked» e «roasted» del gruppo" + CREA,
    yieldG: { meat: 67, fish: 74, veg: 96 },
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
    source: USDA + " «sautéed» e «stir fry» del gruppo" + CREA,
    yieldG: { veg: 46, tubers: 64, meat: 91 },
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
    source: USDA + " «broiled» del gruppo" + CREA,
    yieldG: { meat: 88, fish: 69 },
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
  {
    // cooled after cooking, fridge or freezer alike, eaten cold or warmed (Q-326 (a), W-85): the
    // reheated value, the lower one, so the estimate stays on the safe side. Only where a study
    // measured it: white rice (Sonia 2015: 0.64 → 1.65 g/100 g, 24 h at 4 °C then reheated) and
    // potatoes (Raatz 2016, as reported: hot 3.00 → reheated 3.45 g/100 g; its table not opened).
    // Legumes: only three autoclave cycles measured (Yadav 2009), not one cooling — not offered.
    // The ratio is of a cooked value: a raw cibo's figure is its raw starch, and what cooking does
    // to it is not sourced here — so only a cibo bought cooked (già cotto) is offered it.
    key: "raffreddato",
    group: "dopo",
    from: ["giàCotto"],
    source:
      "Riso: Sonia et al. 2015, Asia Pac J Clin Nutr (PMID 26693746), 0,64 → 1,65 g/100 g; " +
      "patate: Raatz et al. 2016, Food Chem (PMID 27132853), 3,00 → 3,45 g/100 g; kcal: Reg. UE 1169/2011, all. XIV",
    kept: {
      tubers: [100, 100, 100, 100, 100, 100, 100, 100, 100],
      grains_refined: [100, 100, 100, 100, 100, 100, 100, 100, 100],
    },
    rsRatio: { tubers: 1.15, grains_refined: 2.58 },
  },
];

/** The stati a cibo of this gruppo, bought as `start`, may take: its gruppo has a row and the start fits. */
export function statiFor(group: string | null | undefined, start: Start): Stato[] {
  if (!group) return [];
  return STATI.filter((s) => s.from.includes(start) && group in s.kept);
}

/** A thing a stato changes: a retained micro, the weight (cooked grams per 100), or every value (the share eaten). */
export type Touched = Retained | "weight" | "all" | "resistant";

/** What a stato does to a cibo of this gruppo: each micro it changes, with the % kept (< 100 only), and the weight. */
export function touches(s: Stato, group: string): { field: Touched; kept: number }[] {
  if (s.share !== undefined) return [{ field: "all", kept: s.share }];
  const row = s.kept[group];
  if (!row) return [];
  const w = s.yieldG?.[group];
  return [
    ...RETAINED.flatMap((field, i) => (row[i]! < 100 ? [{ field, kept: row[i]! }] : [])),
    ...(w !== undefined && w !== 100 ? [{ field: "weight" as const, kept: w }] : []),
    ...(s.rsRatio?.[group]
      ? [{ field: "resistant" as const, kept: Math.round(s.rsRatio[group]! * 100) }]
      : []),
  ];
}

/**
 * The stati of preparazione (W-83 (2), FD-09; one stato, his W-84 and Q-325 (a)): what he takes
 * off after weighing — the peel, the bone: CREA and USDA give one share, the refuse. Its share is the cibo's «parte edibile» (FD-09: values are per 100 g eaten, CREA and USDA
 * SR alike; a costata with its bone weighs ~16 % more, USDA SR28 «Beef, rib, whole», refuse 16 %
 * «Bone»), so it is offered only to a cibo that has one; on by default, as FD-09 applies it today.
 * Off: he weighed it already peeled, or ate the peel.
 */
export function preparazioniFor(
  group: string | null | undefined,
  edible: number | null,
): Stato[] {
  if (edible === null || !(edible > 0 && edible < 100)) return [];
  const bone = group === "meat" || group === "fish";
  return [
    {
      key: "parteEdibile",
      refuse: bone ? "senzaOsso" : "sbucciato",
      group: "preparazione",
      from: STARTS,
      kept: {},
      share: edible,
      source:
        "La parte edibile del cibo (FD-09): CREA «per 100 g di parte edibile»; USDA SR «refuse»",
    },
  ];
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
  for (const s of stati) {
    if (s.share !== undefined) {
      Object.assign(out, asWeighed(out, s.share));
      continue;
    }
    // water through the weight (CREA Tabella C): grams lost or taken up are water
    const w = s.yieldG?.[group];
    const water = out["water"];
    if (
      w !== undefined &&
      water !== undefined &&
      water !== "" &&
      Number.isFinite(Number(water))
    ) {
      const v = new Big(water).plus(w - 100);
      out["water"] = (v.lt(0) ? new Big(0) : v).round(4).toString();
    }
    // resistant starch gained on cooling leaves the carbs for the fibre: kcal 4 → 2 a gram (EU 1169 XIV)
    const r = s.rsRatio?.[group];
    const rs = out[RESISTANT_FIELD];
    if (r !== undefined && rs !== undefined && rs !== "" && Number.isFinite(Number(rs))) {
      const carbs = new Big(out["carbs"] || "0");
      const want = new Big(rs).times(r - 1);
      const gain = want.gt(carbs) ? carbs : want;
      out[RESISTANT_FIELD] = new Big(rs).plus(gain).round(4).toString();
      out["carbs"] = carbs.minus(gain).round(4).toString();
      if (out["fibre"] !== undefined && out["fibre"] !== "")
        out["fibre"] = new Big(out["fibre"]).plus(gain).round(4).toString();
      if (out["kcal"] !== undefined && out["kcal"] !== "")
        out["kcal"] = new Big(out["kcal"]).minus(gain.times(2)).round(4).toString();
    }
    for (const { field, kept } of touches(s, group)) {
      if (field === "weight" || field === "all" || field === "resistant") continue;
      const v = out[field];
      if (v === undefined || v === "" || !Number.isFinite(Number(v))) continue;
      out[field] = new Big(v).times(kept).div(100).round(4).toString();
    }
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
