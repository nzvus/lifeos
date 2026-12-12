/**
 * E5 Targets — micronutrients for adults (engines.md E5; kinds.md's list).
 * Each target is EFSA's reference value for the person's sex and age:
 *   PRI   population reference intake (covers nearly everyone)
 *   AI    adequate intake (when a PRI cannot be set)
 *   safe  sodium's "safe and adequate intake" (EFSA 2019), read as an upper aim
 * and, where EFSA set one, the upper level with its scope: some apply only to
 * a form (preformed retinol, folic acid) or to supplements (magnesium salts),
 * so they never judge a day's food as a whole.
 * Sources (checked 2026-10-17):
 *   EFSA DRV summary report, 2017 (EFSA Supporting Publication 2017:e15121),
 *     tables 5, 7, 9, 11 and the magnesium AI;
 *   EFSA NDA 2019, sodium (EFSA Journal 2019;17(9):e05778);
 *   EFSA/SCF overview of ULs, version 11, August 2025: vitamin A and iron
 *     2024 (iron: a safe level, 40 mg), selenium 2023 (255 µg), calcium 2012,
 *     vitamin D 2023, folate 2023, iodine SCF 2003, magnesium SCF 2001.
 * Added 2026-12-12 (Q-486 (a)), read in the same 2017 summary (tables 4–11, §5.13, §5.15, §5.2):
 *   vitamin E as α-tocopherol AI 13 / 11 mg; vitamin K as phylloquinone AI 70 µg; choline AI
 *   400 mg; zinc by the day's phytate (300 · 600 · 900 · 1 200 mg): PRI 9,4 · 11,7 · 14,0 · 16,3
 *   for men, 7,5 · 9,3 · 11,0 · 12,7 for women. Upper levels: vitamin E 300 mg from all sources
 *   (EFSA 2024, EFSA Journal 22(8):e8953), zinc 25 mg (SCF 2002, EFSA's UL summary 2024).
 * Children, pregnancy and lactation have other values: not covered yet.
 */

export type Micro =
  | "vitA"
  | "vitC"
  | "vitD"
  | "vitE"
  | "vitK"
  | "b12"
  | "folate"
  | "choline"
  | "ca"
  | "fe"
  | "zn"
  | "mg"
  | "k"
  | "na"
  | "i"
  | "se";

export type MicroTarget = {
  micro: Micro;
  unit: "mg" | "µg";
  /** What the value is: PRI, AI, or a safe intake read as an upper aim. */
  kind: "PRI" | "AI" | "safe";
  value: number;
  upper: {
    value: number;
    kind: "UL" | "safe";
    /** What the upper level applies to; only "total" judges a day's food. */
    scope:
      | "total"
      | "preformed retinol"
      | "folic acid and its salts"
      | "supplements and added salts";
  } | null;
};

export const MICROS: readonly Micro[] = [
  "vitA",
  "vitC",
  "vitD",
  "vitE",
  "vitK",
  "b12",
  "folate",
  "choline",
  "ca",
  "fe",
  "zn",
  "mg",
  "k",
  "na",
  "i",
  "se",
];

/**
 * Zinc's reference depends on the phytate eaten with it (EFSA 2014): the level used here. His 30
 * days to 11 Dec hold ≈ 80 g of oats a day, which alone bring ≈ 700 mg (phytate per food from
 * Schlemmer 2009's ranges; not in USDA's tables), ≈ 1 200 with his nuts and chocolate: 900, the
 * level below. Decided by Claude 12 Dec; undo: this number.
 */
export const ZINC_PHYTATE = 900;
/** Phytate level → [AR, PRI] in mg, men and women (EFSA 2017 summary, tables 4–7). */
export const ZINC_BY_PHYTATE: Record<
  number,
  { male: [number, number]; female: [number, number] }
> = {
  300: { male: [7.5, 9.4], female: [6.2, 7.5] },
  600: { male: [9.3, 11.7], female: [7.6, 9.3] },
  900: { male: [11.0, 14.0], female: [8.9, 11.0] },
  1200: { male: [12.7, 16.3], female: [10.2, 12.7] },
};

export function microTargets(p: {
  sex: "male" | "female";
  age: number;
  /** Women's iron: 16 mg before the menopause, 11 after. Default: from 50 years. */
  postmenopausal?: boolean | undefined;
}): MicroTarget[] {
  if (!(p.age >= 18)) throw new RangeError(`adult values only (18+), got age ${p.age}`);
  const male = p.sex === "male";
  const post = p.postmenopausal ?? p.age >= 50;
  const t = (
    micro: Micro,
    unit: MicroTarget["unit"],
    kind: MicroTarget["kind"],
    value: number,
    upper: MicroTarget["upper"] = null,
  ): MicroTarget => ({ micro, unit, kind, value, upper });
  return [
    t("vitA", "µg", "PRI", male ? 750 : 650, {
      value: 3000,
      kind: "UL",
      scope: "preformed retinol",
    }),
    t("vitC", "mg", "PRI", male ? 110 : 95),
    t("vitD", "µg", "AI", 15, { value: 100, kind: "UL", scope: "total" }),
    t("vitE", "mg", "AI", male ? 13 : 11, { value: 300, kind: "UL", scope: "total" }),
    t("vitK", "µg", "AI", 70),
    t("b12", "µg", "AI", 4),
    t("folate", "µg", "PRI", 330, {
      value: 1000,
      kind: "UL",
      scope: "folic acid and its salts",
    }),
    t("choline", "mg", "AI", 400),
    t("ca", "mg", "PRI", p.age < 25 ? 1000 : 950, {
      value: 2500,
      kind: "UL",
      scope: "total",
    }),
    t("fe", "mg", "PRI", male || post ? 11 : 16, {
      value: 40,
      kind: "safe",
      scope: "total",
    }),
    t("zn", "mg", "PRI", ZINC_BY_PHYTATE[ZINC_PHYTATE]![male ? "male" : "female"][1], {
      value: 25,
      kind: "UL",
      scope: "total",
    }),
    t("mg", "mg", "AI", male ? 350 : 300, {
      value: 250,
      kind: "UL",
      scope: "supplements and added salts",
    }),
    t("k", "mg", "AI", 3500),
    t("na", "mg", "safe", 2000),
    t("i", "µg", "AI", 150, { value: 600, kind: "UL", scope: "total" }),
    t("se", "µg", "AI", 70, { value: 255, kind: "UL", scope: "total" }),
  ];
}

export type MicroState = "short" | "met" | "over";

/**
 * Micros the body mostly makes itself: the food's share is shown, never counted among the day's
 * «coperti» (vitamin D — the sun is not logged; FD-40, his Q-408 (a)).
 */
export const NOT_COUNTED: ReadonlySet<Micro> = new Set<Micro>(["vitD"]);

/**
 * Where a day's (or a week's mean) intake stands. Sodium is an upper aim: met at or under it.
 * The others are met from their value; over only past an upper level whose scope is the total.
 */
export function microState(intake: number, t: MicroTarget): MicroState {
  if (t.kind === "safe") return intake <= t.value ? "met" : "over";
  if (t.upper && t.upper.scope === "total" && intake > t.upper.value) return "over";
  return intake >= t.value ? "met" : "short";
}
