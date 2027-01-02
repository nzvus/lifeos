/**
 * core/verbs/test-deletes.ts — what each verb's code can take away of his stored data, and what a
 * run really took (W-235, PAT-21): an undo test proves «Annulla» only for the losses its random
 * inputs reach, so each loop fails when its runs never made one its verb can.
 */
import { expect } from "vitest";
import { keyOf, keyText, TABLES, type Change } from "./writer";

type Row = Record<string, unknown>;
const none = (v: unknown) =>
  v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);
const isObject = (v: unknown): v is Row =>
  typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date);

/** The columns (a jsonb's keys too) that held something in `was` and hold nothing in `now`. */
function cleared(at: string, was: Row, now: Row): string[] {
  return Object.keys(was).flatMap((k) =>
    none(was[k])
      ? []
      : none(now[k])
        ? [`${at}.${k}`]
        : isObject(was[k]) && isObject(now[k])
          ? cleared(`${at}.${k}`, was[k], now[k])
          : [],
  );
}

/**
 * What a run took away, first row against last: a row gone (`table`, a value's `table:field`), a
 * row dropped and written again (`table again`), a column emptied (`table.column`).
 */
export function takenIn(changes: readonly Change[]): Set<string> {
  const rows = new Map<
    string,
    { at: string; was: Row | null; now: Row | null; dropped: boolean }
  >();
  for (const c of changes) {
    const keys = keyOf(TABLES.get(c.table)!);
    const after = new Map(c.after.map((r) => [keyText(keys, r), r]));
    const before = new Map(c.before.map((r) => [keyText(keys, r), r]));
    for (const k of new Set([...before.keys(), ...after.keys()])) {
      const was = before.get(k) ?? null;
      const now = after.get(k) ?? null;
      const id = c.table + k;
      const had = rows.get(id);
      const field = keys.includes("field") ? `:${String((was ?? now)!["field"])}` : "";
      if (!had) rows.set(id, { at: c.table + field, was, now, dropped: !now });
      else Object.assign(had, { now, dropped: had.dropped || !now });
    }
  }
  const out = new Set<string>();
  for (const { at, was, now, dropped } of rows.values()) {
    if (!was) continue;
    if (!now) out.add(at);
    else {
      if (dropped) out.add(`${at} again`);
      for (const c of cleared(at, was, now)) out.add(c);
    }
  }
  return out;
}

/**
 * The losses each verb's code can make, as `takenIn` names them (`x:*`, `x.*`: any one of them; an
 * action of `act`, a case of `toLibrary` by its own name). A verb not here takes nothing away;
 * one with none (`[]`) reaches a delete only for rows it made itself: its runs must take nothing.
 */
