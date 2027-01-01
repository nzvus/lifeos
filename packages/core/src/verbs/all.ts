/**
 * core/verbs/all.ts — every verb by its name (PAT-24): the server's sync route replays a command
 * by looking its verb up here (ADR-0070, step 6). A verb moved behind the door is added here.
 */
import { addNotTwinsVerb } from "../account/not-twins";
import { saveDockVerb } from "../account/dock";
import { savePlaceVerb } from "../account/place";
import { putBandVerb } from "../band/write";
import { savePrefVerb } from "../account/prefs";
import { saveRackVerb } from "../account/rack";
import { saveSettingsVerb } from "../account/settings";
import { saveTimingVerb } from "../account/timing";
import { saveUseRuleVerb } from "../account/use-rule";
import { saveWeightsVerb } from "../account/weights";
import { setClosureVerb } from "../day/closure";
import { sayDayVerb, setRoughVerb } from "../day/rough";
import {
  setCycleOverrideVerb,
  setCycleSkipVerb,
  setCycleTimeVerb,
} from "../plans/day-changes";
import {
  ensureWeekTargetsVerb,
  fillValueRefsVerb,
  recomputeWeekTargetsVerb,
} from "../energy/ensure";
import { changeSetVerb, removeSetVerb, saveSetVerb } from "../training/sets";
import { changeSideVerb } from "../training/side";
import { putBackAsideVerb } from "../entries/aside";
import { setEstimateNameVerb, setEstimateNumVerb } from "../entries/estimate";
import {
  addEntryLineVerb,
  removeEntryLineVerb,
  setEntryLineBrandVerb,
  setEntryLineQuantityVerb,
} from "../entries/lines";
import { setEntryStatusVerb, swapPlannedStartVerb } from "../entries/status";
import { moveEntryVerb, setEntryEndVerb, setEntryTimeVerb } from "../entries/times";
import { restoreEntryVerb, trashEntryVerb, trashPlannedVerb } from "../entries/trash";
import {
  setEntryChoiceVerb,
  setEntryNumVerb,
  setEntryServingsVerb,
} from "../entries/values";
import {
  createEntryVerb,
  linkEntryItemVerb,
  setEntryNoteVerb,
  updateEntryVerb,
} from "../entries/write";
import { setEntryWayVerb } from "../entries/way";
import { createMovementVerb, updateMovementVerb } from "../money";
import { logTripVerb } from "../movement/routes";
import { logCountVerb, logPurchaseVerb } from "../pantry";
import { logActivityVerb } from "../training/activity";
import {
  addExerciseVerb,
  dropExerciseVerb,
  finishSessionVerb,
  reopenSessionVerb,
  reorderExercisesVerb,
  setExerciseSetsVerb,
  setReadinessVerb,
  startSessionVerb,
  substituteExerciseVerb,
} from "../training/session";
import { makeBrandOfVerb } from "../catalog/brand-of";
import { mergeItemsVerb } from "../catalog/merge";
import {
  createFoodVerb,
  createFormatVerb,
  createProductVerb,
  joinPackVerb,
  setEstimateVerb,
  setIntakeVerb,
  setPackPriceVerb,
  setPackSizeVerb,
} from "../food/edit";
import { addParentVerb, setParentKVerb, swapParentVerb } from "../food/kin";
import {
  makeIntakeVerb,
  makeWithPackVerb,
  retypePackVerb,
  setUnitVerb,
} from "../food/make-with-pack";
import {
  createEstimateRecipeVerb,
  createRecipeVerb,
  replaceRecipeVerb,
  setRecipePartsVerb,
} from "../food/recipes";
import { removeBrandVerb, removePackVerb } from "../food/remove";
import { setSourceVerb } from "../food/set-source";
import { toLibraryVerb } from "../food/to-library";
import { cookDishVerb } from "../food/cook";
import { turnFoodVerb } from "../food/turn";
import { createWayVerb, makeWayOfVerb } from "../food/way-verbs";
import { createGoalVerb } from "../goals/write";
import { recordTimingsVerb } from "../measures/timings";
import { repeatEntryVerb, stopRepeatVerb } from "../plans/repeat";
import {
  changeRepeatOfVerb,
  onRepeatDayVerb,
  putAndRepeatVerb,
  skipDayVerb,
  stopRepeatOfVerb,
} from "../plans/repeat-day";
import { writePlannedSessionVerb } from "../plans/write-day";
import { createUserKindVerb } from "../kinds/user";
import { createRouteVerb } from "../movement/routes";
import {
  changeRoutineExerciseVerb,
  createExerciseVerb,
  saveExerciseSettingsVerb,
  saveRoutineFromSessionVerb,
  setRoutineExercisesVerb,
} from "../training/write";
import type { Verb } from "./door";
import { actVerb } from "./index";

/** The settings (one row per person). */
export const SETTING_VERBS = [
  addNotTwinsVerb,
  saveDockVerb,
  savePlaceVerb,
  savePrefVerb,
  saveRackVerb,
  saveSettingsVerb,
  saveTimingVerb,
  saveUseRuleVerb,
  saveWeightsVerb,
] as const;

