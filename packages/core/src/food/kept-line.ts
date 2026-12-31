/**
 * core/food/kept-line.ts — a past line that says itself what is else read from its food on each view
 * (kinds, micros, compounds, water, group; MOD-11, FD-07). Rows of the line's own values, apart from
 * its label's snapshot: `est.<field>` a number, `est.<field>=<text>` a text; per 100 g as weighed, its
 * stati done, a kind still a share or typed as it was. Two ways (W-286, Q-691 (a)):
 * - **alone**, over its food: the food changed (a value, a marca), and the line keeps the values that
 *   would have moved, no other; one its food did not have is still read there, once it is filled in;
 * - **with the mark `est`**, whole: a join gave it another food, which it reads for nothing.
 * Two of the first are what its food is read by, not what is read: `est.edible`, the share eaten of what
 * was weighed (100: none was said), and `est.group`, whose stati factors it had. One row then holds all
 * the values these move, and a value filled in later is read by them too (`asKept`).
 * A macro's kinds are one value (they are its split, ADR-0007): kept or read together. Pure.
 */
import { EDIBLE_FIELD } from "./edible";
import { TYPED_KINDS, typedKindsOf, typedMark } from "./typed-kinds";

type Texts = Readonly<Record<string, string>>;

/** The mark of a line that says all of it: with nothing else beside it, its food said nothing. */
export const KEPT = "est";
const FIELD = KEPT + ".";

/** Whether a line's value is one of these, no number of its label. */
export const isKept = (field: string): boolean =>
  field === KEPT || field.startsWith(FIELD);

/** Whether it is one of these that is no amount: the mark, a text. */
export const isKeptText = (field: string): boolean =>
  field === KEPT || (field.startsWith(FIELD) && field.includes("="));

/** Whether the line says all of it, its food read for nothing. */
export const saysAll = (values: Texts | undefined): boolean =>
  values?.[KEPT] !== undefined;

/** What the line says itself of its food, as `lineEstimates` reads it; undefined: nothing. */
export function keptEstimates(
  values: Texts | undefined,
): Record<string, string> | undefined {
  let out: Record<string, string> | undefined = saysAll(values) ? {} : undefined;
  for (const f in values) {
    if (!f.startsWith(FIELD)) continue;
    const [field, ...text] = f.slice(FIELD.length).split("=");
    out ??= {};
    const said = text.length > 0 ? text.join("=") : values[f]!;
    // the kinds typed by hand, a row for each macro's
    out[field!] = field === TYPED_KINDS && out[field] ? out[field] + "," + said : said;
  }
  return out;
}

/** What a line keeps that its food is read by. */
export const READ_BY = [EDIBLE_FIELD, "group"] as const;

/** Its food as the line reads it: by the share and the group it keeps itself. */
export function asKept(food: Texts | undefined, kept: Texts | undefined) {
  if (!food || !kept) return food;
  const by = READ_BY.filter((f) => kept[f] !== undefined).map((f) => [f, kept[f]!]);
  return by.length > 0 ? { ...food, ...Object.fromEntries(by) } : food;
}

const MACRO = /^(protein|carbs|fat|fibre)(?:_|Types$)/;
/** What is kept or read as one: a macro's kinds, else the field alone. */
const unitOf = (field: string): string => MACRO.exec(field)?.[1] ?? field;

/** What is still read of its food beside what a line keeps itself; no mark of the kinds typed. */
export function besideKept(read: Texts | undefined, kept: Texts): Record<string, string> {
  const own = new Set(Object.keys(kept).map(unitOf));
  return Object.fromEntries(
    Object.entries(read ?? {}).filter(([f]) => f !== TYPED_KINDS && !own.has(unitOf(f))),
  );
}

/** What a line keeps itself over what it reads of its food now. */
export function overRead(read: Texts | undefined, kept: Texts): Record<string, string> {
  const own = new Set(Object.keys(kept).map(unitOf));
  const { [TYPED_KINDS]: _, ...said } = kept;
  const typed = typedKindsOf(read).filter((f) => !own.has(unitOf(f)));
  return {
    ...besideKept(read, kept),
    ...said,
    ...typedMark([...typed, ...typedKindsOf(kept)]),
  };
}

/** The rows that would keep what `est` says, by what is kept as one: `fields` numbers, `texts` texts. */
export function keptRows(
  est: Texts | undefined,
  fields: readonly string[],
  texts: readonly string[],
): Map<string, Record<string, string>> {
  const out = new Map<string, Record<string, string>>();
  const put = (unit: string, row: string, num: string) =>
    out.set(unit, { ...out.get(unit), [row]: num });
  for (const f of fields)
    if (est?.[f]) put(unitOf(f), FIELD + f, String(+Number(est[f]).toFixed(4)));
  for (const f of texts) if (est?.[f]) put(unitOf(f), FIELD + f + "=" + est[f], "1");
  const typed = typedKindsOf(est);
  for (const unit of new Set(typed.map(unitOf)))
    put(
      unit,
      FIELD + TYPED_KINDS + "=" + typed.filter((f) => unitOf(f) === unit).join(),
      "1",
    );
  return out;
}
