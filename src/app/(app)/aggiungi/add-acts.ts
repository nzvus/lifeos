/**
 * The add in place's server actions, in one object a page hands to `features/add` (Q-58 (a);
 * a feature never imports `app/`): read the rows on open, tick a previsto, pour water, start a
 * scheda.
 */
import type { AddActs } from "@/features/add/view";
import { startGym } from "../palestra/actions";
import { addView } from "./add-view";
import { tickPlanned, waterNow } from "./rank-actions";

export const ADD_ACTS: AddActs = {
  view: addView,
  tick: tickPlanned,
  water: waterNow,
  gym: startGym,
};

export { AddHead, AddHeadTile } from "@/features/add/AddHere";
