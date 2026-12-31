/**
 * core/food/kept-line.ts — a past line that says itself what is else read from its food on each view
 * (kinds, micros, compounds, water, group; MOD-11, FD-07): a join would make it read another food, so
 * the join writes on it what it showed (`catalog/keep-past.ts`, W-286). Rows of the line's own values,
 * apart from its label's snapshot: the mark `est`, then `est.<field>` a number, `est.<field>=<text>` a
 * text. Per 100 g as weighed, its stati done, a kind still a share or typed as it was. Pure.
 */
type Texts = Readonly<Record<string, string>>;

/** The mark of such a line: with nothing else beside it, its food said nothing. */
export const KEPT = "est";
const FIELD = KEPT + ".";

/** Whether a line's value is one of these, no number of its label. */
export const isKept = (field: string): boolean =>
  field === KEPT || field.startsWith(FIELD);

/** What the line says of its food, as `lineEstimates` reads it; undefined: it reads its food. */
export function keptEstimates(
  values: Texts | undefined,
): Record<string, string> | undefined {
  if (values?.[KEPT] === undefined) return undefined;
  const out: Record<string, string> = {};
  for (const [f, v] of Object.entries(values)) {
    if (!f.startsWith(FIELD)) continue;
    const [field, ...text] = f.slice(FIELD.length).split("=");
    out[field!] = text.length > 0 ? text.join("=") : v;
  }
  return out;
}

/** The values a line keeps to say `est` itself: `fields` numbers, `texts` texts. */
export function keptValues(
  est: Texts | undefined,
  fields: readonly string[],
  texts: readonly string[],
): Record<string, string> {
  const out: Record<string, string> = { [KEPT]: "1" };
  for (const f of fields)
    if (est?.[f]) out[FIELD + f] = String(+Number(est[f]).toFixed(4));
  for (const f of texts) if (est?.[f]) out[FIELD + f + "=" + est[f]] = "1";
  return out;
}
