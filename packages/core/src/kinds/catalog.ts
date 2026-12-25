/**
 * core/kinds/catalog.ts — the catalog types of the registry (MOD-01, MOD-02; model.md §3) as
 * `CatalogType`s: a view of its object types (`object-types.ts`), so pages, forms, lists and the
 * verbs of `core/verbs` (PAT-24) read it instead of comparing type keys; kept for their callers
 * until they read `Type` (the path's step 3).
 */
import * as z from "zod";
import { isMapsUrl } from "../movement/maps";
import { catalogTypeSchema, type CatalogType } from "./catalog-type";
import { parseRecurrence } from "./recurrence";
import { TYPES } from "./types";

export * from "./catalog-type";
export { BLOCK_WHEN, LABEL_FIELDS, ROUTE_MODES } from "./object-types";

/** The catalog types, checked when the module loads (`types.ts`): a broken one fails every test. */
export const CATALOG_TYPES: readonly CatalogType[] = TYPES.flatMap((t) =>
  t.form === "object" ? [catalogTypeSchema.parse(t)] : [],
);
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

/** A type's editable values as one zod object (PAT-24: every verb validates its payload). */
export function valuesSchema(t: CatalogType) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of t.fields) {
    let s: z.ZodType;
    if (
      f.type === "number" ||
      f.type === "integer" ||
      f.type === "duration" ||
      f.type === "scale"
    ) {
      let n = f.type === "number" ? z.number() : z.number().int();
      if (f.min !== undefined) n = n.min(f.min);
      if (f.max !== undefined) n = n.max(f.max);
      if (f.scale !== undefined) n = n.min(1).max(f.scale);
      s = n;
    } else if (f.type === "boolean") s = z.boolean();
    else if (f.type === "choice") s = z.enum(f.choices as [string, ...string[]]);
    else if (f.type === "date") s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
    else if (f.type === "recurrence")
      s = z.string().refine((v) => parseRecurrence(v) !== null, "recurrence");
    else if (f.link === "maps") s = z.string().max(2000).refine(isMapsUrl, "link");
    else s = z.string().max(2000);
    shape[f.key] = s.nullable().optional();
  }
  return z.object(shape).strict();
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
