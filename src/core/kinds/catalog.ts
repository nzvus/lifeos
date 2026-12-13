/**
 * core/kinds/catalog.ts — the catalog types of the registry (MOD-01, MOD-02; model.md §3).
 * A catalog type is a thing he reuses (food, meal, exercise…), declared once with the shape of
 * MOD-01 so pages, forms, lists and the verbs of `core/verbs` (PAT-24) read it instead of
 * comparing type keys. Declaration only in phase 3: screens move onto it type by type in phase 4.
 *
 * `fields` lists only the generic values `core/verbs` may edit; the values a specialisation
 * owns (a food's ~40 nutrients, an exercise's sets) stay in its folder (model.md §8), named in
 * `specialisation`.
 */
import { z } from "zod";
import { FAMILIES, fieldSchema } from "./kind";
import { EQUIPMENT, GUIDES, SIDES } from "../engines/training";
import { parseRecurrence } from "./recurrence";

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

export const catalogTypeSchema = z
  .object({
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
  })
  .refine((t) => !t.savedFrom || t.lines !== undefined, "«Salva come» needs lines");

export type SortKey = (typeof SORT_KEYS)[number];
export type CatalogTypeInput = z.input<typeof catalogTypeSchema>;
export type CatalogType = z.output<typeof catalogTypeSchema>;

/** core/movement/routes.ts MODES (that module reads the database; catalog.test.ts keeps both equal). */
export const ROUTE_MODES = [
  "walk",
  "run",
  "bike",
  "bus",
  "train",
  "car",
  "mixed",
] as const;

/** Every object verb (PAT-16…22); a type leaves out what makes no sense for it. */
const ALL: Verb[] = [
  "create",
  "startFrom",
  "edit",
  "merge",
  "archive",
  "restore",
  "delete",
  "undo",
];
const NAME = {
  sort: ["use", "name"],
  search: ["name", "aliases"],
} satisfies CatalogTypeInput["list"];
/** What is eaten: use, score, name, then its numbers (W-08, W-21: the meals as the ingredients). */
const EATEN = {
  sort: ["use", "score", "name", "kcal", "protein", "proteinPerKcal", "fibre"],
  search: ["name", "aliases"],
} satisfies CatalogTypeInput["list"];

/**
 * A food's or product's label values per 100 g or ml (FD-04, FD-91) with the limits its editor
 * checks (`core/food/edit.ts` reads them): editable in place on its page (PAT-13). The other
 * nutrients stay with their source in `core/food` (model.md §8).
 */
export const LABEL_FIELDS = [
  { key: "kcal", type: "number", unit: "kcal", min: 0, max: 900 },
  { key: "protein", type: "number", unit: "g", min: 0, max: 100 },
  { key: "carbs", type: "number", unit: "g", min: 0, max: 100 },
  { key: "sugars", type: "number", unit: "g", min: 0, max: 100 },
  { key: "fat", type: "number", unit: "g", min: 0, max: 100 },
  { key: "saturatedFat", type: "number", unit: "g", min: 0, max: 100 },
  { key: "fibre", type: "number", unit: "g", min: 0, max: 100 },
  { key: "salt", type: "number", unit: "g", min: 0, max: 100 },
  { key: "nova", type: "integer", min: 1, max: 4, question: "name" },
] as const satisfies CatalogTypeInput["fields"];

/** Its own price, in cents per 100 g or ml, typed in place (his §221: no purchase history). */
/** His own quantity of a food (g or ml, its unit): the «dose» an intake already stores. */
const DOSE = { key: "dose", type: "number", min: 0, max: 5000 } as const;
/** Its food group («veg», «nuts»; the icons' list), held to change in its tile (Q-51 (a)). */
const GROUP = { key: "group", type: "text", internal: true } as const;
/** How it is bought (raw · dry · frozen · giàCotto), his own over its name's (W-141 M2). */
const START = { key: "start", type: "text", internal: true } as const;

/**
 * Its «parte edibile»: the share eaten of what he weighs, in % (FD-09; USDA's refuse); absent =
 * all of it. Its values stay per 100 g eaten; a line's are × this share (`core/food/edible`).
 */
