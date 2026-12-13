/**
 * What the day's voci do in place (`DayView` `actions`): the server actions a box calls — its
 * status, time, a span's ends (Q-387 (a)), numbers, yes/no and choices (Q-386 (a)), nota (Q-387 (a)), lines, brands — in one object.
 */
import {
  changeStatus,
  swapTime,
  removeEntry,
  setLineQuantity,
  saveEntryNum,
  saveEntryChoice,
  saveEntryNote,
  addLine,
  removeLine,
  restoreLine,
  setLineBrand,
  putLineBrand,
  setServings,
  setTime,
  setEnd,
  entryBand,
  bringBack,
  removePlanned,
  bringBackAll,
  logPick,
} from "./[[...day]]/actions";
import { changeGymSet, changeGymSide } from "../palestra/actions";

export const dayActions = {
  changeStatus,
  swapTime,
  removeEntry,
  setLineQuantity,
  saveEntryNum: saveEntryNum,
  saveEntryChoice: saveEntryChoice,
  saveEntryNote: saveEntryNote,
  addLine,
  removeLine,
  restoreLine,
  setLineBrand,
  putLineBrand,
  setServings,
  setTime,
  setEnd,
  band: entryBand,
  bringBack,
  removePlanned,
  bringBackAll,
  // a planned row's ring: its blocco logged in place (W-42)
  pick: logPick,
  // a finished sessione's serie, changed on its cube (W-129 (23))
  serie: { change: changeGymSet, side: changeGymSide },
};
