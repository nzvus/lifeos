/**
 * core/food/intake.ts — what makes an ingrediente an «assunzione» (FD-64; his «yc» on
 * Q-132 (a) and Q-145 (a), 29–30 Nov): one mark, «presa a dosi», stored as `intake`
 * when he sets it; else proposed when it carries a compound of FD-65 (caffeine,
 * creatine, taurine). The kcal guess (≤ 4/100) is gone: it named Sale, Gran Brodo and
 * Coca-Cola Zero (proposal §3). Its dose is what one tap logs: his «Di solito» (the
 * stored `dose`, PAT-107), else his usual quantity (MOD-51) — one number, not two. Pure.
 */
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
  const proposed = Object.values(f.compounds ?? {}).some((v) => Number(v) > 0);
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