const EDIBLE = {
  key: "edible",
  type: "number",
  unit: "%",
  min: 1,
  max: 100,
  question: "name",
} as const;

const PRICE = {
  key: "cents",
  type: "number",
  unit: "cent",
  min: 0,
  max: 100000,
} as const;

const DECLARED: CatalogTypeInput[] = [
  {
    key: "food",
    name: "cibo",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "food" },
    family: { rule: "levels", parent: null },
    // DOSE: his own quantity, over the learnt one in every meal (MOD-51, Q-50 (a), PAT-107)
    fields: [...LABEL_FIELDS, PRICE, EDIBLE, DOSE, GROUP, START],
    capture: "form",
    // «Parti da» is absorbed by «+» on its brands (his §217): a new brand from the most used
    verbs: ALL.filter((v) => v !== "startFrom"),
    list: EATEN,
    specialisation: "core/food",
  },
  {
    key: "product",
    name: "prodotto",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "product" },
    family: { rule: "levels", parent: "food" },
    fields: [...LABEL_FIELDS, PRICE, EDIBLE],
    capture: "form",
    verbs: ALL,
    list: { sort: ["use", "name"], search: ["name", "brand", "barcode"] },
    specialisation: "core/food",
  },
  {
    key: "format",
    name: "formato",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "format" },
    family: { rule: "levels", parent: "product" },
    // its own label, only where it differs from its brand's (Q-153 (a), Q-194 (a))
    fields: [...LABEL_FIELDS],
    capture: "form",
    verbs: ["create", "edit", "archive", "restore", "delete", "undo"],
    list: { sort: ["name"], search: ["name", "barcode"] },
    specialisation: "core/food",
  },
  {
    key: "recipe",
    name: "pasto",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "recipe" },
    // no variants: parents e children, a parent is a line (his §333, R-333; MOD-23)
    family: { rule: "none" },
    lines: { type: "food" },
    capture: "composer",
    verbs: [...ALL, "saveAs"],
    list: EATEN,
    savedFrom: { kind: "meal", parts: "lines" },
    specialisation: "core/food",
  },
  {
    key: "intake_item",
    name: "assunzione",
    area: "Cibo",
    hue: "drink",
    storage: { table: "catalog_items", catalog: "food", flag: "intake" },
    family: { rule: "none" },
    capture: "quick",
    verbs: ALL,
    list: NAME,
    specialisation: "core/food",
  },
  {
    key: "exercise",
    name: "esercizio",
    area: "Corpo",
    hue: "train",
    storage: { table: "catalog_items", catalog: "exercise" },
    family: { rule: "none" }, // no «Variante»: parents e children (his §333, R-333); none of his exercises had one
    // What gym mode reads of it (target.md §7.4, his «ap yc» of 17 Nov): declared here so its
    // page shows and edits them (MOD-01); empty = learnt or from the equipment (TR-02, TR-10).
    fields: [
      { key: "pattern", type: "choice", choices: [...Object.keys(GUIDES), "other"] },
      { key: "equipment", type: "choice", choices: [...EQUIPMENT] },
      { key: "sides", type: "choice", choices: [...SIDES] },
      { key: "muscleGroups", type: "text" },
      { key: "loadStepKg", type: "number", unit: "kg", min: 0.25, max: 20 },
      { key: "restS", type: "integer", unit: "s", min: 0, max: 600 },
      { key: "setupS", type: "integer", unit: "s", min: 0, max: 60 },
      { key: "warmup", type: "boolean" },
      { key: "guide", type: "text" },
    ],
    capture: "form",
    verbs: ALL,
    list: { sort: ["use", "score", "name"], search: ["name", "aliases"] },
    specialisation: "core/training",
  },
  {
    key: "routine",
    name: "scheda",
    area: "Corpo",
    hue: "train",
    storage: { table: "catalog_items", catalog: "routine" },
    family: { rule: "none" }, // no «Variante»: parents e children (his §333, R-333); none of his routines had one
    lines: { type: "exercise" },
    capture: "composer",
    verbs: [...ALL, "saveAs"],
    list: { sort: ["use", "name"], search: ["name"] },
    savedFrom: { kind: "session", parts: "children" },
    specialisation: "core/training",
  },
  {
    key: "route",
    name: "percorso",
    area: "Corpo",
    hue: "train",
    storage: { table: "catalog_items", catalog: "route" },
    family: { rule: "none" },
    fields: [
      { key: "mode", type: "choice", choices: [...ROUTE_MODES], required: true },
      // amounts with no goal of his: a number on its tile (Q-100 (a), ATT-89…91)
      { key: "distanceKm", type: "number", unit: "km", min: 0, question: "name" },
      { key: "durationMin", type: "number", unit: "min", min: 0, question: "name" },
      { key: "walkingM", type: "integer", unit: "m", min: 0, question: "name" },
      { key: "mapsUrl", type: "text" },
    ],
    capture: "form",
    verbs: ALL,
    list: { sort: ["use", "name"], search: ["name"] },
  },
  {
    key: "tracker",
    name: "tracker",
    area: "Oggi",
    hue: "habit",
    storage: { table: "kinds" },
    family: { rule: "none" },
    capture: "form",
    verbs: ["create", "startFrom", "edit", "archive", "restore", "undo"],
    list: { sort: ["use", "name"], search: ["name"] },
    specialisation: "core/kinds/user",
    away: true, // none of his own in two months (Q-85 (a))
  },
  {
    key: "money_category",
    name: "categoria di spesa",
    area: "Soldi",
    hue: "money",
    storage: { table: "catalog_items", catalog: "money_category" },
    family: { rule: "levels", parent: "money_category" },
    capture: "form",
    verbs: ALL,
    list: { sort: ["name"], search: ["name"] },
    specialisation: "core/money",
    away: true, // 2 outgoings in two months (Q-85 (a))
  },
];

