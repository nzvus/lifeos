/** «Ripeti» on an entry of the day (PL-44): its key, what the toast says; its block's: the kit's. */
import { WORDS } from "@lifeos/kit";
import type { DayPart } from "@lifeos/core/entries/day-part";

export const repeat = {
  key: "Ripeti",
  aria: (title: string) => "Ripeti " + title,
  /** A part of the day in a sentence: «ogni giorno di mattina». */
  inPart: {
    morning: "di mattina",
    afternoon: "di pomeriggio",
    evening: "di sera",
  } satisfies Record<DayPart, string>,
  made: (title: string, days: string, at: string) =>
    "«" + title + "» " + days + " " + at + ", da domani",
  changed: (title: string, days: string, at: string) =>
    "«" + title + "» ora " + days + " " + at,
  at: (time: string) => "alle " + time,
  stopped: (title: string) => "«" + title + "» non si ripete più",
  /** Deleted while planned: this day only. */
  skipped: (title: string) => "«" + title + "» tolto per questo giorno",
  ahead: (title: string) => "«" + title + "» si conferma quel giorno",
  /** No answer came: it may be stored; tapped again it is stored once. */
  unanswered: WORDS.form.unanswered,
  unread: "Non riesco a leggere come si ripete. Riprova.",
};
