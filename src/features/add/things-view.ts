/**
 * features/add/things-view.ts — a thing the add offers, as the page sends it (Q-265 (a): the
 * things come with the page, the add ranks and searches them on the phone): `core/things`'s
 * thing, its closed box's line, and the form it opens when one tap cannot log it. Types only.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { Thing } from "@/core/things/things";

export type AddThing = Thing & {
  entry: BoxEntry;
  /** Its form, when a tap is refused (no value yet, a sonno): today's door. */
  href?: string;
  /** Its voce drawn on the rail before the server answers (`PendingVoci`): false for the
   *  acqua (it folds into the day's one acqua box) and a kind with no number yet (refused). */
  ahead: boolean;
  /** The voce one tap makes, as the rail will draw it (Q-269 (a)); none: its row's box.
   *  `byHour`: its role is the hour's (the registry's subcategory by field, a pasto). */
  voce?: BoxEntry & { byHour?: boolean };
  /** His other words for it (a kind's registry `aliases`), searched with its name. */
  aliases?: string[];
  /** A tap starts its session and opens the gym, never logs (a scheda, an esercizio;
   *  Q-296 (a)); not on a day to come: there the pick saves it previsto (Q-440 (a)). */
  starts?: true;
};

/** What a pick answers: the voce's id for «Annulla», or why not, the form to open then. */
export type Picked = { id: string } | { refused: string };