/** A serie (the sets of a session's exercise). */
export const SET_VERBS = [
  saveSetVerb,
  changeSetVerb,
  changeSideVerb,
  removeSetVerb,
] as const;

/** A day's decision (a day closed, or said roughly, a ciclo's step changed that day, a week's
 * automatic targets). */
export const DAY_VERBS = [
  setClosureVerb,
  setRoughVerb,
  sayDayVerb,
  setCycleSkipVerb,
  setCycleOverrideVerb,
  setCycleTimeVerb,
  ensureWeekTargetsVerb,
  recomputeWeekTargetsVerb,
  fillValueRefsVerb,
] as const;

/** A voce (an entry, its values, its lines): the entries storage. */
export const ENTRY_VERBS = [
  createEntryVerb,
  updateEntryVerb,
  setEntryStatusVerb,
  swapPlannedStartVerb,
  linkEntryItemVerb,
  setEntryNoteVerb,
  moveEntryVerb,
  setEntryTimeVerb,
  setEntryEndVerb,
  trashEntryVerb,
  trashPlannedVerb,
  restoreEntryVerb,
  addEntryLineVerb,
  removeEntryLineVerb,
  setEntryLineBrandVerb,
  setEntryLineQuantityVerb,
  setEntryWayVerb,
  setEntryNumVerb,
  setEntryChoiceVerb,
  setEntryServingsVerb,
  setEstimateNumVerb,
  setEstimateNameVerb,
  putBackAsideVerb,
] as const;

/** A voce of its own storage: a session and its exercises, an activity, a trip, money, pantry. */
export const ENTRY_KIND_VERBS = [
  startSessionVerb,
  addExerciseVerb,
  setExerciseSetsVerb,
  setReadinessVerb,
  finishSessionVerb,
  reopenSessionVerb,
  reorderExercisesVerb,
  substituteExerciseVerb,
  dropExerciseVerb,
  logActivityVerb,
  logTripVerb,
  createMovementVerb,
  updateMovementVerb,
  logPurchaseVerb,
  logCountVerb,
] as const;

/** A catalog thing: the food catalog's (a food, a brand, a pack, a meal and its lines). */
export const CATALOG_VERBS = [
  mergeItemsVerb,
  makeBrandOfVerb,
  createFoodVerb,
  createProductVerb,
  setEstimateVerb,
  setSourceVerb,
  setPackPriceVerb,
  setPackSizeVerb,
  createFormatVerb,
  joinPackVerb,
  setIntakeVerb,
  setParentKVerb,
  addParentVerb,
  swapParentVerb,
  createRecipeVerb,
  createWayVerb,
  makeWayOfVerb,
  turnFoodVerb,
  cookDishVerb,
  replaceRecipeVerb,
  createEstimateRecipeVerb,
  setRecipePartsVerb,
  removeBrandVerb,
  removePackVerb,
  makeIntakeVerb,
  makeWithPackVerb,
  retypePackVerb,
  setUnitVerb,
] as const;

/** A catalog thing past the foods: a goal, a tracker of his own, a route, an exercise, a routine. */
export const THING_VERBS = [
  createGoalVerb,
  createUserKindVerb,
  createRouteVerb,
  saveExerciseSettingsVerb,
  changeRoutineExerciseVerb,
  createExerciseVerb,
  saveRoutineFromSessionVerb,
  setRoutineExercisesVerb,
] as const;

/** «Nell'Elenco»: a food voce into the Elenco, by its kind (W-56, Q-263 (a); `food/to-library.ts`). */
export const LIBRARY_VERBS = [toLibraryVerb] as const;

/** «Ripeti» (PL-44), from an entry and from a day, and the planned session a day's Piano writes
 * (PL-40). */
export const PLAN_VERBS = [
  repeatEntryVerb,
  stopRepeatVerb,
  writePlannedSessionVerb,
  skipDayVerb,
  onRepeatDayVerb,
  changeRepeatOfVerb,
  stopRepeatOfVerb,
  putAndRepeatVerb,
] as const;

/** The waits his phone timed (DT-64; Q-552 (a)): the app's own record, in his export. */
export const MEASURE_VERBS = [recordTimingsVerb] as const;

/** What a device counted (W-233, BD-44): its rows, written by it alone. */
export const DEVICE_VERBS = [putBandVerb] as const;

/** `act`: one verb on one thing of any type, as the registry declares (PAT-24; `verbs/index.ts`). */
export const ACT_VERBS = [actVerb] as const;

export const VERBS: ReadonlyMap<string, Verb<never, unknown>> = new Map(
  [
    ...SETTING_VERBS,
    ...SET_VERBS,
    ...DAY_VERBS,
    ...ENTRY_VERBS,
    ...ENTRY_KIND_VERBS,
    ...CATALOG_VERBS,
    ...THING_VERBS,
    ...LIBRARY_VERBS,
    ...PLAN_VERBS,
    ...MEASURE_VERBS,
    ...DEVICE_VERBS,
    ...ACT_VERBS,
  ].map((v) => [v.name, v as unknown as Verb<never, unknown>]),
);
