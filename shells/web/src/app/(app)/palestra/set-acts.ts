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
import { ORDER } from "@lifeos/core/training/order";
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

/** Does it name a set: its exercise, its place, its own id when said? */
export const isPlace = (entryId: string, position: number, id?: string) =>
  UUID.test(entryId) && Number.isInteger(position) && (id === undefined || UUID.test(id));

/** A phone's place for its write, as it arrives: none when it is not one. */
export const orderOf = (v: unknown) =>
  typeof v === "string" && ORDER.test(v) ? v : undefined;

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
  /** The set's own, when the screen knows it: never another's in its place. */
  id?: string,
  order?: string,
): Promise<string | null> {
  if (!isPlace(entryId, position, id)) return SET_GONE;
  const typed = (["reps", "loadKg", "rir", "durationS"] as const).flatMap((k) =>
    input?.[k] === undefined ? [] : [[k, String(input[k])]],
  );
  const checked = checkChange({
    ...Object.fromEntries(typed),
    perDumbbell: input?.perDumbbell === true,
  });
  if (!checked.ok) return SET_WORDS[checked.error];
  const n = orderOf(order);
  if (!(await changeSet(at.db, at.owner, entryId, position, checked.set, id, n)))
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
  id?: string,
  order?: string,
): Promise<boolean> {
  if (!isPlace(entryId, position, id)) return false;
  if (side !== "left" && side !== "right") return false;
  if (typeof count !== "number") return false;
  const n = orderOf(order);
  const done = await changeSide(at.db, at.owner, entryId, position, side, count, id, n);
  if (done) at.landed();
  return done;
}
