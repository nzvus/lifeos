/**
 * core/kinds/signal-types.ts — the signals (MOD-01, form «signal»; reframe §14, his 20 Nov): a
 * level that changes over time, typed, measured or derived from entries, drawn as a lane beside
 * the rail (VIS-64), declared once as the registry's `Type` (`type.ts`). A new one gets its lane
 * with no new drawing. Their rows are `docs/spec/orca/objects.md` OBJ-44, OBJ-46…50, OBJ-80, OBJ-81, OBJ-83…85.
 */
import type { TypeInput } from "./type";

/** Every signal, in the order the old `SIGNALS` had. */
export const SIGNAL_TYPES: readonly TypeInput[] = [
  // FD-61: Σ dose × ½^(h/5 h), from what he took.
  {
    key: "caffeine_left",
    form: "signal",
    name: "caffeina rimasta",
    class: null,
    source: { derived: ["intake"] },
  },
  // FD-63: the stores filling with each dose and draining each day.
  {
    key: "creatine_stores",
    form: "signal",
    name: "scorte di creatina",
    class: null,
    source: { derived: ["intake"] },
  },
  // OBJ-48, BD-45: in moto · fermo · non so, from sessions, tragitti and the steps between two
  // readings of steps (`core/engines/signals` `motionSpans`).
  {
    // `motion`, not `movement`: that key is the money entry (uscita · entrata), proposal §355.
    key: "motion",
    form: "signal",
    name: "movimento",
    class: null,
    source: { derived: ["steps", "trip", "session"] },
  },
  // BD-61, VIS-75: read live, never stored.
  { form: "signal", key: "weather", name: "meteo", class: "context", source: "read" },
  // VIS-61: the sun and moon of his city.
  {
    form: "signal",
    key: "daylight",
    name: "luce del giorno",
    class: "context",
    source: "read",
  },
  // Step 3's signals (Q-541 (a), his «yc» 14 Dec): their entries declared once, so the engines
  // read the signal, never an entry's key (`signals.ts` `partOf`).
  // OBJ-80, MOD-65: what he ate so far; its part `meals` is the meals alone (the day's rhythm, a portion),
  // `intakes` the assunzioni alone (the dock's chips: how often each was taken, PAT-99).
  {
    form: "signal",
    key: "kcal_eaten",
    name: "kcal mangiate",
    class: null,
    source: { derived: ["meal", "intake"] },
    parts: { meals: ["meal"], intakes: ["intake"] },
  },
  // OBJ-81, FD-72: what he drank so far.
  {
    form: "signal",
    key: "water_day",
    name: "acqua del giorno",
    class: null,
    source: { derived: ["water"] },
  },
  // OBJ-44, BD-01: the weight line, from his weighings.
  {
    form: "signal",
    key: "weight_trend",
    name: "trend del peso",
    class: null,
    source: { derived: ["weigh_in"] },
  },
  // OBJ-83, BD-40: the day's steps, by reading.
  {
    form: "signal",
    key: "steps_day",
    name: "passi",
    class: null,
    source: { derived: ["steps"] },
  },
  // OBJ-84, TR-01: the sessions he trained.
  {
    form: "signal",
    key: "sessions_done",
    name: "allenamento",
    class: null,
    source: { derived: ["session"] },
  },
  // OBJ-85, MOD-57: tonight's sleep, a state that starts from 18:00.
  {
    form: "signal",
    key: "night_sleep",
    name: "sonno della notte",
    class: null,
    source: { derived: ["sleep"] },
    from: 18 * 60,
  },
  // OBJ-86, Q-542 (a): what he has of a food — a purchase brings some in, a count sets it.
  {
    form: "signal",
    key: "food_stock",
    name: "scorta del cibo",
    class: null,
    source: { derived: ["purchase", "stock_count"] },
    parts: { in: ["purchase"], sets: ["stock_count"] },
  },
];
