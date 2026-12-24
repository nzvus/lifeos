/**
 * What Oggi writes, as one object a page hands to the drawing (`oggi/day-drawn.tsx`): the day's
 * entries (`DayActions`), its water, dock, closing, ciclo and the add. The server's page fills it
 * with its actions (`oggi/day-page.tsx`), the device's with `device-acts.ts` (W-237, ADR-0070).
 */
import type { AddPick } from "@/features/add/AddThings";
import type { Made, Tap } from "@/features/add/things-view";
import type { DockPrefs, DockSteps } from "./DayDock";
import type { DayActions } from "./DayView";
import type { DayClose } from "./DayClose";
import type { Water } from "./WaterRow";

type Closing = Parameters<Parameters<typeof DayClose>[0]["close"]>[0];

export type DayActs = DayActions & {
  setTime: NonNullable<DayActions["setTime"]>;
  band: NonNullable<DayActions["band"]>;
  addWater: (day: string, ml: 250 | 500, tap?: Tap) => Promise<Made | null>;
  setDrinkMl: Water["setMl"];
  logIntake: (day: string, foodId: string, tap?: Tap) => Promise<Made | null>;
  logSteps: DockSteps;
  saveDockPins: (dock: DockPrefs) => Promise<DockPrefs>;
  closeDay: (day: string, state: Closing) => Promise<boolean>;
  skipStep: (day: string, cycleId: string, skipped: boolean) => Promise<void>;
  startGym: (routineId: string) => Promise<void>;
  add: AddPick;
};
