/**
 * core/kinds/catalog.ts — the catalog types of the registry (MOD-01, MOD-02; model.md §3) as
 * `CatalogType`s: a view of its object types (`object-types.ts`), so pages, forms, lists and the
 * verbs of `core/verbs` (PAT-24) read it instead of comparing type keys; kept for their callers
 * until they read `Type` (the path's step 3).
 */
import type { CatalogType } from "./catalog-type";
import { TYPES } from "./types";

export * from "./catalog-type";
export { BLOCK_WHEN, LABEL_FIELDS, ROUTE_MODES } from "./object-types";
export { valuesSchema } from "./values-schema";

/** The catalog types, checked by `types.test.ts`: a broken one fails there. */
export const CATALOG_TYPES: readonly CatalogType[] = TYPES.flatMap((t) => {
  if (t.form !== "object") return [];
  const { form: _, ...type } = t;
  return [type];
});
const BY_KEY = new Map(CATALOG_TYPES.map((t) => [t.key, t]));

/** The address segment of a type (PAT-04): its word, lower case, spaces as dashes. */
export const typeSlug = (t: CatalogType) => t.name.toLowerCase().replace(/\s+/g, "-");

/** The address segment of its area (`/cibo`, `/corpo`…). */
export const areaSlug = (t: CatalogType) => t.area.toLowerCase();

/**
 * A food or a meal open in its Library (PAT-105 «everything is in the box»; his §369, Q-76 (a)):
 * the address of a members table's link tile. By id, never by name — a line keeps the name it
 * was logged with (on his 27 Nov export 325 of 2.090 food lines differ from their food's).
 */
export const inLibrary = (shelf: "cibi" | "pasti", id: string) =>
  "/cibo/elenco?vista=" + shelf + "&apri=" + id;

/** The catalog type at `/{area}/{type}/…` (PAT-04), or null. */
export function typeAtSlug(slug: string): CatalogType | null {
  return CATALOG_TYPES.find((t) => typeSlug(t) === slug) ?? null;
}

export function catalogType(key: string): CatalogType | undefined {
  return BY_KEY.get(key);
}

/** The catalog type of a stored item: its `catalog`, and the flag a specialised type adds. */
export function typeOfItem(
  catalog: string,
  flags: ReadonlySet<string> = new Set(),
): CatalogType | undefined {
  const own = CATALOG_TYPES.filter(
    (t) => t.storage.table === "catalog_items" && t.storage.catalog === catalog,
  );
  return (
    own.find(
      (t) =>
        t.storage.table === "catalog_items" &&
        t.storage.flag &&
        flags.has(t.storage.flag),
    ) ?? own.find((t) => t.storage.table === "catalog_items" && !t.storage.flag)
  );
}

/**
 * The entry a stored thing is logged as, and how its parts are read (MOD-14 `savedFrom`): its own
 * type's, else the one of the level over it — a ricetta is logged as its dish is (MOD-21).
 */
export function loggedAs(catalog: string): CatalogType["savedFrom"] {
  let t = typeOfItem(catalog);
  while (t && !t.savedFrom && t.family.rule === "levels") {
    const { parent } = t.family;
    if (parent === null || parent === t.key) break;
    t = catalogType(parent);
  }
  return t?.savedFrom;
}
