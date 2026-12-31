/**
 * A fill's food values each name the row they come from (W-205, Q-545 (a); PRD-22: never invent
 * data). Claude writes his values only through `fill-foods.ts`; on 14 Dec he found 1.625 values on
 * 107 foods whose source was «valori tipici … stima dell'agente», a guess any free text let pass.
 * So the script refuses, before its dry run, a value whose source names no row:
 * - a database row with its id: `USDA SR Legacy 173110`, `USDA FDC 170393`, `USDA R6 0155`,
 *   `USDA SR28 NDB 09433` (its refuse: the share not eaten), `CREA 000070`, `CIQUAL 20047`;
 * - a product barcode (a valid GTIN, e.g. «Open Food Facts 4335619031630»);
 * - a label read on a photo or screenshot («label … photo 29 Nov»);
 * - his own word («his word …»);
 * - a value derived from the food's own row by a named rule with its reference and year
 *   («derived from its own sugars + rule WHO free sugars (WHO 2015)»; Q-549 (a)): a class of his
 *   own macro (a kind) that no table holds.
 * - a NOVA class by its published definition and the food's own ingredients (`novaByRule`).
 * This reads the source's shape alone; `lookUp` (`food-values.ts`) then reads the row itself, and
 * asks a source no table here holds for its exact form with a day (`noTable`, W-282 (4)).
 * A value taken out (`correct` with `num` null) needs none. Prices and groups are out:
 * shortcut: a price's source is a receipt, a shop page or his word, never a guessed number; a
 * group is a name, not a value — add them here if a guessed price is ever found.
 */
import { isValidGtin } from "../packages/core/src/food/barcode";

const DB_ROW =
  /\b(USDA\b(?:\s+R6\b|\s+SR28 NDB\b)?[^«\d]{0,30}\d{3,}|CREA\b[^«\d]{0,20}\d{3,}|CIQUAL\b\s*\d{3,})/i;
const LABEL = /\b(label|etichetta)\b.*\b(photo|foto|screenshot)\b/i;
const HIS_WORD = /\bhis word\b/i;
const ROW_AND_RULE =
  /\bderived from its own (?:protein|sugars|carbs)\b.*\brule\b.*\b(?:19|20)\d{2}\b/i;

/**
 * A NOVA class no table holds (W-201): the group its own ingredients give by the published
 * definition (Monteiro et al. 2019, FAO, ISBN 978-92-5-131701-3, Table 1): 1 «methods that do not
 * add salt, sugar, oils or fats or other food substances to the original food»; 2 «substances
 * obtained directly from group 1 foods or from nature» (oils, sugar, honey, starches, salt);
 * 3 «made by adding salt, oil, sugar or other group 2 ingredients to group 1 foods»; 4 holds
 * «additives whose function is to make the final product palatable or more appealing such as
 * flavours, […] emulsifiers, and sweeteners, thickeners, […] gelling […] agents».
 */
const NOVA_RULE =
  /^derived from its own ingredients «[^»]+» \+ rule NOVA group ([1-4]) \(Monteiro et al\. 2019\)$/;
/** The group such a source gives; null for any other source. */
export const novaByRule = (source: string): number | null => {
  const m = NOVA_RULE.exec(source);
  return m && Number(m[1]);
};

/** True when `source` names the row a value comes from. */
export function namesARow(source: string): boolean {
  if (
    DB_ROW.test(source) ||
    LABEL.test(source) ||
    HIS_WORD.test(source) ||
    ROW_AND_RULE.test(source) ||
    NOVA_RULE.test(source)
  )
    return true;
  return (source.match(/\b\d{8,14}\b/g) ?? []).some(isValidGtin);
}

const DAY = String.raw`\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b`;
/** The sources no table here can check, each in its one form with its day or its rule's year. */
const NO_TABLE: readonly (readonly [string, RegExp])[] = [
  [
    "label photo",
    new RegExp(`^(?:label|etichetta)\\b.*\\b(?:photo|foto|screenshot) ${DAY}`, "i"),
  ],
  ["barcode", new RegExp(`^Open Food Facts \\d{8,14}\\b[^«]*\\bread ${DAY}`)],
  ["the user's word", new RegExp(`^his word ${DAY}`)],
  [
    "own value + rule",
    /^derived from its own (?:protein|sugars|carbs)\b.*\brule\b.*\b(?:19|20)\d{2}\b/,
  ],
];
/** Which of them a source is (W-282 (4)); null when it is none, or lacks its day. */
export const noTable = (source: string): string | null =>
  (namesARow(source) && NO_TABLE.find(([, form]) => form.test(source))?.[0]) || null;

type Entry = Record<string, unknown> & { source?: string; num?: unknown; field?: string };

/** An entry's name: its first text (the food's, as the file writes it), then its field. */
const nameOf = (e: Entry) =>
  [Object.values(e).find((v) => typeof v === "string"), e.field]
    .filter(Boolean)
    .join(" · ");

/** Each value of the fill whose source names no row, as «where: source». */
export function unsourced(data: Record<string, unknown>): string[] {
  const bad: string[] = [];
  const check = (where: string, source: string | undefined) => {
    if (!namesARow(source ?? "")) bad.push(`${where}: ${source ?? "(no source)"}`);
  };
  const list = (k: string) => (Array.isArray(data[k]) ? (data[k] as Entry[]) : []);
  for (const k of ["fill", "correct", "label", "foods"])
    for (const e of list(k))
      if (!(k === "correct" && e.num === null)) check(`${k} ${nameOf(e)}`, e.source);
  for (const b of list("brands")) {
    // its own label, copied onto the new brand (W-201)
    if (b.label) check(`brand ${nameOf(b)} › label`, b.labelSource as string | undefined);
    for (const [k, v] of Object.entries((b.estimates ?? {}) as Record<string, Entry>))
      check(`brand ${nameOf(b)} › ${k}`, v.source);
  }
  return bad;
}
