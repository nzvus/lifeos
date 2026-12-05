/**
 * core/food/states.ts — a cibo's stati: what he does to it between the scale and the plate
 * (Q-303 (a), change 2026-12-04-stato §3, §3b). He always types the weight as bought («come
 * comprato»); a stato changes the numbers of that weight, never the weight he typed. Water lost
 * in a pan changes no nutrient of those grams (100 g of raw chicken has the protein of the ~75 g
 * it becomes): only what cooking destroys or drains does — each micro's **retention** (USDA Table
 * of Nutrient Retention Factors, release 6, 2007: the median of its rows for the cibo's gruppo
 * and the method; `LIFEOS/review/2026-12-04/stato/retention.py`). One chain, «come comprato →
 * come mangiato» (§17): prima (the parte edibile) → cottura → conservazione (in frigo, in freezer)
 * → riscaldamento (scaldato), one stato per group. A cottura starts from crudo, secco or surgelato,
 * never from già cotto; conservazione and scaldato only on cooked food (`allowed`). Cooled cooked
 * starch turns partly resistant (§16): a share of the starch leaves the carbs for the fibre. Pure.
 */
import Big from "big.js";
import { asWeighed } from "./edible";
import { BANDS } from "./states-bands.generated";
export { BANDS, type Band } from "./states-bands.generated";

/** What a label's values per 100 g are of (§3b): the marca · confezione's, the cibo's default. */
export const STARTS = ["crudo", "secco", "surgelato", "giàCotto"] as const;
export type Start = (typeof STARTS)[number];

/** In the order he does them: before cooking, the cooking, the keeping, the warming (§17). */
export const GROUP_ORDER = [
  "preparazione",
  "cottura",
  "conservazione",
  "riscaldamento",
] as const;
export type StateGroup = (typeof GROUP_ORDER)[number];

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
  | "inFrigo"
  | "inFreezer"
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
   * Resistant starch formed on cooling, in % of the starch (carbs − sugars) as the values stand
   * (§16, Q-328 (a)), by gruppo: offered only where a study measured a food of the gruppo.
   */
  rsShare?: Readonly<Record<string, number>>;
  /** Warmed after cooling: % of the resistant starch gained that stays (§16), by gruppo. */
  rsKept?: Readonly<Record<string, number>>;
};

/** The catalog field of resistant starch, a kind of fibre (`kinds.ts` «resistant»). */
export const RESISTANT_FIELD = "fibre_resistant";
/** The fibre's kinds as catalog fields: a cibo carrying one has its fibre split in grams. */
const FIBRE_KIND_FIELDS = [
  "fibre_insoluble",
  RESISTANT_FIELD,
  "fibre_betaglucan",
  "fibre_pectin",
  "fibre_inulin",
  "fibre_gos",
];

const RAW: readonly Start[] = ["crudo", "secco", "surgelato"];
const CREA =
  " · peso: CREA, Tabelle di composizione, Tabella C (2019), mediana del gruppo";
const USDA =
  "USDA, Table of Nutrient Retention Factors, release 6 (2007): mediana delle righe";

