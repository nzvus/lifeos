/**
 * core/kinds/entry-types.ts — the built-in entry types (MOD-01, form «entry»; a session's
 * exercise, form «part»), declared once as the registry's `Type` (`type.ts`); `builtins.ts` reads
 * them back as `Kind`s. Field keys are those of `entry_values`. `away: true` (Q-85 (a), counted on
 * his 27 Nov export): cucinato 4 entries, uscita 2, attività, lettura, faccenda, shopping and
 * scorta 0 in two months — kept, offered nowhere.
 */
import { SEAL } from "../band/seal";
import { MEAL_SESSION } from "../engines/time";
import { COOKED_FROM, COOKED_WEIGHT } from "../food/cooked-source";
import { ADVISED } from "./advised";
import { ROUTE_MODES } from "./object-types";
import type { EntryTypeInput } from "./type";

/** The four meal roles; v1's pre/post-workout and pre-sleep are relations in v2 (migration.md). */
export const MEAL_ROLES = ["breakfast", "lunch", "snack", "dinner"] as const;
export type MealRole = (typeof MEAL_ROLES)[number];
const bodyFields: EntryTypeInput["fields"] = [
  { key: "bodyFatPct", type: "number", unit: "%", min: 2, max: 70 },
  { key: "waistCm", type: "number", unit: "cm", min: 30, max: 250, question: "trend" },
  { key: "hipCm", type: "number", unit: "cm", min: 30, max: 250 },
  { key: "neckCm", type: "number", unit: "cm", min: 15, max: 80 },
  { key: "abdomenCm", type: "number", unit: "cm", min: 30, max: 250 },
];
const scale5 = (key: string, question?: "trend") => ({
  key,
  type: "scale" as const,
  scale: 5 as const,
  ...(question ? { question } : {}),
});

/** What a device says beside its numbers, as one text (W-233, W-256; `core/band/said.ts`): never
 * asked, on no screen by itself. */
const BAND_TEXT = { key: SEAL, type: "text", internal: true } as const;

/**
 * A rough food's typed line, set aside when a food took its place (W-56; `entries/aside.ts`): the
 * line as one text, never counted, never asked; its box offers it back.
 */
const ASIDE = { key: "aside", type: "text", internal: true } as const;

/**
 * What the whole dish weighed cooked, and its foods as they went in, as its ricetta said when the entry was
 * made (W-159, `food/dish-weight.ts`): the grams on the plate and the water left read them.
 */
const DISH = [
  { key: COOKED_WEIGHT, type: "number", unit: "g", min: 0, internal: true },
  { key: COOKED_FROM, type: "number", unit: "g", min: 0, internal: true },
] as const;

