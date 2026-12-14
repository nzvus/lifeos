/**
 * The area chips of a place (PAT-95), read from the registry (MOD-02): an area has a chip only
 * where it has a type to show (PAT-03) that is not put away (Q-85 (a)) — so Money has none, and
 * in the Library, which holds things, Mind has none either. The Library has no «Tutto» (W-07, his
 * 29 Nov: «la pagina "Tutto" è deprecata e va rimossa»). Kept out of `places.ts`: the bar reads
 * that one in the browser, and the registry has no business there.
 */
import type { Area } from "@lifeos/kit";
import { CATALOG_TYPES, kindRegistry } from "@lifeos/core/kinds";
import { AREA_HREF, areaOf, type FilteredPlace } from "./places";

const ORDER: readonly Area[] = ["oggi", "cibo", "corpo", "mente", "soldi"];
/** The areas with an entry type he is offered. */
const OF_ENTRIES = new Set<string | null>(
  kindRegistry()
    .all.filter((k) => !k.away && !k.child)
    .map((k) => areaOf(k.domain)),
);
/** The areas with a thing of the catalog he is offered. */
const OF_THINGS = new Set<string>(
  CATALOG_TYPES.filter((t) => !t.away).map((t) => t.area.toLowerCase()),
);

/** Which areas a place shows as chips, in the bar's order; «Tutto» is Today's key. */
export const areasIn = (place: FilteredPlace | ""): Area[] =>
  ORDER.filter((a) =>
    place === "elenco"
      ? a !== "oggi" && OF_THINGS.has(a)
      : a === "oggi" || OF_ENTRIES.has(a),
  );

/** The chips' links: the same place for each area; `rest` keeps a day (`/2026-11-05`). */
export const areaHrefs = (
  place: FilteredPlace | "",
  rest = "",
): Partial<Record<Area, string>> =>
  Object.fromEntries(
    areasIn(place).map((a) => [a, AREA_HREF[a] + (place ? "/" + place : "") + rest]),
  );
