/**
 * core/kinds/object-types.ts — the catalog types (MOD-01, form «object»: a thing he reuses — food,
 * meal, exercise…), declared once as the registry's `Type` (`type.ts`); `catalog.ts` reads them
 * back as `CatalogType`s. `fields` lists only the generic values `core/verbs` may edit; the values a
 * specialisation owns (a food's ~40 nutrients, an exercise's sets) stay in its folder (model.md
 * §8), named in `specialisation`.
 */
import { EQUIPMENT, GUIDES, SIDES } from "../engines/training";
import { AREAS } from "./areas";
import type { Verb } from "./catalog-type";
import type { ObjectTypeInput } from "./type";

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
} satisfies ObjectTypeInput["list"];
/** What is eaten: use, score, name, then its numbers (W-08, W-21: the meals as the ingredients). */
const EATEN = {
  sort: ["use", "score", "name", "kcal", "protein", "proteinPerKcal", "fibre"],
  search: ["name", "aliases"],
} satisfies ObjectTypeInput["list"];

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
] as const satisfies ObjectTypeInput["fields"];

/** Its own price, in cents per 100 g or ml, typed in place (his §221: no purchase history). */
/** His own quantity of a food (g or ml, its unit): the «dose» an intake already stores. */
const DOSE = { key: "dose", type: "number", min: 0, max: 5000 } as const;
/** What one dose is called («capsula»; FOOD-44), typed on its tile. */
const DOSE_NAME = { key: "doseName", type: "text", internal: true } as const;
/** Its food group («veg», «nuts»; the icons' list), held to change in its tile (Q-51 (a)). */
const GROUP = { key: "group", type: "text", internal: true } as const;
/** Where the food comes from (FD-94), picked in its tile; nothing else reads it. */
const ORIGIN = {
  key: "origin",
  type: "choice" as const,
  choices: ["plant", "animal", "mixed"],
  internal: true,
};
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

/** A dish's own value naming its first way (its row's own lines, OBJ-88). */
export const WAY_FIELD = "way";

const PRICE = {
  key: "cents",
  type: "number",
  unit: "cent",
  min: 0,
  max: 100000,
} as const;

/** Every object type, in the order the old `CATALOG_TYPES` had. */
export const OBJECT_TYPES: ObjectTypeInput[] = [
  {
    key: "food",
    form: "object",
    name: "cibo",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "food" },
    family: { rule: "levels", parent: null },
    // DOSE: his own quantity, over the learnt one in every meal (MOD-51, Q-50 (a), PAT-107)
    fields: [...LABEL_FIELDS, PRICE, EDIBLE, DOSE, DOSE_NAME, GROUP, ORIGIN, START],
    capture: "form",
    // «Parti da» is absorbed by «+» on its brands (his §217): a new brand from the most used
    verbs: ALL.filter((v) => v !== "startFrom"),
    list: EATEN,
    specialisation: "core/food",
  },
  {
    key: "product",
    form: "object",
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
    form: "object",
    name: "formato",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "format" },
    family: { rule: "levels", parent: "product" },
    named: "weight",
    // its own label, only where it differs from its brand's (Q-153 (a), Q-194 (a))
    fields: [...LABEL_FIELDS],
    capture: "form",
    verbs: ["create", "edit", "archive", "restore", "delete", "undo"],
    list: { sort: ["name"], search: ["name", "barcode"] },
    specialisation: "core/food",
  },
  {
    key: "recipe",
    form: "object",
    name: "pasto",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "recipe" },
    // the top of two levels, the dish and its ricette (MOD-21, Q-565 (b)); a meal inside a meal is
    // a line (MOD-23), never a level
    family: { rule: "levels", parent: null },
    // the name of its first way, its own lines (OBJ-88); unset, the dish's own name
    fields: [{ key: WAY_FIELD, type: "text", internal: true }],
    lines: { type: "food" },
    capture: "composer",
    verbs: [...ALL, "saveAs"],
    list: EATEN,
    savedFrom: { kind: "meal", parts: "lines" },
    specialisation: "core/food",
  },
  {
    // one way of making a dish (OBJ-88, Q-565 (b), Q-566 (a)): its own name and whole lines. Its
    // own catalog key: the export's loader turns a meal under a meal into a held one (R-333)
    key: "recipe_way",
    form: "object",
    name: "ricetta",
    area: "Cibo",
    hue: "food",
    storage: { table: "catalog_items", catalog: "recipe_way" },
    family: { rule: "levels", parent: "recipe" },
    lines: { type: "food" },
    capture: "composer",
    verbs: ["create", "startFrom", "edit", "archive", "restore", "delete", "undo"],
    list: { sort: ["use", "name"], search: ["name"] },
    specialisation: "core/food",
  },
  {
    key: "intake_item",
    form: "object",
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
    form: "object",
    name: "esercizio",
    area: "Corpo",
    hue: "train",
    storage: { table: "catalog_items", catalog: "exercise" },
    family: { rule: "none" }, // no «Variante» (his §333, R-333); none of his exercises had one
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
    form: "object",
    name: "scheda",
    area: "Corpo",
    hue: "train",
    storage: { table: "catalog_items", catalog: "routine" },
    family: { rule: "none" }, // no «Variante» (his §333, R-333); none of his routines had one
    lines: { type: "exercise" },
    capture: "composer",
    verbs: [...ALL, "saveAs"],
    list: { sort: ["use", "name"], search: ["name"] },
    savedFrom: { kind: "session", parts: "children" },
    specialisation: "core/training",
  },
  {
    key: "route",
    form: "object",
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
      { key: "mapsUrl", type: "text", link: "maps" },
    ],
    capture: "form",
    verbs: ALL,
    list: { sort: ["use", "name"], search: ["name"] },
  },
  {
    key: "tracker",
    form: "object",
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
    form: "object",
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
} as const satisfies Partial<ObjectTypeInput>;

OBJECT_TYPES.push(
  {
    key: "block",
    form: "object",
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
    form: "object",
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
