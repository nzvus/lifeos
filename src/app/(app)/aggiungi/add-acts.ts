/**
 * The add in place's server actions, in one object a page hands to `features/add` (Q-58 (a);
 * a feature never imports `app/`): read the rows on open, tick a previsto, pour water, start a
 * scheda, log a tragitto along a percorso (ACT-18) and take it back.
 */
import type { AddActs } from "@/features/add/view";
import { startGym } from "../palestra/actions";
import { addView } from "./add-view";
import { removeEntry } from "../oggi/[[...day]]/actions";
import { tickPlanned, tripNow, waterNow } from "./rank-actions";

export const ADD_ACTS: AddActs = {
  view: addView,
  tick: tickPlanned,
  water: waterNow,
  gym: startGym,
  trip: tripNow,
  remove: removeEntry,
};

export { AddHead, AddHeadTile } from "@/features/add/AddHere";
