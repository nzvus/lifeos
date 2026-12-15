/**
 * core/verbs/all.ts — every verb by its name (PAT-24): the server's sync route replays a command
 * by looking its verb up here (ADR-0070, step 6). A verb moved behind the door is added here.
 */
import { addNotTwinsVerb } from "../account/not-twins";
import { saveDockVerb } from "../account/dock";
import { savePlaceVerb } from "../account/place";
import { savePrefVerb } from "../account/prefs";
import { saveRackVerb } from "../account/rack";
import { saveSettingsVerb } from "../account/settings";
import { saveTimingVerb } from "../account/timing";
import { saveUseRuleVerb } from "../account/use-rule";
import { saveWeightsVerb } from "../account/weights";
import { setClosureVerb } from "../day/closure";
import { ensureWeekTargetsVerb, recomputeWeekTargetsVerb } from "../energy/ensure";
import { changeSetVerb, removeSetVerb, saveSetVerb } from "../training/sets";
import { changeSideVerb } from "../training/side";
import type { Verb } from "./door";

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

/** A day's decision (a day closed, a week's automatic targets). */
export const DAY_VERBS = [
  setClosureVerb,
  ensureWeekTargetsVerb,
  recomputeWeekTargetsVerb,
] as const;

export const VERBS: ReadonlyMap<string, Verb<never, unknown>> = new Map(
  [...SETTING_VERBS, ...SET_VERBS, ...DAY_VERBS].map((v) => [
    v.name,
    v as unknown as Verb<never, unknown>,
  ]),
);
