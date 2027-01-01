/**
 * features/add/things-view.ts — a thing the add offers, as the page sends it (Q-265 (a): the
 * things come with the page, the add ranks and searches them on the phone): `core/things`'s
 * thing, its closed box's line, and the form it opens when one tap cannot log it; and what a
 * pick answers, with its toast's «Annulla» (`undoOf`).
 */
import type { BoxEntry } from "@lifeos/kit";
import type { Thing } from "@lifeos/core/things/things";

export type AddThing = Thing & {
  entry: BoxEntry;
  /** Its entry drawn on the rail before the server answers (`PendingVoci`): false for the
   *  water (it folds into the day's one water box) and a kind with no number yet (drawn when the server answers). */
  ahead: boolean;
  /** The entry one tap makes, as the rail will draw it (Q-269 (a)); none: its row's box.
   *  `byHour`: its role is the hour's (the registry's subcategory by field, a meal); `asks`:
   *  planned, its value is still to be measured (W-283). */
  voce?: BoxEntry & { byHour?: boolean; asks?: true };
  /** His other words for it (a kind's registry `aliases`), searched with its name. */
  aliases?: string[];
  /** A tap starts its session and opens the gym, never logs (a routine, an exercise;
   *  Q-296 (a)); not on a day to come: there the pick saves it planned (Q-440 (a)). */
  starts?: true;
  /** One of a dish's ricette (MOD-21): whose, and its name beside it, as its chip says it. */
  way?: { of: string; label: string };
};

/**
 * A thing logged: its entry's id, which the screen opens, and its «Annulla» token (Q-544 (a)).
 * `day`: it went on another day than the page's (`Tap`).
 */
export type Made = { id: string; undo: string | null; day?: string };

/** What an add carries beside its thing. */
export type Tap = {
  /** Its entry's id, made here (`one-add.ts`): tried again, it is stored once. */
  id?: string;
  /** The page was drawn when its day was today: with no minute, it is of the day it is now. */
  drawnToday?: boolean;
};

/** The dock's steps: the count typed whole, or so many more than the one shown. */
export type StepsAsk = number | { by: number; shown: number };

/** What a pick answers: the thing logged, or why not, the form to open then. */
export type Picked = Made | { refused: string };

/** The toast's «Annulla» of a write: its token reverted (PAT-21); none without one. */
export function undoOf(
  revert: (token: string) => Promise<unknown>,
  saved: { undo: string | null },
): (() => Promise<unknown>) | undefined {
  const token = saved.undo;
  return token ? () => revert(token) : undefined;
}
