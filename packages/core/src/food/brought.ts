/**
 * core/food/brought.ts — what a meal's or a food's lines bring to its score whatever the day (E7;
 * `score.ts` judges it by the day's references): its energy, each nutrient the density and the
 * limits read, the parts no reference enters (the quality of its carbs and fats, sazietà, varietà)
 * and each line's share of each. Made once for the same lines (W-237 A1): a food is judged for its
 * row, its preps, the meals it is in and the value per euro, on every day drawn, and between two
 * days only the references change.
 */
import { sharesOf } from "../engines/judgements/cuts";
import type { Micro } from "../engines/targets";
import { frozenText } from "./frozen-text";
import { FIBRE_TYPES, KIND_FIELDS, macroKinds } from "./kinds";
import { TYPED_KINDS } from "./typed-kinds";
import { dayMicros } from "./micros";

export type ScoreLine = {
  /** The line's key, for its share of each criterion (MOD-61). */
  key?: string;
  quantity: string;
  values: Record<string, string>;
  estimates?: Record<string, string> | undefined;
};

/** The micros the density reads. */
export const DENSITY_MICROS: readonly Micro[] = [
  "k",
  "ca",
  "fe",
  "mg",
  "vitA",
  "vitC",
  "vitD",
  "folate",
];
const QUALITY: Record<string, number> = { high: 1, medium: 0.8, low: 0.6, none: 0.7 };
const SODIUM_PER_SALT = 0.4;
/** A nutrient counts when the foods carrying it make this much of the energy. */
const COVER = 0.8;
const MIN_KCAL = 5;
/** A line's price per 100 (core/food/cost `PRICE_FIELD`), in cents. */
const PRICE = "cents";

/** The parts no reference of the day enters. */
export type OwnParts = {
  /** E7 FOOD v2 (the developer's ticks, 2026-10-25); null where not known. */
  carbsQuality: number | null;
  fatQuality: number | null;
  satiety: number | null;
  variety: number | null;
  /** Null because the thing has too little of it to judge, not because it is not known. */
  notItsOwn: readonly ("carbsQuality" | "fatQuality" | "variety")[];
  /**
   * Carbs quality and sazietà read for fuel (FD-51, `moment.ts`): carbs quality mirrored (refined,
   * little fibre = fast), sazietà as 1 − its fibre half (little fibre = light; protein does not
   * count against). Used only in the moment «prima di una sessione».
   */
  fuel: { carbsQuality: number | null; satiety: number | null };
};

export type Brought = {
  kcal: number;
  /** Protein by its quality, g. */
  protein: number;
  fibre: number;
  micros: Partial<Record<Micro, number>>;
  omega3: number;
  euros: number;
  /** What the foods carrying it make enough of the energy to count. */
  known: ReadonlySet<Micro | "protein" | "fibre" | "omega3" | "price">;
  /** Each limit known, with its grams. */
  limited: readonly (readonly [string, number])[];
  own: OwnParts;
};
/** Each line's share of what each criterion adds up, in the lines' order (`lineShares`). */
export type Shares = {
  quality: readonly number[];
  fibre: readonly number[];
  micros: Partial<Record<Micro, readonly number[]>>;
  omega3: readonly number[];
  protein: readonly number[];
  carbs: readonly number[];
  fat: readonly number[];
  limits: Record<string, readonly number[]>;
};

/** A line's values read here, and its estimates: all that what is below depends on. */
const VALUES = [
  "kcal",
  "protein",
  "carbs",
  "fat",
  "fibre",
  "salt",
  "saturatedFat",
  PRICE,
] as const;
const ESTIMATES = [...KIND_FIELDS, ...DENSITY_MICROS, "group", FIBRE_TYPES, TYPED_KINDS];
const estimatesText = frozenText((est) =>
  JSON.stringify(ESTIMATES.map((f) => est?.[f] ?? null)),
);
/** The lines' text: two that differ in anything read here never share one. */
function textOf(lines: readonly ScoreLine[], servings: string | null): string {
  let text = servings ?? "1";
  for (const l of lines) {
    text += `\n${l.quantity}`;
    for (const f of VALUES) text += `\n${l.values[f] ?? "none"}`;
    text += `\n${estimatesText(l.estimates)}`;
  }
  return text;
}
/** The most lines remembered; an old one is never wrong, being all in its text. */
const MOST = 3_000;
function remembered<T>(
  make: (lines: readonly ScoreLine[], servings: string | null) => T,
) {
  const had = new Map<string, T>();
  return (lines: readonly ScoreLine[], servings: string | null): T => {
    const key = textOf(lines, servings);
    let got = had.get(key);
    if (got === undefined) {
      if (had.size >= MOST) had.clear();
      had.set(key, (got = make(lines, servings)));
    }
    return got;
  };
}

