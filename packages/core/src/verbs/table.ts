/**
 * core/verbs/table.ts — the verbs' table (the path's step 4, task 7; the backlog through the path,
 * 3): each type of the registry × each action, the door verbs that do it. The places of steps 7–9
 * draw a type's actions from here (`actionsOf`), never from a list of their own (PRD-10, PAT-24);
 * the looks — a tap or a hold, an icon or a word — stay step 12's.
 *
 * Each verb says once what it acts on (`ON`): a trait every type declaring it shares (rule 01:
 * a new type with the same declaration gets the verb with no new line), one type's own key (its
 * specialisation, MOD-02 rule 3), or an ORCA object with no registry key (the settings, a serie).
 * `act` is read from the registry itself: an object type's declared `verbs` (MOD-20, PAT-16…22),
 * an entry's bin and its way back. Pure data: a screen may read it (no verb module imported).
 */
import { CATALOG_TYPES, type Verb as CatalogVerb } from "../kinds/catalog";
import type { EntryType } from "../kinds/type";
import { TYPES } from "../kinds/types";

/**
 * The actions, in ORCA's words (`orca/README.md`, actions.md) where it has one: «plan» is «log» at
 * a later hour (MOD-15: the time decides the state, one verb); «confirm» and «unconfirm» are his
 * two columns (W-121 (2): «conferma e tolta conferma»); «toLibrary» is «Nell'Elenco» (W-56,
 * Q-263 (a)). The reads (filter, drill, compare, why) write nothing and have no verb.
 */
export const ACTIONS = [
  "log",
  "confirm",
  "unconfirm",
  "skip",
  "change",
  "startFrom",
  "saveAs",
  "toLibrary",
  "merge",
  "archive",
  "restore",
  "delete",
] as const;
export type Action = (typeof ACTIONS)[number];

/** What a verb acts on. */
type Target =
  /** Every entry type (form `entry`), or those declaring a trait. */
  | {
      entries:
        "all" | "lines" | "interval" | "number" | "choice" | "servings" | "estimated";
    }
  /** The object types that declare this `act` verb (`verbs`) and live in `catalog_items`. */
  | { declares: CatalogVerb }
  /** One type's own verb: its registry keys (MOD-02 rule 3). */
  | { types: readonly string[] }
  /** A thing with no registry key: its ORCA object (`orca/objects.md`). */
  | { orca: string };

/** A verb of two places names both: a number's source, in the Elenco and on the day. */
type On = {
  on: Target | readonly Target[];
  actions: readonly Action[];
  pending?: string;
};

/**
 * Every door verb (`all.ts`'s `VERBS`) but `act`, by name: what it acts on and which actions it
 * does. `pending`: declared here, built by that task (its name is not a verb yet).
 */
