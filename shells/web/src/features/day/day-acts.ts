/**
 * What Oggi writes, as one object a page hands to the drawing (`oggi/day-drawn.tsx`): the day's
 * entries (`DayActions`), its water, dock, closing, ciclo and the add. The server's page fills it
 * with its actions (`oggi/day-page.tsx`), the device's with `device-acts.ts` (W-237, ADR-0070).
 */
import type { DaySaid } from "@lifeos/kit";
import type { Asked } from "@lifeos/core/sync/asked";
import type { AddPick } from "@/features/add/AddThings";
import type { Made, Tap } from "@/features/add/things-view";
import type { DockPrefs, DockSteps } from "./DayDock";
import type { DayActions } from "./DayView";
import type { Water } from "./WaterRow";

export type DayActs = DayActions & {
  setTime: NonNullable<DayActions["setTime"]>;
  band: NonNullable<DayActions["band"]>;
  addWater: (day: string, ml: 250 | 500, tap?: Tap) => Promise<Made | null>;
  setDrinkMl: Water["setMl"];
  logIntake: (day: string, foodId: string, tap?: Tap) => Promise<Made | null>;
  logSteps: DockSteps;
  saveDockPins: (dock: DockPrefs) => Promise<DockPrefs>;
  sayDay: (
    day: string,
    said: DaySaid,
    by: Asked,
  ) => Promise<{ undo: string | null } | null>;
  skipStep: (day: string, cycleId: string, skipped: boolean) => Promise<void>;
  startGym: (routineId: string) => Promise<void>;
  add: AddPick;
};
