/**
 * What Oggi writes when the device draws it (W-237; ADR-0070). For now every write answers «not
 * saved», as each says it to its box: never a wait, never a write on the server that the device
 * does not know of. The water's box and the dock's two glasses write on the device already
 * (`water-here.ts`). A3 puts the device's own verbs here, under the same names.
 */
import { common } from "@/i18n/common";
import type { DayActs } from "./day-acts";

const no = async () => null;
const refused = async () => ({ refused: "device" });

export const deviceActs: DayActs = {
  changeStatus: no,
  swapTime: no,
  removeEntry: no,
  setLineQuantity: no,
  saveEntryNum: no,
  saveEntryChoice: no,
  saveEntryNote: no,
  addLine: no,
  removeLine: no,
  setLineBrand: no,
  setServings: no,
  setTime: no,
  setEnd: no,
  band: no,
  removePlanned: async () => ({ gone: [], undo: null }),
  toLibrary: no,
  revert: async () => false,
  pick: refused,
  serie: { change: async () => common.dock.failed, side: async () => false },
  addWater: no,
  setDrinkMl: async () => undefined,
  logIntake: no,
  logSteps: no,
  // the dock says «not saved» when this one throws
  saveDockPins: () => Promise.reject(new Error("not saved on the device")),
  closeDay: async () => false,
  skipStep: async () => {},
  startGym: async () => {},
  add: {
    pick: refused,
    revert: async () => false,
    make: refused,
    start: async () => common.dock.failed,
  },
};
