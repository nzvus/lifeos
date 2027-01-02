/**
 * core/food/plausible.ts — combinations of an ingredient's values per 100 that cannot be (FD-08;
 * his §227 (2), his pick «Save, mark it», 21 Nov). Nothing is refused here: each doubt names the
 * values it involves and why, and the box marks them «da controllare». A value's own maximum and
 * NOVA stay hard limits (`checkFood`). Pure.
 */
import { microTargets, MICROS } from "../engines/targets/micros";
import { KINDS, MACROS, type Macro } from "./kinds";

/** Kinds typed by hand that are more than their macro: it first, then they, with both amounts in g. */
export type KindDoubt = {
  why: "kinds";
  fields: string[];
  macro: Macro;
  total: number;
  grams: number;
  /** Whose numbers they are, where a food has more than one marca. */
  of?: string;
};
export type Doubt =
  | KindDoubt
  | { why: "sugars"; fields: ["sugars", "carbs"] }
  | { why: "saturated"; fields: ["saturatedFat", "fat"] }
  | { why: "fish"; fields: ["epa_dha", "fat_n3" | "fat"] }
  | { why: "over100"; fields: string[]; total: number }
  | { why: "kcal"; fields: ["kcal"]; expected: number }
  | { why: "micro"; fields: [string]; micro: string; times: number };

/** Label rounding allowed on each comparison, in g. */
const ROUND = 0.5;
/** kcal from 4·P + 4·C + 9·G + 2·F + 7·alcohol (Atwater; Reg. 1169/2011 Annex XIV). */
const ATWATER = { protein: 4, carbs: 4, fat: 9, fibre: 2, alcohol: 7 } as const;
const KCAL_OFF = 0.15;
const KCAL_MIN = 20;
/** And at least this far: a small food's label rounds, its acids and fibre count apart (his data, 24 Nov). */
const KCAL_GAP = 15;
const MICRO_TIMES = 10;

/** Each upper level of an adult (FD-40), by micro; the same for both sexes where one is set. */
const UPPER: ReadonlyMap<string, number> = new Map(
  microTargets({ sex: "male", age: 30 }).flatMap((t) =>
    t.upper ? [[t.micro, t.upper.value] as const] : [],
  ),
);

type Values = Readonly<Record<string, number | undefined>>;

/**
 * Kinds typed by hand are grams (Q-689 (a)): alone or summed they cannot be more than their macro, and
 * are drawn cut to it. A macro not known is no doubt.
 */
export function kindDoubts(v: Values, typed: readonly string[]): KindDoubt[] {
  return MACROS.flatMap((macro) => {
    const kinds = KINDS[macro]
      .map((k) => macro + "_" + k)
      .filter((f) => typed.includes(f) && (v[f] ?? 0) > 0);
    const total = +kinds.reduce((t, f) => t + v[f]!, 0).toFixed(4);
    const grams = v[macro];
    return grams !== undefined && total > grams + ROUND
      ? [{ why: "kinds" as const, fields: [macro, ...kinds], macro, total, grams }]
      : [];
  });
}

/** `typed`: the kinds typed by hand among the values (`typed-kinds.ts`). */
export function doubts(v: Values, typed: readonly string[] = []): Doubt[] {
  const n = (k: string) => v[k];
  const out: Doubt[] = [];
  const sugars = n("sugars");
  const carbs = n("carbs");
  if (sugars !== undefined && carbs !== undefined && sugars > carbs + ROUND)
    out.push({ why: "sugars", fields: ["sugars", "carbs"] });
  const sat = n("saturatedFat");
  const fat = n("fat");
  if (sat !== undefined && fat !== undefined && sat > fat + ROUND)
    out.push({ why: "saturated", fields: ["saturatedFat", "fat"] });
  // EPA+DHA is a part of the omega-3, and they of the fat: theirs only as typed, a source's are shares
  const whole = typed.includes("fat_n3") && n("fat_n3") !== undefined ? "fat_n3" : "fat";
  const fish = n("epa_dha");
  if (fish !== undefined && n(whole) !== undefined && fish / 1000 > n(whole)! + ROUND)
    out.push({ why: "fish", fields: ["epa_dha", whole] });

  const mass = ["protein", "carbs", "fat", "fibre", "salt", "alcohol"].filter(
    (k) => n(k) !== undefined,
  );
  const total = mass.reduce((t, k) => t + n(k)!, 0);
  if (total > 100 + ROUND) out.push({ why: "over100", fields: mass, total });

  const kcal = n("kcal");
  if (
    kcal !== undefined &&
    (["protein", "carbs", "fat"] as const).every((k) => n(k) !== undefined)
  ) {
    const expected = (Object.keys(ATWATER) as (keyof typeof ATWATER)[]).reduce(
      (t, k) => t + ATWATER[k] * (n(k) ?? 0),
      0,
    );
    if (
      expected >= KCAL_MIN &&
      Math.abs(kcal - expected) > Math.max(KCAL_OFF * expected, KCAL_GAP)
    )
      out.push({ why: "kcal", fields: ["kcal"], expected: Math.round(expected) });
  }

  // a macro's kinds from a source are no doubt: they are read as shares of it, so they always make its
  // total (`macroKinds`; W-179: estimates never fitted to his label were marked on 8 foods)
  out.push(...kindDoubts(v, typed));

  for (const micro of MICROS) {
    const x = n(micro);
    const ul = UPPER.get(micro);
    if (x !== undefined && ul !== undefined && x > MICRO_TIMES * ul)
      out.push({ why: "micro", fields: [micro], micro, times: Math.floor(x / ul) });
  }
  return out;
}
