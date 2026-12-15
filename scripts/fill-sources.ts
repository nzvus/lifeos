/**
 * A fill's food values each name the row they come from (W-205, Q-545 (a); PRD-22: never invent
 * data). Claude writes his values only through `fill-foods.ts`; on 14 Dec he found 1.625 values on
 * 107 foods whose source was «valori tipici … stima dell'agente», a guess any free text let pass.
 * So the script refuses, before its dry run, a value whose source names no row:
 * - a database row with its id: `USDA SR Legacy 173110`, `USDA FDC 170393`, `USDA R6 0155`,
 *   `CREA 000070`, `CIQUAL 20047`;
 * - a product barcode (a valid GTIN, e.g. «Open Food Facts 4335619031630»);
 * - a label read on a photo or screenshot («label … photo 29 Nov»);
 * - his own word («his word …»).
 * A value taken out (`correct` with `num` null) needs none. Prices and groups are out:
 * shortcut: a price's source is a receipt, a shop page or his word, never a guessed number; a
 * group is a name, not a value — add them here if a guessed price is ever found.
 */
import { isValidGtin } from "../packages/core/src/food/barcode";

const DB_ROW =
  /\b(USDA\b(?:\s+R6\b)?[^«\d]{0,30}\d{3,}|CREA\b[^«\d]{0,20}\d{3,}|CIQUAL\b\s*\d{3,})/i;
const LABEL = /\b(label|etichetta)\b.*\b(photo|foto|screenshot)\b/i;
const HIS_WORD = /\bhis word\b/i;

/** True when `source` names the row a value comes from. */
export function namesARow(source: string): boolean {
  if (DB_ROW.test(source) || LABEL.test(source) || HIS_WORD.test(source)) return true;
  return (source.match(/\b\d{8,14}\b/g) ?? []).some(isValidGtin);
}

type Sourced = { source?: string };
type FillData = {
  fill?: ({ cibo: string; field: string } & Sourced)[];
  correct?: ({ cibo: string; field: string; num: string | null } & Sourced)[];
  label?: ({ cibo: string } & Sourced)[];
  foods?: ({ name: string } & Sourced)[];
  brands?: { cibo: string; name: string; estimates?: Record<string, Sourced> }[];
};

/** Each value of the fill whose source names no row, as «where: source». */
export function unsourced(data: FillData): string[] {
  const bad: string[] = [];
  const check = (where: string, source: string | undefined) => {
    if (!namesARow(source ?? "")) bad.push(`${where}: ${source ?? "(no source)"}`);
  };
  for (const f of data.fill ?? []) check(`fill ${f.cibo} · ${f.field}`, f.source);
  for (const c of data.correct ?? [])
    if (c.num !== null) check(`correct ${c.cibo} · ${c.field}`, c.source);
  for (const l of data.label ?? []) check(`label ${l.cibo}`, l.source);
  for (const f of data.foods ?? []) check(`food ${f.name}`, f.source);
  for (const b of data.brands ?? [])
    for (const [k, v] of Object.entries(b.estimates ?? {}))
      check(`brand ${b.cibo} › ${b.name} · ${k}`, v.source);
  return bad;
}
