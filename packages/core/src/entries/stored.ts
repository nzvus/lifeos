/**
 * core/entries/stored.ts — an entry's stored values read back, written once (PRD-53): a value is
 * text, a flag or nothing, whatever its field. Pure.
 */

/** A stored value as a number; null when there is none, or it is no number (PRD-22). */
export const numOf = (v: unknown): number | null =>
  (typeof v === "number" || (typeof v === "string" && v !== "")) &&
  Number.isFinite(Number(v))
    ? Number(v)
    : null;

/** The servings an entry's lines are multiplied by, as stored; null when it says none (one). */
export const storedServings = (i: { values: Record<string, unknown> }): string | null => {
  const v = i.values["servings"];
  return typeof v === "string" ? v : null;
};
