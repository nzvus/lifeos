/**
 * The add in place's server actions, in one object a page hands to `features/add` (Q-58 (a);
 * a feature never imports `app/`): a pick logged by the one verb (`logPick`, PAT-60) and its
 * «Annulla». Nothing is read on open any more (Q-265 (a)): the things come with the page.
 */
import { logPick, removeEntry } from "../oggi/[[...day]]/actions";
import type { AddPick } from "@/features/add/AddThings";

/** The instant add's pick (Q-265 (a)): the one verb, and «Annulla». */
export const ADD_PICK: AddPick = { pick: logPick, remove: removeEntry };

export { AddHead, AddHeadTile } from "@/features/add/AddHere";
