/**
 * core/kinds/signal-types.ts — the signals (MOD-01, form «signal»; reframe §14, his 20 Nov): a
 * level that changes over time, typed, measured or derived from entries, drawn as a lane beside
 * the rail (VIS-64), declared once as the registry's `Type` (`type.ts`). A new one gets its lane
 * with no new drawing. Their rows are `docs/spec/orca/objects.md` OBJ-46…50.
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
];
