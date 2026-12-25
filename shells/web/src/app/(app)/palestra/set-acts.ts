/**
 * A saved set changed from Oggi (ACT-13, TR-13), one function for the server's actions
 * (`actions.ts`) and for the device's worker (`oggi/day-acts.ts`, ADR-0070, W-237): the arguments
 * checked here, then core's verbs, each scoped by the owner. No Next and no `server-only`.
 */
import {
  changeSet,
  changeSide,
  checkChange,
  type SetError,
  type SetInput,
} from "@lifeos/core/training";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { UUID } from "@lifeos/core/shapes";

/** What is wrong with a typed set, in words. */
export const SET_WORDS: Record<SetError, string> = {
  reps: "Le ripetizioni sono un numero intero.",
  loadKg: "Scrivi il carico in kg, per esempio 22,5.",
  rir: "Da 0 a 10.",
  durationS: "I secondi sono un numero intero.",
  empty: "Scrivi le ripetizioni (o i secondi).",
};
export const SET_GONE = "Questa serie non c’è più.";

type At = { db: Db; owner: Owner; landed: () => void };

/**
 * Changes a saved set's numbers, its times kept (ACT-13): the ones given, the others stay as
 * stored; the refusal in words, or null.
 */
export async function changeGymSet(
  at: At,
  entryId: string,
  position: number,
  input: Partial<SetInput>,
): Promise<string | null> {
  if (!UUID.test(entryId) || !Number.isInteger(position)) return SET_GONE;
  const typed = (["reps", "loadKg", "rir", "durationS"] as const).flatMap((k) =>
    input?.[k] === undefined ? [] : [[k, String(input[k])]],
  );
  const checked = checkChange({
    ...Object.fromEntries(typed),
    perDumbbell: input?.perDumbbell === true,
  });
  if (!checked.ok) return SET_WORDS[checked.error];
  if (!(await changeSet(at.db, at.owner, entryId, position, checked.set)))
    return SET_GONE;
  at.landed();
  return null;
}

/** One side of a pair's count, changed where it is (TR-13); false when it could not be. */
export async function changeGymSide(
  at: At,
  entryId: string,
  position: number,
  side: "left" | "right",
  count: number,
): Promise<boolean> {
  if (!UUID.test(entryId) || !Number.isInteger(position)) return false;
  if (side !== "left" && side !== "right") return false;
  if (typeof count !== "number") return false;
  const done = await changeSide(at.db, at.owner, entryId, position, side, count);
  if (done) at.landed();
  return done;
}