/** What the lines bring; null under 5 kcal (a coffee): no score. */
export const broughtBy = remembered(bring);
/** The lines' shares. */
export const sharesBy = remembered(share);

/** The lines without their keys, as the splits take them. */
const bare = (l: ScoreLine) => ({
  quantity: l.quantity,
  values: l.values,
  ...(l.estimates ? { estimates: l.estimates } : {}),
});
const amountOf = (servings: string | null) => {
  const times = Number(servings ?? "1");
  return (l: ScoreLine, field: string) =>
    (Number(l.values[field] ?? 0) * Number(l.quantity) * times) / 100;
};
/** Protein by its quality. */
const qualityOf = (protein: Record<string, number>) =>
  Object.entries(protein).reduce(
    (a, [k, g]) => a + g * (QUALITY[k] ?? QUALITY["none"]!),
    0,
  );

/** 0 at `bad`, 1 at `good`, straight between (either order). */
const ramp = (v: number, bad: number, good: number) =>
  Math.max(0, Math.min(1, (v - bad) / (good - bad)));
const meanOf = (xs: readonly (number | null)[]) => {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};

function bring(lines: readonly ScoreLine[], servings: string | null): Brought | null {
  const amount = amountOf(servings);
  const kcalOf = (l: ScoreLine) => amount(l, "kcal");
  const kcal = lines.reduce((a, l) => a + kcalOf(l), 0);
  if (!(kcal >= MIN_KCAL)) return null;
  const per100 = 100 / kcal;
  const total = (field: string) => lines.reduce((a, l) => a + amount(l, field), 0);
  // Whether the foods carrying a value make enough of the meal's energy to count it.
  const covered = (has: (l: ScoreLine) => boolean) =>
    lines.reduce((a, l) => a + (has(l) ? kcalOf(l) : 0), 0) / kcal >= COVER;
  const own = lines.map(bare);
  const kinds = macroKinds(own, servings);

  const known = new Set<Micro | "protein" | "fibre" | "omega3" | "price">();
  if (covered((l) => l.values["protein"] !== undefined)) known.add("protein");
  if (covered((l) => l.values["fibre"] !== undefined)) known.add("fibre");
  for (const m of DENSITY_MICROS)
    if (covered((l) => l.estimates?.[m] !== undefined)) known.add(m);
  if (covered((l) => l.estimates?.["fat_n3"] !== undefined || amount(l, "fat") === 0))
    known.add("omega3");
  if (covered((l) => l.values[PRICE] !== undefined)) known.add("price");

  const limited: [string, number][] = [];
  if (covered((l) => l.values["salt"] !== undefined))
    limited.push(["sodium", total("salt") * SODIUM_PER_SALT]);
  if (covered((l) => l.values["saturatedFat"] !== undefined))
    limited.push(["saturated", total("saturatedFat")]);
  if (
    covered((l) => l.estimates?.["carbs_free"] !== undefined || amount(l, "carbs") === 0)
  )
    limited.push(["freeSugars", kinds.carbs["free"] ?? 0]);
  if (covered((l) => l.estimates?.["fat_trans"] !== undefined || amount(l, "fat") === 0))
    limited.push(["trans", kinds.fat["trans"] ?? 0]);

  // Carbohydrate quality: the share from whole or intrinsic sources (≥ 75 % good, ≤ 30 %
  // poor) and carbs per gram of fibre (≤ 10:1 good, ≥ 25:1 poor; Liu 2023's 10:1 ratio).
  const carbs = total("carbs");
  const carbKinds = Object.values(kinds.carbs).reduce((a, b) => a + b, 0);
  const carbsQuality =
    carbs >= 5
      ? meanOf([
          carbKinds > 0 &&
          covered(
            (l) =>
              l.estimates?.["carbs_whole"] !== undefined ||
              l.estimates?.["carbs_intrinsic"] !== undefined ||
              amount(l, "carbs") === 0,
          )
            ? ramp(
                ((kinds.carbs["whole"] ?? 0) + (kinds.carbs["intrinsic"] ?? 0)) /
                  carbKinds,
                0.3,
                0.75,
              )
            : null,
          covered((l) => l.values["fibre"] !== undefined)
            ? total("fibre") > 0
              ? ramp(carbs / total("fibre"), 25, 10)
              : 0
            : null,
        ])
      : null;
  // Fat quality: unsaturated against saturated (≥ 2:1 good, ≤ 0.5:1 poor; AHA).
  const fat = total("fat");
  const unsat =
    (kinds.fat["mufa"] ?? 0) + (kinds.fat["pufa6"] ?? 0) + (kinds.fat["n3"] ?? 0);
  const sat = kinds.fat["sfa"] ?? 0;
  const fatQuality =
    fat >= 3 &&
    covered((l) => l.estimates?.["fat_mufa"] !== undefined || amount(l, "fat") === 0)
      ? sat > 0
        ? ramp(unsat / sat, 0.5, 2)
        : 1
      : null;
  // Satiety: protein and fibre per 100 kcal (≥ 6 g and ≥ 2 g full; Holt 1995's satiety index).
  const fibreFull = covered((l) => l.values["fibre"] !== undefined)
    ? ramp(total("fibre") * per100, 0.3, 2)
    : null;
  const satiety = meanOf([
    covered((l) => l.values["protein"] !== undefined)
      ? ramp(total("protein") * per100, 1, 6)
      : null,
    fibreFull,
  ]);
  // Variety: the food groups of the lines bringing ≥ 10 % of its energy (a meal of one food: none).
  const groups = new Set(
    lines
      .filter((l) => kcalOf(l) >= 0.1 * kcal && l.estimates?.["group"])
      .map((l) => l.estimates!["group"]!),
  );
  const variety =
    lines.length >= 2 && groups.size > 0
      ? ([0, 0.25, 0.6, 0.85][groups.size] ?? 1)
      : null;
  return {
    kcal,
    protein: qualityOf(kinds.protein),
    fibre: total("fibre"),
    micros: dayMicros([{ servings, lines: own }]),
    omega3: kinds.fat["n3"] ?? 0,
    euros: total(PRICE) / 100,
    known,
    limited,
    own: {
      carbsQuality,
      fatQuality,
      satiety,
      variety,
      notItsOwn: [
        ...(carbs < 5 ? (["carbsQuality"] as const) : []),
        ...(fat < 3 ? (["fatQuality"] as const) : []),
        ...(lines.length < 2 ? (["variety"] as const) : []),
      ],
      fuel: {
        carbsQuality: carbsQuality === null ? null : 1 - carbsQuality,
        satiety: fibreFull === null ? null : 1 - fibreFull,
      },
    },
  };
}

function share(lines: readonly ScoreLine[], servings: string | null): Shares {
  const amount = amountOf(servings);
  const of = (field: string) => sharesOf(lines.map((l) => amount(l, field)));
  const kinds = lines.map((l) => macroKinds([bare(l)], servings));
  const micros = lines.map((l) => dayMicros([{ servings, lines: [bare(l)] }]));
  return {
    quality: sharesOf(kinds.map((k) => qualityOf(k.protein))),
    fibre: of("fibre"),
    micros: Object.fromEntries(
      DENSITY_MICROS.map((m) => [m, sharesOf(micros.map((x) => x[m] ?? 0))]),
    ),
    omega3: sharesOf(kinds.map((k) => k.fat["n3"] ?? 0)),
    protein: of("protein"),
    carbs: of("carbs"),
    fat: of("fat"),
    limits: {
      sodium: of("salt"),
      saturated: of("saturatedFat"),
      freeSugars: sharesOf(kinds.map((k) => k.carbs["free"] ?? 0)),
      trans: sharesOf(kinds.map((k) => k.fat["trans"] ?? 0)),
    },
  };
}
