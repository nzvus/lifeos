/**
 * The add in place's server actions, in one object a page hands to `features/add` (Q-58 (a);
 * a feature never imports `app/`): a pick logged by the one verb (`logPick`, PAT-60) and its
 * «Annulla», the revert of its token (Q-544 (a)). Nothing is read on open any more (Q-265 (a)): the things come with the page.
 */
import { logPick, makeEstimate, revertChange } from "../oggi/[[...day]]/actions";
import { startThing } from "../palestra/actions";
import type { AddPick } from "@/features/add/AddThings";

/** The instant add's pick (Q-265 (a)): the one verb, and «Annulla». */
export const ADD_PICK: AddPick = {
  pick: logPick,
  revert: revertChange,
  make: makeEstimate,
  // a routine or an exercise: its session starts, the gym opens (Q-296 (a))
  start: startThing,
};
