/**
 * Oggi's actions run on the device (ADR-0070, W-237 A3): the names of `oggi/day-actions.ts`, and the
 * dock's, the water's, the add's and the day's own, each asked of the worker (`askAct`), which runs
 * the server's own function on the device's rows and sends them after. The page takes these in
 * place of the server's while the device holds the day; `onActed` tells it a write landed, to draw
 * the day again.
 *
 * A write the worker did not take (ended, not loaded yet, thrown) answers as the server's action
 * does when it saves nothing (`NOT`), so the page says «not saved»; the dock's pins and a skip,
 * whose actions have no such answer, throw. A server's «Annulla» token is not the device's: false.
 */
import { askAct } from "@lifeos/app/device/start";
import { DEVICE_TOKEN } from "@lifeos/app/device/token";
import type { Closure } from "@lifeos/core/day";
import type { Dock } from "@lifeos/core/account/dock-row";
import type { Made, Picked } from "@/features/add/things-view";
import type { DayActions } from "./DayView";

const ears = new Set<() => void>();
/** Told after each write that landed on the device; answers the way to stop hearing. */
export function onActed(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

/** An act's answer; `not` (made on demand) when the worker did not take it. */
async function run<T>(name: string, args: unknown[], not: () => T): Promise<T> {
  const a = await askAct({ name, args, now: new Date().toISOString() });
  if (!("value" in a)) return not();
  if (a.wrote) ears.forEach((ear) => ear());
  return a.value as T;
}
const none = () => null;
const refused = (): Picked => ({ refused: "unsaved" });
const lost = (): never => {
  throw new Error("not saved on the device");
};

/** An action of the page by the act that does it: the same arguments, the same answer. */
const as =
  <F extends (...args: never[]) => Promise<unknown>>(
    name: string,
    not: () => Awaited<ReturnType<F>>,
  ) =>
  (...args: Parameters<F>) =>
    run(name, args, not) as ReturnType<F>;
type Day = Required<DayActions>;

export const deviceActs = {
  changeStatus: as<Day["changeStatus"]>("changeStatus", none),
  swapTime: as<Day["swapTime"]>("swapTime", none),
  removeEntry: as<Day["removeEntry"]>("removeEntry", none),
  setLineQuantity: as<Day["setLineQuantity"]>("setLineQuantity", none),
  saveEntryNum: as<Day["saveEntryNum"]>("saveEntryNum", none),
  saveEntryChoice: as<Day["saveEntryChoice"]>("saveEntryChoice", none),
  saveEntryNote: as<Day["saveEntryNote"]>("saveEntryNote", none),
  addLine: as<Day["addLine"]>("addLine", none),
  removeLine: as<Day["removeLine"]>("removeLine", none),
  setLineBrand: as<Day["setLineBrand"]>("setLineBrand", none),
  setServings: as<Day["setServings"]>("setServings", none),
  setTime: as<Day["setTime"]>("setTime", none),
  setEnd: as<Day["setEnd"]>("setEnd", none),
  band: as<Day["band"]>("entryBand", none),
  removePlanned: as<Day["removePlanned"]>("removePlanned", () => ({
    gone: [],
    undo: null,
  })),
  toLibrary: as<Day["toLibrary"]>("saveToLibrary", none),
  revert: async (token: string) =>
    token.startsWith(DEVICE_TOKEN) && (await run("revert", [token], () => false)),
  pick: as<Day["pick"]>("logPick", refused),
  // the gym's two run on the device with the gym (its files are not Oggi's): not saved
  serie: { change: async () => null, side: async () => false },
  // the add
  make: as<(name: string, day: string, minute: number | null) => Promise<Picked>>(
    "makeEstimate",
    refused,
  ),
  // the dock and the water
  addWater: as<(day: string, ml: 250 | 500) => Promise<Made | null>>("addWater", none),
  setDrinkMl: as<(id: string, ml: number) => Promise<number | null | undefined>>(
    "setDrinkMl",
    () => undefined,
  ),
  logIntake: as<(day: string, foodId: string) => Promise<Made | null>>("logIntake", none),
  logSteps: as<(day: string, total: number) => Promise<Made | null>>("logSteps", none),
  saveDockPins: as<(dock: Dock) => Promise<Dock>>("saveDockPins", lost),
  // the day
  closeDay: as<(day: string, state: Closure | null) => Promise<boolean>>(
    "closeDay",
    () => false,
  ),
  skipStep: as<(day: string, cycleId: string, skipped: boolean) => Promise<void>>(
    "skipStep",
    lost,
  ),
};