// grains = pasta and rice rows (USDA group 20), for both grains_whole and grains_refined
const grains = (r: Row) => ({ grains_whole: r, grains_refined: r });
/** A row that keeps every micro: a stato that changes only the starch. */
const ALL: Row = [100, 100, 100, 100, 100, 100, 100, 100, 100];
const RS_SOURCE =
  "Riso: Siminiuc et al. 2026, Foods 15:1472 (Englyst), 1,78 → 2,96–3,37 % a 4 °C, 3,98 % a −18 °C, sull'amido del riso cotto (USDA SR 168878); " +
  "patate: 0,82 → 1,60 % (Englyst, via PMC3823506) sull'amido della patata lessa (USDA SR 170440); kcal: Reg. UE 1169/2011, all. XIV";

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
    // §16: rice 5.0 % of its starch (band 3.6–5.0), potatoes 4.3 % (band 4.3–7.0); the gruppo
    // grains_refined carries rice's number (its only measured food: pasta and bread have none)
    key: "inFrigo",
    group: "conservazione",
    from: STARTS,
    source: RS_SOURCE,
    kept: { tubers: ALL, grains_refined: ALL },
    rsShare: { tubers: 4.3, grains_refined: 5.0 },
  },
  {
    // §16: rice 7.9 % after 90 days at −18 °C; potatoes: no number, not offered
    key: "inFreezer",
    group: "conservazione",
    from: STARTS,
    source: RS_SOURCE,
    kept: { grains_refined: ALL },
    rsShare: { grains_refined: 7.9 },
  },
  {
    key: "scaldato",
    group: "riscaldamento",
    from: STARTS,
    source:
      USDA +
      " «reheated» del gruppo · amido resistente dopo il frigo: patate ne resta il 35 % (Raatz et al. 2016, 3,00 → 4,27 → 3,45 g/100 g), riso tutto (Sonia et al. 2015)",
    rsKept: { tubers: 35, grains_refined: 100 },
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

/** The resistant starch's share, its band over the studies (§16): rice 3.6–5.0 % in frigo, potatoes 4.3–7.0 %. */
const RS_BANDS: Readonly<
  Record<string, Readonly<Record<string, readonly [number, number]>>>
> = {
  inFrigo: { tubers: [4.3, 7.0], grains_refined: [3.6, 5.0] },
  inFreezer: { grains_refined: [7.9, 7.9] },
};

const COOKING = new Set<string>(["cottura"]);

/**
 * Whether a pick is possible on a cibo bought as `start` (W-86: the impossible refused, one rule):
 * one stato per group; a cottura only on a cibo not bought cooked; a conservazione only on cooked
 * food (bought cooked, or a cottura in the pick); scaldato on a cibo bought cooked, or after a
 * cottura only with a conservazione (cooked, kept, then warmed).
 */
/** What the chain's rule reads of a stato: its key, group and the starts it takes. */
export type Link = Pick<Stato, "key" | "group" | "from">;

export function allowed(pick: readonly Link[], start: Start): boolean {
  const groups = pick.map((s) => s.group);
  if (new Set(groups).size !== groups.length) return false;
  if (!pick.every((s) => s.from.includes(start))) return false;
  const cooked = start === "giàCotto" || groups.some((g) => COOKING.has(g));
  if (groups.includes("conservazione") && !cooked) return false;
  if (
    groups.includes("riscaldamento") &&
    start !== "giàCotto" &&
    !groups.includes("conservazione")
  )
    return false;
  return true;
}

/**
 * A tap on `key` among `options` (by key): it sets the stato, clearing its group's other, or
 * clears it; then the later stati the new pick no longer allows go (no cottura: no conservazione).
 */
export function toggled(
  on: readonly string[],
  key: string,
  options: readonly Link[],
  start: Start,
): string[] {
  const of = (k: string) => options.find((o) => o.key === k);
  const group = of(key)?.group;
  const rest = on.filter((k) => of(k) && of(k)!.group !== group);
  let next = on.includes(key) ? rest : [...rest, key];
  const byOrder = (k: string) => GROUP_ORDER.indexOf(of(k)!.group);
  next.sort((a, b) => byOrder(a) - byOrder(b));
  while (
    next.length > 0 &&
    !allowed(
      next.map((k) => of(k)!),
      start,
    )
  )
    next = next.slice(0, -1);
  return next;
}

/** A pick's key, its stati by key in any order: the same pick, the same key. */
export const pickKey = (keys: readonly string[]): string => [...keys].sort().join(",");

/** Every pick the chain allows on a cibo bought as `start`, the empty one first: one stato or none per group. */
export function picksOf<S extends Link>(options: readonly S[], start: Start): S[][] {
  let picks: S[][] = [[]];
  for (const g of GROUP_ORDER) {
    const of = options.filter((o) => o.group === g);
    picks = picks.flatMap((p) => [p, ...of.map((o) => [...p, o])]);
  }
  return picks.filter((p) => allowed(p, start));
}

/** Whether `o` can join the pick `on` (by key) on a cibo bought as `start`, replacing its group's. */
export function offered(
  on: readonly string[],
  o: Link,
  options: readonly Link[],
  start: Start,
): boolean {
  const pick = options.filter((s) => on.includes(s.key) && s.group !== o.group);
  return allowed([...pick, o], start);
}

/** The stati a cibo of this gruppo, bought as `start`, may take with some pick: its gruppo has a row and the start fits. */
export function statiFor(group: string | null | undefined, start: Start): Stato[] {
  if (!group) return [];
  return STATI.filter((s) => s.from.includes(start) && group in s.kept);
}

/** A thing a stato changes: a retained micro, the weight (cooked grams per 100), or every value (the share eaten). */
export type Touched = Retained | "weight" | "all" | "resistant" | "resistantKept";

/** What a stato does to a cibo of this gruppo: each micro it changes, with the % kept (< 100 only), and the weight. */
export type Touch = {
  field: Touched;
  kept: number;
  /** The studies' band of `kept` (Q-330 (a)): lowest, highest, and how many foods measured it. */
  band?: { lo: number; hi: number; n?: number };
};

export function touches(s: Stato, group: string): Touch[] {
  if (s.share !== undefined) return [{ field: "all", kept: s.share }];
  const row = s.kept[group];
  if (!row) return [];
  const w = s.yieldG?.[group];
  const b = BANDS[s.key]?.[group];
  const rs = RS_BANDS[s.key]?.[group];
  return [
    ...RETAINED.flatMap((field, i) =>
      row[i]! < 100
        ? [
            {
              field,
              kept: row[i]!,
              ...(b ? { band: { lo: b.lo[i]!, hi: b.hi[i]!, n: b.n } } : {}),
            },
          ]
        : [],
    ),
    ...(w !== undefined && w !== 100 ? [{ field: "weight" as const, kept: w }] : []),
    // «kept» here: the % of the starch that turns resistant; the % of that gain warming leaves
    ...(s.rsShare?.[group]
      ? [
          {
            field: "resistant" as const,
            kept: s.rsShare[group]!,
            ...(rs ? { band: { lo: rs[0], hi: rs[1] } } : {}),
          },
        ]
      : []),
    ...(s.rsKept?.[group] !== undefined && s.rsKept[group] !== 100
      ? [{ field: "resistantKept" as const, kept: s.rsKept[group]! }]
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
 * kept by each stato in turn; on cooling, a share of the starch (carbs − sugars) leaves the carbs
 * for the fibre, 2 kcal a gram less (EU 1169/2011 Annex XIV), and joins «fibre_resistant» only on a
 * cibo whose fibre has its kinds in grams (on one with none, a lone kind would claim all its fibre:
 * W-87's cause); warming keeps a share of that gain. Every other value (price, NOVA, the micros the
 * table does not give) as it is. A stato with no row for the gruppo changes nothing.
 * `basis`: values that hold the carbs and sugars when `per100` does not (a cibo's estimates).
 */
export function applyStati<T extends Record<string, string>>(
  per100: T,
  group: string | null | undefined,
  stati: readonly Stato[],
  basis?: Readonly<Record<string, string>>,
): T {
  if (!group || stati.length === 0) return per100;
  const out: Record<string, string> = { ...per100 };
  // the starch read from the basis, carried through the chain, dropped at the end
  const borrowed = (["carbs", "sugars"] as const).filter(
    (f) => out[f] === undefined && basis?.[f] !== undefined,
  );
  for (const f of borrowed) out[f] = basis![f]!;
  const num = (f: string) => {
    const v = out[f];
    return v !== undefined && v !== "" && Number.isFinite(Number(v)) ? new Big(v) : null;
  };
  const hasKinds = FIBRE_KIND_FIELDS.some((f) => num(f)?.gt(0));
  // grams of resistant starch moved so far (per 100 g as bought)
  let gained = new Big(0);
  const move = (g: Big) => {
    const carbs = num("carbs")!;
    out["carbs"] = carbs.minus(g).round(4).toString();
    for (const [f, k] of [
      ["fibre", 1],
      [RESISTANT_FIELD, 1],
      ["kcal", -2],
    ] as const) {
      const v = num(f);
      if (v === null || (f === RESISTANT_FIELD && !hasKinds)) continue;
      out[f] = v.plus(g.times(k)).round(4).toString();
    }
    gained = gained.plus(g);
  };
  // in the order he does them, whatever order they were tapped (W-86: every combination tested)
  const ordered = [...stati].sort(
    (a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group),
  );
  // the share of what is weighed that is eaten, so far: a yield is per 100 g eaten (CREA, p. edibile)
  let eaten = new Big(1);
  for (const s of ordered) {
    if (s.share !== undefined) {
      Object.assign(out, asWeighed(out, s.share));
      eaten = eaten.times(s.share).div(100);
      continue;
    }
    // water through the weight (CREA Tabella C, per 100 g edible): grams lost or taken up are water
    const w = s.yieldG?.[group];
    const water = out["water"];
    if (
      w !== undefined &&
      water !== undefined &&
      water !== "" &&
      Number.isFinite(Number(water))
    ) {
      const v = new Big(water).plus(eaten.times(w - 100));
      out["water"] = (v.lt(0) ? new Big(0) : v).round(4).toString();
    }
    const share = s.rsShare?.[group];
    const carbs = num("carbs");
    const sugars = num("sugars");
    if (share !== undefined && carbs !== null && sugars !== null) {
      const starch = carbs.minus(sugars);
      if (starch.gt(0)) move(starch.times(share).div(100));
    }
    const rsKept = s.rsKept?.[group];
    if (rsKept !== undefined && gained.gt(0) && num("carbs") !== null)
      move(gained.times(rsKept - 100).div(100));
    for (const { field, kept } of touches(s, group)) {
      if (!RETAINED.includes(field as Retained)) continue;
      const v = out[field];
      if (v === undefined || v === "" || !Number.isFinite(Number(v))) continue;
      out[field] = new Big(v).times(kept).div(100).round(4).toString();
    }
  }
  for (const f of borrowed) delete out[f];
  return out as T;
}

export { startFromName } from "./start-name";

/**
 * A cibo's own factors (Q-331 (a), stato §18: FD-95 folded): «stato.<key>.<micro>» = % kept, with
 * its source — measured or read for this cibo, so it wins over its gruppo's median (MOD-12).
 */
export const STATO_PREFIX = "stato.";
/** A cibo's own share of resistant starch for a stato: «stato.inFrigo.rs» (% of the starch). */
export const RS_OWN = "rs";
/** Every catalog field a cibo's own factors may use. */
export const OWN_FACTOR_FIELDS: readonly string[] = STATI.flatMap((s) => [
  ...RETAINED.map((m) => STATO_PREFIX + s.key + "." + m),
  // its share of the starch turned resistant, where the stato makes some (Q-338 (a))
  ...(s.rsShare ? [STATO_PREFIX + s.key + "." + RS_OWN] : []),
]);
/** A catalog field «stato.lessato.vitC» → [«lessato», «vitC»]; null for any other. */
export function ownFactorOf(field: string): [string, Retained | typeof RS_OWN] | null {
  if (!field.startsWith(STATO_PREFIX)) return null;
  const [key, micro] = field.slice(STATO_PREFIX.length).split(".");
  return key && micro && ([...RETAINED, RS_OWN] as readonly string[]).includes(micro)
    ? [key, micro as Retained | typeof RS_OWN]
    : null;
}
/** By stato key: % kept per micro, and the source that says so. */
export type OwnFactors = Readonly<
  Record<
    string,
    { kept: Partial<Record<Retained, number>>; rs?: number; source?: string }
  >
>;

/** The stati with this cibo's own factors over its gruppo's row (a micro it has none for keeps the gruppo's). */
export function withOwn(
  stati: readonly Stato[],
  group: string,
  own: OwnFactors | undefined,
): Stato[] {
  if (!own) return [...stati];
  return stati.map((s) => {
    const o = own[s.key];
    const row = s.kept[group];
    if (!o || !row) return s;
    const kept = RETAINED.map((m, i) => o.kept[m] ?? row[i]!) as unknown as Row;
    return {
      ...s,
      kept: { ...s.kept, [group]: kept },
      // his share of the starch turned resistant, where the gruppo has one (Q-338 (a))
      ...(o.rs !== undefined && s.rsShare?.[group] !== undefined
        ? { rsShare: { ...s.rsShare, [group]: o.rs } }
        : {}),
      source: o.source ?? s.source,
    };
  });
}

/**
 * A riga's stati (Q-332 (a)): each a number among its values — «stato.<key>» = 1; the parte
 * edibile its share eaten in % (100: weighed as eaten, the share off). A riga with none was logged
 * before the stati: the parte edibile on, as FD-09 always applied it.
 */
export function lineStati(values: Readonly<Record<string, string>>): string[] {
  return Object.entries(values).flatMap(([f, v]) =>
    f.startsWith(STATO_PREFIX) &&
    !f.slice(STATO_PREFIX.length).includes(".") &&
    !(f === STATO_PREFIX + "parteEdibile" && Number(v) >= 100)
      ? [f.slice(STATO_PREFIX.length)]
      : [],
  );
}

/** Whether a riga carries its stati (logged or changed since Q-332 (a)). */
export const hasLineStati = (values: Readonly<Record<string, string>>) =>
  Object.keys(values).some(
    (f) => f.startsWith(STATO_PREFIX) && !f.slice(STATO_PREFIX.length).includes("."),
  );

/**
 * A cibo's values per 100 g eaten (with its marca's and confezione's) → a riga's snapshot as eaten
 * after `pick` (keys), and the pick as its numbers (Q-332 (a)). Null when the pick is not one the
 * chain allows on this cibo.
 */
export function eatenWith(
  per100: Readonly<Record<string, string>>,
  cibo: {
    group?: string | undefined;
    edible?: string | null | undefined;
    start: Start;
    own?: OwnFactors | undefined;
  },
  pick: readonly string[],
): Record<string, string> | null {
  const group = cibo.group ?? null;
  const prep = preparazioniFor(group, cibo.edible ? Number(cibo.edible) : null);
  const options = [
    ...prep,
    ...(group ? withOwn(statiFor(group, cibo.start), group, cibo.own) : []),
  ];
  const chosen = pick.map((k) => options.find((o) => o.key === k));
  if (chosen.some((s) => !s)) return null;
  const stati = chosen as Stato[];
  if (!allowed(stati, cibo.start)) return null;
  const out: Record<string, string> = {
    // no gruppo: no cottura is offered, the parte edibile still applies
    ...applyStati(per100, group ?? "-", stati),
  };
  for (const s of stati)
    out[STATO_PREFIX + s.key] = s.share !== undefined ? String(s.share) : "1";
  // the share off: said, so a riga with stati is never read as one logged before them
  if (prep.length > 0 && !pick.includes("parteEdibile"))
    out[STATO_PREFIX + "parteEdibile"] = "100";
  return out;
}

/**
 * A saved pasto's riga's preset stati (Q-410 (a), FD-96): the pick's keys under `stati` in the
 * part's `defaults`, beside its marca and confezione. Undefined: none set — the riga as weighed.
 */
export const PRESET_FIELD = "stati";
export function presetStati(
  defaults: Readonly<Record<string, unknown>>,
): string[] | undefined {
  const x = defaults[PRESET_FIELD];
  return Array.isArray(x) && x.every((k) => typeof k === "string")
    ? (x as string[])
    : undefined;
}

/** A cibo's own factors from its catalog fields («stato.lessato.vitC» = 40), by stato key. */
export function ownOf(values: Readonly<Record<string, string>>): OwnFactors | undefined {
  const out: Record<string, { kept: Partial<Record<Retained, number>>; rs?: number }> =
    {};
  for (const [f, v] of Object.entries(values)) {
    const o = ownFactorOf(f);
    if (!o || !Number.isFinite(Number(v))) continue;
    const x = (out[o[0]] ??= { kept: {} });
    if (o[1] === RS_OWN) x.rs = Number(v);
    else x.kept[o[1]] = Number(v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * A riga's saved stati as stati (Q-332 (a)), for what is read from its cibo on each view (micros,
 * kinds): the parte edibile with the share the riga keeps, the rest the cibo's gruppo's, its own
 * factors first. The chain was checked when it was saved.
 */
export function statiOfLine(
  values: Readonly<Record<string, string>>,
  group: string | null | undefined,
  own: OwnFactors | undefined,
): Stato[] {
  const keys = lineStati(values);
  const share = Number(values[STATO_PREFIX + "parteEdibile"]);
  const prep = keys.includes("parteEdibile") ? preparazioniFor(group, share) : [];
  const rest = STATI.filter((s) => keys.includes(s.key));
  return [...prep, ...(group ? withOwn(rest, group, own) : [])];
}

/** The groups a pasto takes as a whole (W-88 (3), stato §29): the keeping and the warming. */
export const KEEPING: readonly StateGroup[] = ["conservazione", "riscaldamento"];

/** A riga under a pasto's keeping row: its stati (the chain's links), how it was bought, its pick. */
export type KeepRiga = { options: readonly Link[]; start: Start; on: readonly string[] };

/** Whether a riga has `key` on, or can take it by the chain's rule. */
export function keepTakes(l: KeepRiga, key: string): boolean {
  const o = l.options.find((x) => x.key === key);
  return !!o && (l.on.includes(key) || offered(l.on, o, l.options, l.start));
}

/**
 * Every keeping stato some riga of a pasto has among its stati, in the chain's order, each with
 * whether a riga can take it now (Q-343 (a): the row on every pasto, the rest dimmed).
 */
export function keepingAll(lines: readonly KeepRiga[]): { link: Link; takes: boolean }[] {
  const keys: Link[] = [];
  for (const l of lines)
    for (const o of l.options)
      if (KEEPING.includes(o.group) && !keys.some((k) => k.key === o.key)) keys.push(o);
  return keys
    .sort((a, b) => KEEPING.indexOf(a.group) - KEEPING.indexOf(b.group))
    .map((link) => ({ link, takes: lines.some((l) => keepTakes(l, link.key)) }));
}

/** The keeping stati some riga of a pasto can take, in the chain's order (stato §29). */
export const keepingKeys = (lines: readonly KeepRiga[]): Link[] =>
  keepingAll(lines).flatMap((k) => (k.takes ? [k.link] : []));

/** A pasto's keeping stato is on when every riga that can take it has it. */
export const keepingOn = (lines: readonly KeepRiga[], key: string): boolean =>
  lines.some((l) => keepTakes(l, key)) &&
  lines.every((l) => !keepTakes(l, key) || l.on.includes(key));

/**
 * A tap on a pasto's keeping stato: each riga's new pick, or null where it does not change
 * (on: cleared where it is; off: set where it can be). Totals = parts (stato §17).
 */
export function keepingNext(
  lines: readonly KeepRiga[],
  key: string,
): (string[] | null)[] {
  const wasOn = keepingOn(lines, key);
  return lines.map((l) =>
    keepTakes(l, key) && l.on.includes(key) === wasOn
      ? toggled(l.on, key, l.options, l.start)
      : null,
  );
}
