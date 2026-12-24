/**
 * core/kinds/catalog-type.ts — the shape of a catalog type (MOD-01): a thing he reuses, its area,
 * storage, family rule, verbs and list. The entries are declared in `object-types.ts` as the
 * registry's `Type` (form «object»); `catalog.ts` reads them back in this shape.
 */
import * as z from "zod";
import { FAMILIES, fieldSchema } from "./kind";

export const AREAS = ["Corpo", "Cibo", "Oggi", "Mente", "Soldi"] as const;
export type Area = (typeof AREAS)[number];

/** The verbs of patterns.md §2 as `core/verbs` names them. */
export const VERBS = [
  "create",
  "startFrom",
  "edit",
  "merge",
  "archive",
  "restore",
  "trash",
  "delete",
  "saveAs",
  "undo",
] as const;
export type Verb = (typeof VERBS)[number];

const key = z.string().regex(/^[a-z][a-z0-9_]*$/, "lower_snake_case");

/**
 * What a list of the Library can be sorted by (PAT-42). Every listed type has `use`, and `score`
 * when it is judged (his W-08, 27 Nov: «l'ordinamento per uso e voto dovrebbero sempre esserci»).
 */
export const SORT_KEYS = [
  "use",
  "score",
  "name",
  "kcal",
  "protein",
  "proteinPerKcal",
  "fibre",
] as const;

/** A catalog type's own keys, before its checks: `type.ts` builds the registry's `Type` from it. */
export const catalogObject = z.object({
  key,
  /** His word (product.md §3). */
  name: z.string().min(1),
  area: z.enum(AREAS),
  /** Hue, drawing and silhouette of the kit (visual.md). */
  hue: z.enum(FAMILIES),
  /** Where its rows live: `catalog_items` with this `catalog` (and a true flag field), or `kinds`. */
  storage: z.union([
    z.object({
      table: z.literal("catalog_items"),
      catalog: key,
      flag: z.string().optional(),
    }),
    z.object({ table: z.literal("kinds") }),
  ]),
  /** MOD-21: what `parentId` means for it, declared, never inferred. */
  family: z.discriminatedUnion("rule", [
    z.object({ rule: z.literal("levels"), parent: key.nullable() }),
    z.object({ rule: z.literal("none") }),
  ]),
  fields: z.array(fieldSchema).default([]),
  /**
   * A slot, declared only (the path's step 3, task 4; W-159, Q-383 parked): its things may have
   * variants, and a variant may override these values (field or value keys). No type declares it
   * yet; the variants' model is a study before step 8.
   */
  variants: z.object({ overrides: z.array(z.string()).min(1) }).optional(),
  /** What a new name of its things must be, when not free words (FD-03, W-201: a pack's weight). */
  named: z.literal("weight").optional(),
  /** Its parts: another catalog type with a quantity (a meal's foods, a routine's exercises). */
  lines: z.object({ type: key }).optional(),
  capture: z.enum(["quick", "form", "composer", "timer"]),
  verbs: z.array(z.enum(VERBS)).min(1),
  list: z.object({
    /** Its sort keys in the Library, the first the one it opens on (PAT-42); each goes both ways. */
    sort: z.array(z.enum(SORT_KEYS)).min(1),
    search: z.array(z.string()).min(1),
  }),
  /** MOD-14: the entry kind whose «Salva come …» makes one of these, and how its parts are read. */
  savedFrom: z.object({ kind: key, parts: z.enum(["lines", "children"]) }).optional(),
  /** The folder that owns its specialised values (model.md §8). */
  specialisation: z.string().optional(),
  /** Put away, as a kind's (MOD-02, Q-85 (a)): no place offers it; its rows and code stay. */
  away: z.boolean().optional(),
});

export const catalogTypeSchema = catalogObject.refine(
  (t) => !t.savedFrom || t.lines !== undefined,
  "«Salva come» needs lines",
);

export type SortKey = (typeof SORT_KEYS)[number];
export type CatalogTypeInput = z.input<typeof catalogTypeSchema>;
export type CatalogType = z.output<typeof catalogTypeSchema>;
