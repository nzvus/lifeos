/** «Ripeti» on an entry of the day (PL-44): its key, its panel, what the toast says. */
import type { DayPart } from "@lifeos/core/entries/day-part";
import { WORDS } from "@lifeos/kit";

export const repeat = {
  key: "Ripeti",
  aria: (title: string) => "Ripeti " + title,
  days: "In che giorni",
  when: "Quando",
  hour: "A un’ora",
  parts: {
    morning: "Mattina",
    afternoon: "Pomeriggio",
    evening: "Sera",
  } satisfies Record<DayPart, string>,
  /** A part of the day in a sentence: «ogni giorno di mattina». */
  inPart: {
    morning: "di mattina",
    afternoon: "di pomeriggio",
    evening: "di sera",
  } satisfies Record<DayPart, string>,
  amounts: "Con le quantità di qui",
  clock: { ...WORDS.clock, save: "Ripeti", clear: "Non ripetere più" },
  made: (title: string, days: string, at: string) =>
    "«" + title + "» " + days + " " + at + ", da domani",
  changed: (title: string, days: string, at: string) =>
    "«" + title + "» ora " + days + " " + at,
  at: (time: string) => "alle " + time,
  stopped: (title: string) => "«" + title + "» non si ripete più",
  /** Deleted while planned: this day only. */
  skipped: (title: string) => "«" + title + "» tolto per questo giorno",
  ahead: (title: string) => "«" + title + "» si conferma quel giorno",
  failed: "Non è stato salvato. Riprova.",
};
