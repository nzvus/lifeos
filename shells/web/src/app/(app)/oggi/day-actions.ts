/**
 * What the day's entries do in place (`DayView` `actions`): the server actions a box calls — its
 * status, time, a span's ends (Q-387 (a)), numbers, yes/no and choices (Q-386 (a)), note (Q-387 (a)), lines, brands — in one object.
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
  setLineBrand,
  setWay,
  setServings,
  setTime,
  setEnd,
  entryBand,
  removePlanned,
  revertChange,
  logPick,
  saveToLibrary,
} from "./[[...day]]/actions";
import {
  readEntryRepeat,
  saveEntryRepeat,
  skipRepeat,
  stopEntryRepeat,
} from "./[[...day]]/repeat-actions";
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
  setLineBrand,
  setWay,
  setServings,
  setTime,
  setEnd,
  band: entryBand,
  removePlanned,
  // «Nell'Elenco» on a food voce (W-56, Q-263 (a))
  toLibrary: saveToLibrary,
  // «Ripeti» on an entry (PL-44)
  repeat: { read: readEntryRepeat, save: saveEntryRepeat, stop: stopEntryRepeat },
  // a day only its repeat fills, taken out of it (PL-44)
  skipRepeat,
  // «Annulla» of every write above (PAT-21, Q-544 (a))
  revert: revertChange,
  // a planned row's ring: its blocco logged in place (W-42)
  pick: logPick,
  // a finished session's set, changed on its cube (W-129 (23))
  serie: { change: changeGymSet, side: changeGymSide },
};
