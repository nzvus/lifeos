/**
 * NavBar (ADR-0063, PAT-01) — the five places by action, Oggi in the middle, the
 * current one with the tick: prepare on the left (Elenco, Piano), learn on the
 * right (Andamento, Obiettivi). No ⊕ (PAT-01, Q-58 (a)): everything is added where it
 * will show. Hrefs are the app's, passed in once. The areas (`AREAS`) are no
 * longer places: an area is a filter (PAT-95).
 */
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export type Area = "corpo" | "cibo" | "oggi" | "mente" | "soldi";

/** The bar's order and words (ADR-0059); the drawings are their domains' (decided by the agent, 31 Oct). */
export const AREAS: [Area, string, GlyphOf][] = [
  ["corpo", "Corpo", { fam: "train" }],
  ["cibo", "Cibo", { fam: "food" }],
  ["oggi", "Oggi", { place: "oggi" }],
  ["mente", "Mente", { fam: "mind" }],
  ["soldi", "Soldi", { fam: "money" }],
];

export type Place = "elenco" | "piano" | "oggi" | "andamento" | "obiettivi";

/** The bar's order and words (ADR-0063; «yc», 13 Nov); each drawing is its place's or its type's. */
export const PLACES: [Place, string, GlyphOf][] = [
  ["elenco", "Elenco", { place: "libreria" }],
  ["piano", "Piano", { place: "piano" }],
  ["oggi", "Oggi", { place: "oggi" }],
  ["andamento", "Andamento", { place: "andamento" }],
  ["obiettivi", "Obiettivi", { fam: "goal" }],
];

export function NavBar({
  active,
  hrefs,
}: {
  /** Null on a page of no place (Profilo, the kit): no tick. */
  active: Place | null;
  hrefs: Record<Place, string>;
}) {
  return (
    <>
      <nav className="k-navbar" aria-label="Navigazione principale">
        {PLACES.map(([key, name, of]) => (
          <a
            key={key}
            className="k-place"
            href={hrefs[key]}
            aria-current={key === active ? "page" : undefined}
          >
            <Glyph of={of} size="m" />
            {name}
            <span className="tick" />
          </a>
        ))}
      </nav>
    </>
  );
}

/** «Tutto» is Oggi's key: every area. */
const FILTER: [Area, string][] = [
  ["oggi", "Tutto"],
  ["cibo", "Cibo"],
  ["corpo", "Corpo"],
  ["mente", "Mente"],
  ["soldi", "Soldi"],
];

/**
 * AreaFilter (PAT-95): one row of chips under a place's header; the area is a filter of the
 * place, never a page. Links, not state: each chip is the same place for that area; an area
 * with nothing in the place has no link, so no chip (PAT-03).
 */
export function AreaFilter({
  area,
  hrefs,
}: {
  area: Area;
  /** A chip for each area that has a link: the caller says which areas the place holds. */
  hrefs: Partial<Record<Area, string>>;
}) {
  return (
    <nav className="k-chips k-areafilter" aria-label="Ambito">
      {FILTER.filter(([key]) => hrefs[key] !== undefined).map(([key, name]) => (
        <a
          key={key}
          className={"k-chip" + (key === area ? " on" : "")}
          href={hrefs[key]}
          aria-current={key === area ? "true" : undefined}
        >
          {name}
        </a>
      ))}
    </nav>
  );
}
