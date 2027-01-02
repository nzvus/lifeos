/**
 * core/food/intake.ts — what makes an ingredient an «assunzione» (FD-64; his «yc» on
 * Q-132 (a) and Q-145 (a), 29–30 Nov): one mark, «presa a dosi», stored as `intake`
 * when he sets it; else proposed when it carries a compound taken by doses (caffeine,
 * creatine, taurine: `DOSED`; alcohol and EPA+DHA are not). The kcal guess (≤ 4/100) is gone: it named Sale, Gran Brodo and
 * Coca-Cola Zero (proposal §3). Its dose is what one tap logs: his «Di solito» (the
 * stored `dose`, PAT-107), else his usual quantity (MOD-51) — one number, not two. Pure.
 */
import { DOSED } from "./compounds";

export const INTAKE_FIELDS = ["intake", "dose", "doseName"] as const;

export type IntakeOf = {
  /** What one tap logs, in the food's unit. */
  dose: string;
  /** How a dose is called («capsula»), when it has a name. */
  doseName: string | null;
  /** Marked by him (true) or proposed by a compound (false). */
  chosen: boolean;
};

export function intakeOf(f: {
  /** Its compounds per 100 (COMPOUND_FIELDS), when any. */
  compounds?: Readonly<Record<string, string>>;
  /** Stored: "intake" (true/false), "dose", "doseName". */
  stored: Readonly<Record<string, string | boolean>>;
  lastQty: string | null;
}): IntakeOf | null {
  const set = f.stored["intake"];
  const proposed = DOSED.some((k) => Number(f.compounds?.[k]) > 0);
  if (set === false || (set !== true && !proposed)) return null;
  const dose =
    typeof f.stored["dose"] === "string" && Number(f.stored["dose"]) > 0
      ? String(Number(f.stored["dose"]))
      : f.lastQty && Number(f.lastQty) > 0
        ? String(Number(f.lastQty))
        : null;
  if (dose === null) return null;
  return {
    dose,
    doseName: typeof f.stored["doseName"] === "string" ? f.stored["doseName"] : null,
    chosen: set === true,
  };
}

const TYPED = /^(.*\S)\s+(\d{1,4}(?:[.,]\d{1,2})?)\s?(g|ml)$/i;

/**
 * An assunzione as typed to make one (W-42): its name, then what one dose weighs («Magnesio 3 g»).
 * Null with no weight: a dose is never guessed. Pure.
 */
export function typedIntake(
  raw: string,
): { name: string; dose: string; unit: "g" | "ml" } | null {
  const m = TYPED.exec(raw.trim());
  const dose = Number(m?.[2]?.replace(",", "."));
  if (!m || !(dose > 0)) return null;
  return {
    name: m[1]!,
    dose: String(dose),
    unit: m[3]!.toLowerCase() === "ml" ? "ml" : "g",
  };
}

/** What a dose carries (caffeine mg, creatine g) as the food keeps it, per 100 eaten (FD-09), and back. */
export const perDose = (per100: number, dose: number, edible = 100): number =>
  +((per100 * dose * edible) / 10_000).toFixed(3);
export const per100Of = (inDose: number, dose: number, edible = 100): number =>
  +((inDose * 10_000) / (dose * edible)).toFixed(3);