export const ON: Readonly<Record<string, On>> = {
  // the settings (OBJ-65, one row a person)
  addNotTwins: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveDock: { on: { orca: "OBJ-65" }, actions: ["change"] },
  savePlace: { on: { orca: "OBJ-65" }, actions: ["change"] },
  savePref: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveRack: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveSettings: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveTiming: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveUseRule: { on: { orca: "OBJ-65" }, actions: ["change"] },
  saveWeights: { on: { orca: "OBJ-65" }, actions: ["change"] },
  // a day's decisions: the day closed (ACT-44) or said roughly (ACT-50), a ciclo's step that day
  // (PL-32, PL-43), the week's targets (OBJ-59)
  sayDay: { on: { orca: "OBJ-66" }, actions: ["change"] },
  setRough: { on: { orca: "OBJ-66" }, actions: ["change"] },
  setClosure: { on: { orca: "OBJ-66" }, actions: ["change"] },
  setCycleSkip: { on: { orca: "OBJ-66" }, actions: ["skip"] },
  setCycleOverride: { on: { orca: "OBJ-66" }, actions: ["change"] },
  setCycleTime: { on: { orca: "OBJ-66" }, actions: ["change"] },
  ensureWeekTargets: { on: { orca: "OBJ-59" }, actions: ["change"] },
  recomputeWeekTargets: { on: { orca: "OBJ-59" }, actions: ["change"] },
  fillValueRefs: { on: { orca: "OBJ-59" }, actions: ["change"] },
  // a serie (OBJ-07: a part with no key; ACT-13, ACT-16, ACT-17)
  saveSet: { on: { orca: "OBJ-07" }, actions: ["log"] },
  changeSet: { on: { orca: "OBJ-07" }, actions: ["change"] },
  changeSide: { on: { orca: "OBJ-07" }, actions: ["change"] },
  removeSet: { on: { orca: "OBJ-07" }, actions: ["delete"] },
  // any entry: the entries storage
  createEntry: { on: { entries: "all" }, actions: ["log"] },
  updateEntry: { on: { entries: "all" }, actions: ["change"] },
  setEntryStatus: { on: { entries: "all" }, actions: ["confirm", "unconfirm", "skip"] },
  swapPlannedStart: { on: { entries: "all" }, actions: ["change"] },
  setEntryNote: { on: { entries: "all" }, actions: ["change"] },
  moveEntry: { on: { entries: "all" }, actions: ["change"] },
  setEntryTime: { on: { entries: "all" }, actions: ["change"] },
  setEntryEnd: { on: { entries: "interval" }, actions: ["change"] },
  trashEntry: { on: { entries: "all" }, actions: ["delete"] },
  trashPlanned: { on: { entries: "all" }, actions: ["delete"] },
  restoreEntry: { on: { entries: "all" }, actions: ["restore"] },
  addEntryLine: { on: { entries: "lines" }, actions: ["change"] },
  removeEntryLine: { on: { entries: "lines" }, actions: ["change"] },
  setEntryLineBrand: { on: { entries: "lines" }, actions: ["change"] },
  setEntryLineQuantity: { on: { entries: "lines" }, actions: ["change"] },
  setEntryWay: { on: { entries: "lines" }, actions: ["change"] },
  linkEntryItem: { on: { entries: "lines" }, actions: ["saveAs"] },
  setEntryNum: { on: { entries: "number" }, actions: ["change"] },
  setEntryChoice: { on: { entries: "choice" }, actions: ["change"] },
  setEntryServings: { on: { entries: "servings" }, actions: ["change"] },
  setEstimateNum: { on: { entries: "estimated" }, actions: ["change"] },
  putBackAside: { on: { entries: "lines" }, actions: ["change"] },
  setEstimateName: { on: { entries: "estimated" }, actions: ["change"] },
  // «Nell'Elenco» on every food entry, one verb by its kind (Q-263 (a); task 7b)
  toLibrary: { on: { entries: "lines" }, actions: ["toLibrary"] },
  // a session and its exercises, and the entries of their own storage
  startSession: { on: { types: ["session"] }, actions: ["log"] },
  writePlannedSession: { on: { types: ["session"] }, actions: ["log"] },
  logActivity: { on: { types: ["session"] }, actions: ["log"] },
  setReadiness: { on: { types: ["session"] }, actions: ["change"] },
  finishSession: { on: { types: ["session"] }, actions: ["confirm"] },
  reopenSession: { on: { types: ["session"] }, actions: ["unconfirm"] },
  saveRoutineFromSession: { on: { types: ["session"] }, actions: ["saveAs"] },
  addExercise: { on: { types: ["session_exercise"] }, actions: ["log"] },
  setExerciseSets: { on: { types: ["session_exercise"] }, actions: ["change"] },
  reorderExercises: { on: { types: ["session_exercise"] }, actions: ["change"] },
  substituteExercise: { on: { types: ["session_exercise"] }, actions: ["change"] },
  dropExercise: { on: { types: ["session_exercise"] }, actions: ["skip"] },
  logTrip: { on: { types: ["trip"] }, actions: ["log"] },
  createMovement: { on: { types: ["movement"] }, actions: ["log"] },
  updateMovement: { on: { types: ["movement"] }, actions: ["change"] },
  logPurchase: { on: { types: ["purchase"] }, actions: ["log"] },
  logCount: { on: { types: ["stock_count"] }, actions: ["log"] },
  // the food catalog
  mergeItems: { on: { declares: "merge" }, actions: ["merge"] },
  makeBrandOf: { on: { types: ["food"] }, actions: ["merge"] },
  createFood: { on: { types: ["food"] }, actions: ["log"] },
  setEstimate: {
    on: { types: ["food", "product", "recipe", "recipe_way"] },
    actions: ["change"],
  },
  setSource: {
    on: [
      { types: ["food", "product", "recipe", "recipe_way"] },
      { entries: "estimated" },
    ],
    actions: ["change"],
  },
  setIntake: { on: { types: ["food"] }, actions: ["change"] },
  createProduct: { on: { types: ["product"] }, actions: ["log"] },
  removeBrand: { on: { types: ["product"] }, actions: ["delete"] },
  createFormat: { on: { types: ["format"] }, actions: ["log"] },
  // a form or a code: all of them in one
  makeIntake: { on: { types: ["food"] }, actions: ["log"] },
  makeWithPack: { on: { types: ["food", "product", "format"] }, actions: ["log"] },
  setPackPrice: { on: { types: ["format"] }, actions: ["change"] },
  // a form sent again after a lost answer
  setUnit: { on: { types: ["food"] }, actions: ["change"] },
  retypePack: { on: { types: ["format"] }, actions: ["change"] },
  setPackSize: { on: { types: ["format"] }, actions: ["change"] },
  joinPack: { on: { types: ["format"] }, actions: ["merge"] },
  removePack: { on: { types: ["format"] }, actions: ["delete"] },
  createRecipe: { on: { types: ["recipe"] }, actions: ["log"] },
  createWay: { on: { types: ["recipe_way"] }, actions: ["log"] },
  makeWayOf: { on: { types: ["recipe"] }, actions: ["merge"] },
  turnFood: { on: { types: ["recipe", "food"] }, actions: ["change"] },
  // a cooked dish made an ingrediente, or its weight typed again (Q-693 (a))
  cookDish: { on: { types: ["food"] }, actions: ["log", "change"] },
  createEstimateRecipe: { on: { types: ["recipe"] }, actions: ["log"] },
  replaceRecipe: { on: { types: ["recipe"] }, actions: ["change"] },
  setRecipeParts: { on: { types: ["recipe"] }, actions: ["change"] },
  setParentK: { on: { types: ["recipe"] }, actions: ["change"] },
  addParent: { on: { types: ["recipe"] }, actions: ["change"] },
  swapParent: { on: { types: ["recipe"] }, actions: ["change"] },
  // the other catalog things (a goal has no registry key: OBJ-58)
  createGoal: { on: { orca: "OBJ-58" }, actions: ["log"] },
  createUserKind: { on: { types: ["tracker"] }, actions: ["log"] },
  createRoute: { on: { types: ["route"] }, actions: ["log"] },
  createExercise: { on: { types: ["exercise"] }, actions: ["log"] },
  saveExerciseSettings: { on: { types: ["exercise"] }, actions: ["change"] },
  setRoutineExercises: { on: { types: ["routine"] }, actions: ["change"] },
  changeRoutineExercise: { on: { types: ["routine"] }, actions: ["change"] },
  // «Ripeti» on an entry (PL-44): its blocco made or changed, and stopped
  repeatEntry: { on: { types: ["block"] }, actions: ["log", "change"] },
  stopRepeat: { on: { types: ["block"] }, actions: ["archive"] },
  // the same from a day of it with no entry yet, by its blocco; that day alone skipped or acted on
  putAndRepeat: { on: { types: ["block"] }, actions: ["log"] },
  changeRepeatOf: { on: { types: ["block"] }, actions: ["change"] },
  stopRepeatOf: { on: { types: ["block"] }, actions: ["archive"] },
  skipDay: { on: { types: ["block"] }, actions: ["skip"] },
  onRepeatDay: { on: { types: ["block"] }, actions: ["change"] },
  // the days and nights a device counted (W-233): the band's rows, written by the band alone
  putBand: { on: { types: ["steps", "sleep", "vitals"] }, actions: ["log", "change"] },
  // the waits his phone timed (OBJ-87, DT-64; Q-552 (a))
  recordTimings: { on: { orca: "OBJ-87" }, actions: ["log"] },
};

