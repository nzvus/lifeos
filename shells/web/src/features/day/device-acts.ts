/**
 * What Oggi writes when the device draws it (ADR-0070, W-237 A3), under `DayActs`' names: each asked
 * of the worker (`askAct`), which runs the server's own function on the device's rows and sends
 * them after. The page draws the day again after each answer (`locale/day-here.tsx`).
 *
 * A write the worker did not take (ended, not loaded yet, thrown) answers as the server's action
 * does when it saves nothing, so the page says «not saved»; an add throws, as one whose answer was
 * lost: tapped again it goes with the same id, and is stored once (`one-add.ts`). The dock's pins and
 * a skip, whose actions have no such answer, throw. An «Annulla» not taken throws too, as one lost on its way to the
 * server: it is offered again (`kit/keys.ts`). A server's «Annulla» token is not the device's: false.
 * How an entry repeats, not read, throws too: null would say that it does not (PL-44).
 * A session is not started here: it is trained on the gym's page, the server's, so with the network
 * up the page asks the server (`locale/start-here.ts`) and with none the add does not offer it.
 * `startGym` is Corpo's, a day the device does not draw.
 */
import { askAct } from "@lifeos/app/device/start";
import { DEVICE_TOKEN } from "@lifeos/app/device/token";
import { common } from "@/i18n/common";
import type { DayActs } from "./day-acts";

/** An act's answer; `not` (made on demand) when the worker did not take it. */
async function run<T>(name: string, args: unknown[], not: () => T): Promise<T> {
  const a = await askAct({ name, args, now: new Date().toISOString() });
  return "value" in a ? (a.value as T) : not();
}
const none = () => null;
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
type Day = Required<DayActs>;
type Add = Required<DayActs["add"]>;
type SetActs = Day["serie"];
type Repeat = NonNullable<Day["repeat"]>;

const pick = as<Day["pick"]>("logPick", lost);
const revert = async (token: string) =>
  token.startsWith(DEVICE_TOKEN) && (await run<boolean>("revert", [token], lost));

export const deviceActs: DayActs = {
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
  setWay: as<Day["setWay"]>("setWay", none),
  setServings: as<Day["setServings"]>("setServings", none),
  setTime: as<Day["setTime"]>("setTime", none),
  setEnd: as<Day["setEnd"]>("setEnd", none),
  band: as<Day["band"]>("entryBand", none),
  removePlanned: as<Day["removePlanned"]>("removePlanned", () => ({
    gone: [],
    undo: null,
  })),
  toLibrary: as<Day["toLibrary"]>("saveToLibrary", none),
  repeat: {
    read: as<Repeat["read"]>("readEntryRepeat", lost),
    save: as<Repeat["save"]>("saveEntryRepeat", none),
    stop: as<Repeat["stop"]>("stopEntryRepeat", none),
  },
  skipRepeat: as<Day["skipRepeat"]>("skipRepeat", none),
  revert,
  pick,
  serie: {
    change: as<SetActs["change"]>("changeGymSet", () => common.dock.failed),
    side: as<SetActs["side"]>("changeGymSide", () => false),
  },
  addWater: as<Day["addWater"]>("addWater", lost),
  setDrinkMl: as<Day["setDrinkMl"]>("setDrinkMl", () => undefined),
  logIntake: as<Day["logIntake"]>("logIntake", lost),
  logSteps: as<Day["logSteps"]>("logSteps", lost),
  saveDockPins: as<Day["saveDockPins"]>("saveDockPins", lost),
  sayDay: as<Day["sayDay"]>("sayDay", none),
  skipStep: as<Day["skipStep"]>("skipStep", lost),
  startGym: async () => lost(),
  add: {
    pick,
    revert,
    make: as<Add["make"]>("makeEstimate", lost),
  },
};