/** When a blocco happens (PL-10): a clock time, relative to another blocco, after waking, before bed. */
export const BLOCK_WHEN = ["time", "after", "before", "wake", "bed"] as const;

/** What a blocco and a ciclo share: a form, the common verbs, the Piano's specialisation. */
const PLAN_TYPE = {
  capture: "form",
  verbs: ["create", "startFrom", "edit", "archive", "restore", "delete", "undo"],
  list: { sort: ["use", "name"], search: ["name"] },
  specialisation: "core/plans",
} as const satisfies Partial<CatalogTypeInput>;

DECLARED.push(
  {
    key: "block",
    name: "blocco",
    area: "Oggi",
    hue: "habit",
    storage: { table: "catalog_items", catalog: "block" },
    family: { rule: "none" },
    // MOD-36 (ADR-0062): its object(s) are catalog_parts, or a type with defaults (`kind`).
    fields: [
      { key: "area", type: "choice", choices: [...AREAS], required: true },
      { key: "when", type: "choice", choices: [...BLOCK_WHEN] },
      { key: "at", type: "time" },
      { key: "anchor", type: "ref", catalog: "block" },
      { key: "offsetMin", type: "integer", unit: "min", min: -720, max: 720 },
      { key: "durationMin", type: "duration", unit: "min", min: 0, max: 1440 },
      { key: "recurrence", type: "recurrence", required: true },
      // «Che cosa» when it is a type, not an object (PL-01, PL-03): its Composer sets them.
      { key: "kind", type: "text", internal: true },
      { key: "defaults", type: "text", internal: true },
    ],
    ...PLAN_TYPE,
  },
  {
    key: "cycle",
    name: "ciclo",
    area: "Oggi",
    hue: "habit",
    storage: { table: "catalog_items", catalog: "cycle" },
    family: { rule: "none" },
    // MOD-36: its steps stay in cycle_steps / cycle_step_items (a step's items are blocchi).
    fields: [
      { key: "advance", type: "choice", choices: ["occurrence", "date"], required: true },
      { key: "onSkip", type: "choice", choices: ["shift", "lose"], required: true },
      // The day it starts from (PL-31).
      { key: "start", type: "date" },
    ],
    ...PLAN_TYPE,
  },
);

/** The catalog types, checked when the module loads: a broken one fails every test. */
export const CATALOG_TYPES: readonly CatalogType[] = DECLARED.map((t) =>
  catalogTypeSchema.parse(t),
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
    else s = z.string().max(2000);
    shape[f.key] = s.nullable().optional();
  }
  return z.object(shape).strict();
}
