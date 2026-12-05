/**
 * What the day's voci do in place (`DayView` `actions`): the server actions a box calls — its
 * status, time, a span's ends (Q-387 (a)), numbers, yes/no and choices (Q-386 (a)), nota (Q-387 (a)), lines, brands — in one object.
 */
import {
  changeStatus,
  swapTime,
  removeEntry,
  setLineQuantity,
  setVoceNum,
  setVoceChoice,
  setVoceNote,
  addLine,
  removeLine,
  restoreLine,
  setLineBrand,
  putLineBrand,
  setServings,
  setTime,
  setEnd,
  bringBack,
  removePlanned,
  bringBackAll,
} from "./[[...day]]/actions";

export const dayActions = {
  changeStatus,
  swapTime,
  removeEntry,
  setLineQuantity,
  setVoceNum,
  setVoceChoice,
  setVoceNote,
  addLine,
  removeLine,
  restoreLine,
  setLineBrand,
  putLineBrand,
  setServings,
  setTime,
  setEnd,
  bringBack,
  removePlanned,
  bringBackAll,
};