/** Every built-in entry type, in the order the old `BUILTIN_KINDS` had. */
export const ENTRY_TYPES: readonly EntryTypeInput[] = [
  // Food and drink.
  {
    key: "meal",
    form: "entry",
    hue: "food",
    class: "intake",
    domain: "food",
    shape: "instant",
    capture: "specialised",
    composite: { lines: "food" },
    subcategory: { field: "role" },
    fields: [
      { key: "role", type: "choice", choices: [...MEAL_ROLES] },
      // Chosen by the person, or taken from the time (capture.md §4).
      { key: "roleSource", type: "choice", choices: ["manual", "auto"] },
      { key: "servings", type: "number", min: 0, question: "name" },
      { key: "label", type: "text" },
      { key: "estimated", type: "boolean", question: "name" },
      { key: "leftOut", type: "boolean" },
      ASIDE,
      ...DISH,
    ],
    relations: [{ to: "session", bands: MEAL_SESSION.bands }],
    advised: ADVISED.meal,
  },
  {
    key: "intake",
    form: "entry",
    advised: ADVISED.intake,
    hue: "food",
    class: "intake",
    domain: "food",
    shape: "instant",
    capture: "specialised",
    composite: { lines: "food" },
    fields: [
      { key: "servings", type: "number", min: 0, question: "name" },
      { key: "label", type: "text" },
      { key: "estimated", type: "boolean", question: "name" },
    ],
  },
  {
    key: "batch",
    form: "entry",
    away: true,
    hue: "food",
    class: "exchange",
    domain: "food",
    shape: "instant",
    capture: "specialised",
    composite: { lines: "food" },
    fields: [
      { key: "portions", type: "number", min: 0, question: "name" },
      { key: "label", type: "text" },
    ],
  },
  {
    key: "water",
    form: "entry",
    advised: ADVISED.water,
    hue: "drink",
    class: "intake",
    domain: "food",
    shape: "instant",
    capture: "quick",
    subcategory: "water",
    head: { field: "ml" },
    fields: [
      { key: "ml", type: "integer", unit: "ml", min: 1, max: 5000, required: true },
    ],
  },
  // Training and movement.
  {
    key: "session",
    form: "entry",
    advised: ADVISED.session,
    hue: "train",
    class: "activity",
    domain: "training",
    shape: "interval",
    capture: "specialised",
    composite: { children: "session_exercise" },
    fields: [
      { key: "durationMin", type: "duration", unit: "min", min: 0 },
      { key: "intensity", type: "text" },
      { key: "kcalEstimate", type: "number", unit: "kcal", min: 0 },
      // Effort of the whole session, 0–10 (session RPE; activity.md §4).
      { key: "rpe", type: "integer", min: 0, max: 10 },
      { key: "label", type: "text" },
      { key: "muscleGroups", type: "text" },
    ],
  },
  {
    key: "session_exercise",
    form: "part",
    hue: "train",
    class: "activity",
    domain: "training",
    shape: "interval",
    capture: "specialised",
    fields: [
      { key: "position", type: "integer", min: 0 },
      { key: "restS", type: "duration", unit: "s", min: 0 },
      // the set he set for today, when not the proposed ones (Q-379 (a)); the score counts them
      { key: "sets", type: "integer", min: 1, max: 10 },
    ],
  },
  // A trip along a route of the library (dossiers/movement.md, slice 1): on foot, by bike or
  // by transport; its walking part feeds the day's steps later (E3), when trips have data.
  {
    key: "trip",
    form: "entry",
    hue: "train",
    class: "activity",
    domain: "training",
    shape: "interval",
    capture: "specialised",
    subcategory: { field: "mode" },
    fields: [
      { key: "route", type: "ref", catalog: "route" },
      {
        key: "mode",
        type: "choice",
        choices: [...ROUTE_MODES],
      },
      { key: "distanceKm", type: "number", unit: "km", min: 0, max: 1000 },
      {
        key: "walkingM",
        type: "integer",
        unit: "m",
        min: 0,
        max: 100000,
        question: "name",
      },
    ],
  },
  {
    key: "steps",
    form: "entry",
    hue: "train",
    class: "activity",
    domain: "training",
    shape: "instant",
    capture: "quick",
    subcategory: "steps",
    head: { field: "steps" },
    fields: [
      { key: "steps", type: "integer", min: 0, max: 100000, running: true },
      { key: "walkingMin", type: "duration", unit: "min", min: 0, question: "name" },
      // Hours on one's feet today (energy-day.md §4): a number; the old level stays for old days.
      { key: "onFeetH", type: "number", unit: "h", min: 0, max: 16, question: "name" },
      { key: "level", type: "choice", choices: ["sitting", "mixed", "on_feet"] },
      BAND_TEXT, // its hours
    ],
  },
  {
    key: "activity",
    form: "entry",
    away: true,
    hue: "habit",
    class: "activity",
    domain: "work",
    shape: "interval",
    capture: "timer",
    subcategory: { field: "category" },
    head: "span",
    fields: [
      {
        key: "category",
        type: "choice",
        required: true,
        choices: [
          "work",
          "study",
          "commute",
          "chores",
          "leisure",
          "social",
          "family",
          "screen",
        ],
      },
      { key: "project", type: "ref", catalog: "project" },
      scale5("focus"),
    ],
  },
  {
    key: "reading",
    form: "entry",
    away: true,
    hue: "mind",
    class: "activity",
    domain: "work",
    shape: "interval",
    capture: "timer",
    head: "span",
    fields: [
      { key: "book", type: "ref", catalog: "book" },
      { key: "pages", type: "integer", min: 0 },
    ],
  },
  // Body.
  {
    key: "weigh_in",
    form: "entry",
    advised: ADVISED.weigh_in,
    // product.md §3: a weighing is «pesata», «Peso» the measure he says (Q-271 (a))
    aliases: ["peso"],
    hue: "body",
    class: "measurement",
    domain: "body",
    shape: "instant",
    capture: "quick",
    subcategory: "weight",
    head: { field: "weightKg" },
    fields: [
      {
        key: "weightKg",
        type: "number",
        unit: "kg",
        min: 20,
        max: 400,
        required: true,
        question: "trend",
      },
      ...bodyFields,
      { key: "fasted", type: "boolean", question: "name" },
      { key: "afterToilet", type: "boolean", question: "name" },
      { key: "afterTraining", type: "boolean", question: "name" },
    ],
  },
  {
    key: "measurements",
    form: "entry",
    hue: "body",
    class: "measurement",
    domain: "body",
    shape: "instant",
    capture: "form",
    subcategory: "measure",
    fields: bodyFields,
  },
  // Sleep.
  {
    key: "sleep",
    form: "entry",
    advised: ADVISED.sleep,
    hue: "sleep",
    class: "state",
    domain: "sleep",
    shape: "interval",
    capture: "form",
    anchor: "end",
    subcategory: "wake",
    head: "span",
    fields: [
      scale5("quality"),
      // Only when v1's bed and wake did not make a span (converter): kept as typed.
      { key: "bedAt", type: "text" },
      { key: "wakeAt", type: "text" },
      BAND_TEXT, // its minutes awake, deep, light, REM
    ],
  },
  {
    key: "nap",
    form: "entry",
    hue: "sleep",
    class: "state",
    domain: "sleep",
    shape: "interval",
    capture: "timer",
    head: "span",
    fields: [],
  },
  // The body's day as the band measured it (W-233, BD-44; `core/band`): one a day, never typed
  // («specialised»: no add offers it), its fields on no screen until its look is approved.
  {
    key: "vitals",
    form: "entry",
    hue: "body",
    class: "measurement",
    domain: "body",
    shape: "instant",
    capture: "specialised",
    fields: [
      ...(["hrRest", "hrMean", "hrMax", "hrMin"] as const).map((key) => ({
        key,
        type: "integer" as const,
        unit: "bpm",
        min: 25,
        max: 240,
        question: "trend" as const,
        internal: true,
      })),
      // the band's own 1–100, not the «stress» 1–5 he says in «Come stai»
      { key: "stressMean", type: "integer", min: 1, max: 100, internal: true },
      { key: "spo2Mean", type: "integer", unit: "%", min: 50, max: 100, internal: true },
      BAND_TEXT, // up to when it knows the day
    ],
  },
  // Mind.
  {
    key: "checkin",
    form: "entry",
    hue: "mind",
    class: "measurement",
    domain: "mind",
    shape: "instant",
    capture: "quick",
    fields: [
      scale5("mood", "trend"),
      scale5("energy", "trend"),
      scale5("stress", "trend"),
      { key: "moment", type: "choice", choices: ["morning", "evening"] },
    ],
  },
  {
    key: "journal",
    form: "entry",
    hue: "mind",
    class: "note",
    domain: "mind",
    shape: "instant",
    capture: "form",
    fields: [],
  },
  // Money and home.
  {
    key: "movement",
    form: "entry",
    away: true,
    hue: "money",
    class: "exchange",
    domain: "money",
    shape: "instant",
    capture: "specialised",
    fields: [{ key: "tags", type: "text" }],
  },
  {
    key: "purchase",
    form: "entry",
    away: true,
    hue: "money",
    class: "exchange",
    domain: "home",
    shape: "instant",
    capture: "form",
    head: { field: "priceCents", per: 100, unit: "€" },
    fields: [
      { key: "packages", type: "number", min: 0 },
      // What it brought in, in the food's unit (packages × the format's size): the Pantry's «in».
      { key: "quantity", type: "number", min: 0 },
      { key: "priceCents", type: "integer", unit: "cents", min: 0 },
      { key: "shop", type: "text" },
    ],
  },
  {
    key: "stock_count",
    form: "entry",
    away: true,
    hue: "money",
    class: "exchange",
    domain: "home",
    shape: "instant",
    capture: "quick",
    fields: [{ key: "quantity", type: "number", min: 0 }],
  },
  {
    key: "chore",
    form: "entry",
    away: true,
    hue: "habit",
    class: "activity",
    domain: "home",
    shape: "instant",
    capture: "quick",
    fields: [],
  },
];
