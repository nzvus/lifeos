"use server";
/**
 * «Ripeti» on an entry of the day (PL-44) as server actions: each a public endpoint — the session's
 * owner, then the act itself (`../repeat-acts.ts`: the arguments checked, core's verb), the same one
 * a device runs. A write answers its undo, sealed (`_server/undo.ts`, PAT-21).
 */
import { here } from "@/app/_server/place";
import type { RepeatNow, RepeatWhen } from "@lifeos/core/plans/repeat";
import type { Asked } from "@lifeos/core/sync/asked";
import * as acts from "../repeat-acts";

export async function readEntryRepeat(id: string): Promise<RepeatNow | null> {
  return acts.entryRepeat(await here(), id);
}

export async function saveEntryRepeat(
  id: string,
  when: RepeatWhen,
  amounts: boolean,
  by: Asked,
): Promise<acts.RepeatSaved | null> {
  return acts.saveEntryRepeat(await here(), id, when, amounts, by);
}

export async function stopEntryRepeat(
  id: string,
  by: Asked,
): Promise<{ undo: string | null } | null> {
  return acts.stopEntryRepeat(await here(), id, by);
}

export async function skipRepeat(
  blockId: string,
  day: string,
  by: Asked,
): Promise<{ undo: string | null } | null> {
  return acts.skipRepeat(await here(), blockId, day, by);
}
