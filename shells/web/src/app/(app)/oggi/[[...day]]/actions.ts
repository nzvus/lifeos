"use server";
/**
 * Oggi's writes as server actions (V-01): each a public endpoint — the session's owner, then the
 * act itself (`../day-acts.ts`: the arguments checked, core's verbs), the same one a device
 * runs. Each write answers its undo, the rows it wrote sealed (`_server/undo.ts`; Q-544 (a));
 * «Annulla» sends it back to `revertChange`, one action for every write.
 */
import { here } from "@/app/_server/place";
import { revertToken } from "@/app/_server/undo";
import type { Dock } from "@lifeos/core/account/dock";
import type { SaidDay } from "@lifeos/core/day";
import type { Status } from "@lifeos/core/entries";
import { logicalDay } from "@lifeos/core/engines/time";
import type { Shelved } from "@lifeos/core/food/to-library";
import type { Asked } from "@lifeos/core/sync/asked";
import type { Made, Picked, StepsAsk, Tap } from "@/features/add/things-view";
import * as acts from "../day-acts";
import * as ways from "../way-acts";
import type { Saved } from "../day-acts";

/** «Annulla» of any write here (PAT-21, Q-544 (a)): its rows as they were; false if not. */
export async function revertChange(token: string): Promise<boolean> {
  return revertToken(token);
}

export async function changeStatus(
  id: string,
  status: Status,
): Promise<{ was: Status; undo: string | null } | null> {
  return acts.changeStatus(await here(), id, status);
}

export async function swapTime(
  id: string,
): Promise<{ at: string; undo: string | null } | null> {
  return acts.swapTime(await here(), id);
}

export async function setServings(id: string, servings: string): Promise<Saved | null> {
  return acts.setServings(await here(), id, servings);
}

export async function setLineQuantity(
  id: string,
  lineId: string,
  quantity: number,
): Promise<Saved | null> {
  return acts.setLineQuantity(await here(), id, lineId, quantity);
}

export async function addLine(
  id: string,
  key: string,
  typed?: number,
  line?: string,
): Promise<Saved | null> {
  return acts.addLine(await here(), id, key, typed, line);
}

export async function removeLine(id: string, lineId: string): Promise<Saved | null> {
  return acts.removeLine(await here(), id, lineId);
}

export async function setLineBrand(
  id: string,
  lineId: string,
  key: string,
  format: string | null,
  /** Its preps (Q-332 (a)): the values as eaten after them; null keeps them as weighed. */
  preps: readonly string[] | null = null,
): Promise<Saved | null> {
  return acts.setLineBrand(await here(), id, lineId, key, format, preps);
}

/** A voce on another ricetta of its dish (Q-695 (a)). */
export async function setWay(id: string, wayId: string): Promise<Saved | null> {
  return ways.setWay(await here(), id, wayId);
}

export async function setTime(id: string, minute: number | null): Promise<Saved | null> {
  return acts.setTime(await here(), id, minute);
}

export async function entryBand(
  id: string,
  which: "time" | "start" | "end",
): Promise<number[] | null> {
  return acts.entryBand(await here(), id, which);
}

export async function setEnd(
  id: string,
  end: "start" | "end",
  minute: number,
): Promise<Saved | null> {
  return acts.setEnd(await here(), id, end, minute);
}

export async function removeEntry(id: string): Promise<Saved | null> {
  return acts.removeEntry(await here(), id);
}

export async function saveToLibrary(
  id: string,
  way?: boolean,
): Promise<acts.ShelfAnswer | null> {
  return acts.saveToLibrary(await here(), id, way);
}

export async function removePlanned(
  ids: string[],
): Promise<{ gone: string[]; undo: string | null }> {
  return acts.removePlanned(await here(), ids);
}

export async function sayDay(
  day: string,
  said: SaidDay,
  by?: Asked,
): Promise<Saved | null> {
  return acts.sayDay(await here(), day, said, by);
}

export async function addWater(
  day: string,
  ml: 250 | 500,
  tap?: Tap,
): Promise<Made | null> {
  return acts.addWater(await here(), day, ml, tap);
}

export async function setDrinkMl(
  id: string,
  ml: number,
): Promise<number | null | undefined> {
  return acts.setDrinkMl(await here(), id, ml);
}

export async function saveEntryNum(
  id: string,
  field: string,
  value: number | null,
): Promise<Saved | null> {
  return acts.saveEntryNum(await here(), id, field, value);
}

export async function saveEntryNote(id: string, note: string): Promise<Saved | null> {
  return acts.saveEntryNote(await here(), id, note);
}

export async function saveEntryChoice(
  id: string,
  field: string,
  value: string | boolean | null,
): Promise<Saved | null> {
  return acts.saveEntryChoice(await here(), id, field, value);
}

export async function logIntake(
  day: string,
  foodId: string,
  tap?: Tap,
): Promise<Made | null> {
  return acts.logIntake(await here(), day, foodId, tap);
}

export async function logPick(
  key: string,
  day: string,
  minute: number | null,
  block?: string,
  tap?: Tap,
): Promise<Picked> {
  return acts.logPick(await here(), key, day, minute, block, tap);
}

export async function makeEstimate(
  name: string,
  day: string,
  minute: number | null,
  tap?: Tap,
): Promise<Picked> {
  return acts.makeEstimate(await here(), name, day, minute, tap);
}

/**
 * A thing logged now, today, from a page with no day of its own (the Library's «Registra» on a
 * meal saved): the one verb (PAT-60, Q-178 (a)); «Annulla» is `revertChange` of its token.
 */
export async function logNow(key: string, tap?: Tap): Promise<Picked> {
  const at = await here();
  const day = logicalDay(at.now, await at.clock());
  return acts.logPick(at, key, day, null, undefined, tap);
}

export async function saveDockPins(dock: Dock): Promise<Dock> {
  return acts.saveDockPins(await here(), dock);
}

export async function logSteps(
  day: string,
  count: StepsAsk,
  tap?: Tap,
): Promise<{ id: string; undo: string | null; count: number } | null> {
  return acts.logSteps(await here(), day, count, tap);
}