export const DELETES: Record<string, readonly string[]> = {
  // the settings
  saveDock: ["settings.prefs.dock", "settings.prefs.dockOff"],
  savePlace: ["settings.prefs.place"],
  savePref: ["settings.prefs.*"],
  saveRack: ["settings.prefs.rack"],
  saveSettings: ["settings.sex", "settings.birthYear", "settings.heightCm"],
  saveWeights: ["settings.prefs.weights.*"],
  // a serie, a day's decision
  saveSet: [
    "training_sets",
    "training_sets.reps",
    "training_sets.loadKg",
    "training_sets.rir",
    "training_sets.durationS",
    "training_sets.startedAt",
    "training_sets.side",
  ],
  changeSet: [
    "training_sets.reps",
    "training_sets.loadKg",
    "training_sets.rir",
    "training_sets.durationS",
  ],
  removeSet: ["training_sets"],
  setClosure: ["decisions"],
  setRough: ["decisions"],
  sayDay: ["decisions"],
  setCycleSkip: ["decisions"],
  setCycleOverride: ["decisions"],
  setCycleTime: ["decisions"],
  recomputeWeekTargets: ["decisions"],
  // a voce
  updateEntry: [
    "entries.startAt",
    "entries.endAt",
    "entries.note",
    "entries.itemId",
    "entry_values:*",
    "entry_lines",
    "entry_line_values:*",
  ],
  // back to planned: the hour it was planned at, or none for a part of the day (PL-44)
  // done at an hour of its own: the part it was for goes, that hour is its plan
  setEntryStatus: [
    "entry_values:plannedStart",
    "entry_values:dayPart",
    "entries.startAt",
    "entries.endAt",
    // a run's set, written by its tick (`training/run.ts`)
    "training_sets",
    // what a line eaten kept of its food (`catalog/keep-past.ts`, W-286)
    "entry_line_values:est.vitC",
  ],
  // on a reminder it is its tick: the hour an earlier one kept is written anew (W-283)
  setEntryNote: ["entries.note", "entry_values:plannedStart again"],
  moveEntry: ["entries.endAt"],
  // moved ahead of now it is planned again, of its foods (W-286)
  setEntryTime: ["entries.startAt", "entries.endAt", "entry_line_values:est.vitC"],
  swapPlannedStart: ["entry_values:tickedStart"],
  restoreEntry: ["entries.deletedAt"],
  // a food in a rough food's place: its line set aside, and back with the last food gone (W-56)
  addEntryLine: [
    "entry_lines",
    "entry_line_values:*",
    "entry_values:estimated",
    "entries.itemId",
  ],
  removeEntryLine: ["entry_lines", "entry_line_values:*", "entry_values:aside"],
  putBackAside: ["entry_values:aside"],
  setEntryLineBrand: [
    "entry_lines.productId",
    "entry_lines.formatId",
    "entry_line_values:*",
  ],
  setEntryWay: [
    "entry_lines",
    "entry_line_values:*",
    "entry_values:estimated",
    "entry_values:label",
  ],
  setEntryNum: ["entry_values:*"],
  setEntryChoice: ["entry_values:*"],
  setEntryServings: ["entry_values:servings"],
  setEstimateNum: ["entry_line_values:*"],
  setEstimateName: ["entry_values:label again"],
  // its other storages
  setExerciseSets: ["entry_values:sets"],
  setReadiness: ["entry_values:readiness"],
  finishSession: ["entry_values:finishedAt"],
  reopenSession: ["entries.endAt", "entry_values:durationMin"],
  dropExercise: ["entries.deletedAt"],
  updateMovement: [
    "entries.startAt",
    "entries.note",
    "money_movements.categoryId",
    "money_movements.shop",
    "money_movements.method",
  ],
  // a device's rows (W-233): what it says is written again, a number it no longer gives goes
  putBand: [
    "entry_values:bandRead again",
    "entry_values:steps again",
    "entry_values:hrRest again",
    "entry_values:hrRest",
  ],
  // the food catalog
  setEstimate: ["catalog_values:*"],
  setPackPrice: ["price_observations"],
  setPackSize: ["catalog_values:size again"],
  joinPack: ["catalog_values:barcode"],
  setIntake: ["catalog_values:dose", "catalog_values:doseName"],
  replaceRecipe: ["catalog_parts", "catalog_values:estimate", "catalog_values:kcal"],
  setRecipeParts: ["catalog_parts"],
  setParentK: ["catalog_parts"],
  // «Tipo» (W-56): the voci's lines written again, the pasto's marks taken off
  turnFood: [
    "entry_line_values:kcal again",
    "entry_values:estimated",
    "catalog_values:estimate",
    "catalog_values:of",
    // its repeats turn with it: a food's part is a rough line again (W-286)
    "catalog_parts",
  ],
  // weighed again: each number worked out anew, and one its foods say no more (Q-693 (a))
  weighDish: ["catalog_values:cookedGrams again", "catalog_values:cookedFrom again"],
  cookDish: ["catalog_values:cookedGrams again", "catalog_values:iron"],
  // a meal that held the one gone is written again with its foods
  mergeItems: ["catalog_parts again"],
  // the things past the foods
  saveExerciseSettings: ["catalog_values:restS", "catalog_values:setupS"],
  saveRoutineFromSession: ["catalog_parts"],
  setRoutineExercises: ["catalog_parts"],
  changeRoutineExercise: ["catalog_parts"],
  // «Ripeti» (PL-44): how a blocco repeated before, and the row still planned of it
  repeatEntry: [
    "catalog_parts",
    "catalog_values:at",
    "catalog_values:part",
    "catalog_items.archivedAt",
    "entries.startAt",
    "entry_values:dayPart",
  ],
  // the same by its blocco, from a day of it (W-219); a tick of a row planned again by its hour
  changeRepeatOf: [
    "catalog_values:at",
    "catalog_values:part",
    "entries.startAt",
    "entry_values:dayPart",
  ],
  onRepeatDay: ["entry_values:plannedStart again"],
  putAndRepeat: [],
  // `act`: a meal archived or deleted is let go by the ones holding it (`detachIn`)
  "act edit": ["catalog_values:*"],
  "act archive": ["catalog_parts again"],
  "act delete": ["catalog_parts again"],
  "act restore": [
    "catalog_items.archivedAt",
    "catalog_items.deletedAt",
    "kinds.archivedAt",
    "entries.deletedAt",
  ],
  "toLibrary changed": ["catalog_parts again"],
  "toLibrary kin": ["catalog_parts", "catalog_parts again"],
  "toLibrary kinMore": ["catalog_parts again"],
  "toLibrary heldMealEstimate": ["catalog_parts again"],
  "toLibrary savedEstimate": ["catalog_values:*"],
};

/** The losses `verb` can make that none of its runs made. */
export function untaken(verb: string, taken: ReadonlySet<string>): string[] {
  const made = (what: string) =>
    what.endsWith("*")
      ? [...taken].some((t) => t.startsWith(what.slice(0, -1)) && !t.endsWith(" again"))
      : taken.has(what);
  return (DELETES[verb] ?? []).filter((what) => !made(what));
}

/** Every loss `verb` can make was made: one left, and its undo is not proven. */
export function expectTaken(verb: string, taken: ReadonlySet<string>) {
  if (DELETES[verb]?.length === 0)
    expect([...taken], `${verb}: it takes only what it made`).toEqual([]);
  expect(
    untaken(verb, taken),
    `${verb}: its code can take these away, no run did`,
  ).toEqual([]);
}