/** One way to do an action: a door verb; `act` with its verb and the catalog type it runs on. */
type Doing = {
  verb: string;
  act?: CatalogVerb;
  on?: string;
  /** Declared, built by this task (`ON`'s `pending`). */
  pending?: string;
};

/** A row of the table: a registry type (or a keyless ORCA object) × an action. */
type Row = { type: string; action: Action; does: readonly Doing[] };

/** `act`'s verbs as actions (PAT-16…22, MOD-20); «undo» is every verb's `revert` (Q-544 (a)). */
const ACT_ACTION: Partial<Record<CatalogVerb, Action>> = {
  create: "log",
  startFrom: "startFrom",
  edit: "change",
  merge: "merge",
  archive: "archive",
  restore: "restore",
  delete: "delete",
};

const NUMERIC = new Set(["number", "integer", "duration", "scale"]);

function entryHas(t: EntryType, trait: string): boolean {
  if (trait === "all") return t.form === "entry";
  if (t.form !== "entry") return false;
  if (trait === "lines") return !!t.composite && "lines" in t.composite;
  if (trait === "interval") return t.shape === "interval";
  if (trait === "number") return t.fields.some((f) => NUMERIC.has(f.type));
  if (trait === "choice") return t.fields.some((f) => f.type === "choice");
  return t.fields.some((f) => f.key === trait);
}

