/**
 * core/food/plausible.ts — combinations of an ingrediente's values per 100 that cannot be (FD-08;
 * his §227 (2), his pick «Save, mark it», 21 Nov). Nothing is refused here: each doubt names the
 * values it involves and why, and the box marks them «da controllare». A value's own maximum and
 * NOVA stay hard limits (`checkFood`). Pure.
 */
import { microTargets, MICROS } from "../engines/targets/micros";

export type Doubt =
  | { why: "sugars"; fields: ["sugars", "carbs"] }
  | { why: "saturated"; fields: ["saturatedFat", "fat"] }
  | { why: "over100"; fields: string[]; total: number }
  | { why: "kcal"; fields: ["kcal"]; expected: number }
  | { why: "kinds"; fields: [string]; macro: string; sum: number }
  | { why: "micro"; fields: [string]; micro: string; times: number };

/** Label rounding allowed on each comparison, in g. */
const ROUND = 0.5;
/** kcal from 4·P + 4·C + 9·G + 2·F (Atwater; fibre 2 kcal/g, Reg. 1169/2011 Annex XIV). */
const ATWATER = { protein: 4, carbs: 4, fat: 9, fibre: 2 } as const;
const KCAL_OFF = 0.15;
const KCAL_MIN = 20;
/** And at least this far: a small food's label rounds, its acids and fibre count apart (his data, 24 Nov). */
const KCAL_GAP = 15;
const MICRO_TIMES = 10;
/** The macros whose kinds are stored as `<macro>_<kind>` (his §224). */
const KIND_OF = ["protein", "carbs", "fat", "fibre"] as const;

/** Each upper level of an adult (FD-40), by micro; the same for both sexes where one is set. */
const UPPER: ReadonlyMap<string, number> = new Map(
  microTargets({ sex: "male", age: 30 }).flatMap((t) =>
    t.upper ? [[t.micro, t.upper.value] as const] : [],
  ),
);

export function doubts(v: Readonly<Record<string, number | undefined>>): Doubt[] {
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

  const mass = ["protein", "carbs", "fat", "fibre", "salt"].filter(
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

  for (const macro of KIND_OF) {
    const whole = n(macro);
    if (whole === undefined) continue;
    const sum = Object.entries(v)
      .filter(([k, x]) => k.startsWith(macro + "_") && x !== undefined)
      .reduce((t, [, x]) => t + x!, 0);
    if (sum > whole + ROUND) out.push({ why: "kinds", fields: [macro], macro, sum });
  }

  for (const micro of MICROS) {
    const x = n(micro);
    const ul = UPPER.get(micro);
    if (x !== undefined && ul !== undefined && x > MICRO_TIMES * ul)
      out.push({ why: "micro", fields: [micro], micro, times: Math.floor(x / ul) });
  }
  return out;
}
