/**
 * terms — a text with the app's words drawn in their kit look (Q-473 (C), W-131): each word of
 * `terms` found whole (not inside a longer word), any case, the longest first, becomes a
 * `k-term` span; the rest stays text. Read by InfoTile `explain` (every «cos'è» tile).
 */
import { Glyph } from "./Glyph";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

/**
 * A word of the app inside an explained tile's text, drawn with its kit look (Q-473, his
 * W-131 «usa i loro kit, quindi colori e stili del carattere»): `tone`, its colour (a nutrient's,
 * as on its bar), bold, and `glyph` its kit icon in front (Q-473 (C), his «with icons too»), the
 * two kept on one line; `crit`, a criterion's name in the criteria's type. Given once to the page
 * with the words (`AboutWords`' `terms`).
 */
export type Term = { tone: string; glyph?: string } | { crit: true };
export const Terms = createContext<Readonly<Record<string, Term>>>({});
export const useTerms = (): Readonly<Record<string, Term>> => useContext(Terms);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function marked(text: string, terms: Readonly<Record<string, Term>>): ReactNode {
  const keys = Object.keys(terms).sort((a, b) => b.length - a.length);
  if (!keys.length || !text) return text;
  const lower = new Map(keys.map((k) => [k.toLowerCase(), terms[k]!]));
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}])(${keys.map(esc).join("|")})(?![\\p{L}\\p{N}])`,
    "giu",
  );
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    const t = lower.get(m[0].toLowerCase());
    if (!t) continue;
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(
      <span
        key={m.index}
        className={"k-term" + ("crit" in t ? " crit" : "")}
        style={"tone" in t ? ({ "--term": t.tone } as CSSProperties) : undefined}
      >
        {"tone" in t && t.glyph && <Glyph of={{ nutrient: t.glyph }} size="xs" />}
        {m[0]}
      </span>,
    );
    at = m.index + m[0].length;
  }
  if (!out.length) return text;
  if (at < text.length) out.push(text.slice(at));
  return out;
}