/** The keys a target names: registry types, or its ORCA object. */
function keysOf(target: Target): string[] {
  if ("orca" in target) return [target.orca];
  if ("types" in target) return [...target.types];
  if ("declares" in target) {
    const verb = target.declares;
    return CATALOG_TYPES.filter(
      (t) => t.storage.table === "catalog_items" && t.verbs.includes(verb),
    ).map((t) => t.key);
  }
  const trait = target.entries;
  return TYPES.flatMap((t) =>
    (t.form === "entry" || t.form === "part") && entryHas(t, trait) ? [t.key] : [],
  );
}

function build(): Row[] {
  const rows = new Map<string, Row>();
  const put = (type: string, action: Action, d: Doing) => {
    const k = type + " " + action;
    const row = rows.get(k) ?? { type, action, does: [] };
    rows.set(k, { ...row, does: [...row.does, d] });
  };
  for (const [verb, { on, actions, pending }] of Object.entries(ON))
    for (const type of [on].flat().flatMap((t) => keysOf(t as Target)))
      for (const action of actions)
        put(type, action, { verb, ...(pending ? { pending } : {}) });
  // `act` on an object: what its type declares; «Salva come» on the entry it is saved from
  for (const t of CATALOG_TYPES)
    for (const v of t.verbs) {
      if (v === "saveAs" && t.savedFrom)
        put(t.savedFrom.kind, "saveAs", { verb: "act", act: v, on: t.key });
      const action = ACT_ACTION[v];
      if (action) put(t.key, action, { verb: "act", act: v, on: t.key });
    }
  // `act` on an entry: the bin and back (`actOnEntry`)
  for (const type of keysOf({ entries: "all" })) {
    put(type, "delete", { verb: "act", act: "trash", on: type });
    put(type, "restore", { verb: "act", act: "restore", on: type });
  }
  return [...rows.values()];
}

/** The verbs' table, built once from the registry. */
export const TABLE: readonly Row[] = build();

/** A type's actions (an ORCA id for a thing with no key), in `ACTIONS`' order. */
export function actionsOf(type: string): Row[] {
  return TABLE.filter((r) => r.type === type).sort(
    (a, b) => ACTIONS.indexOf(a.action) - ACTIONS.indexOf(b.action),
  );
}
