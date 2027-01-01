/**
 * core/food/source.ts — where a food's number comes from (MOD-12, VIS-23): the label, a table or an
 * estimate, as the words stored beside it (`catalog_values.source`, `entry_line_values.source`).
 * A table keeps its own name («ciqual», «USDA SR Legacy 173410»), a label read by its barcode the
 * barcode's. A kind typed by hand is grams, whatever it was read from (Q-689 (a)): it keeps
 * `typed` in front («typed:label»), so saying where it comes from never moves it. Pure.
 */

/** What he can say of a number, in the order they are offered. */
export const SOURCES = ["label", "table", "estimate"] as const;
export type SourceKind = (typeof SOURCES)[number];

const TYPED = "typed";
const HAND = TYPED + ":";

/** Typed by hand: its own grams, never a share (Q-689 (a)). */
export const isTyped = (source: string | null | undefined): boolean =>
  source === TYPED || !!source?.startsWith(HAND);

/** The source without the hand that typed it: «typed:label» is «label». */
export const saidSource = (source: string): string =>
  source.startsWith(HAND) ? source.slice(HAND.length) : source;

/** Which of the three a stored source is; null: none of them (typed, a mean of marche, its ricetta's, v1's). */
export function sourceKind(source: string | null | undefined): SourceKind | null {
  if (!source || source === TYPED) return null;
  const s = saidSource(source).toLowerCase();
  // an estimate may name its tables, and is a guess or a nearest match still (Q-54)
  if (s.startsWith("estimate")) return "estimate";
  // `cooked`: worked out from its ricetta (`cooked.ts`)
  if (s.startsWith("brands:") || s === "v1" || s === "cooked") return null;
  if (s === "label" || s === "off" || s.startsWith("open food facts")) return "label";
  if (s === "table" || s === "ciqual" || s === "crea" || s.includes("usda"))
    return "table";
  return "estimate";
}

const KIND = /^(protein|carbs|fat|fibre)_/;

/**
 * What is stored when he says `to` of a number stored with `was`; null: it says so already, and a
 * table's name is not lost for the word «table».
 */
export function saidAs(field: string, was: string | null, to: SourceKind): string | null {
  if (sourceKind(was) === to) return null;
  return KIND.test(field) && (was === null || isTyped(was)) ? HAND + to : to;
}

/** Pure: the rows that say a source, by field; undefined when none does. */
export function sourcesOf(
  rows: readonly { field: string; source: string | null }[],
): Record<string, string> | undefined {
  const said = rows.flatMap((r) => (r.source === null ? [] : [[r.field, r.source]]));
  return said.length ? Object.fromEntries(said) : undefined;
}
