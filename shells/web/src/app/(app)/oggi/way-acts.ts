/**
 * Another ricetta of its dish picked on a voce of the day (MOD-21, Q-695 (a)); run by whoever holds
 * the database, as Oggi's other writes (`day-acts.ts`). Its foods are that ricetta's as logged now;
 * its hour, state, porzioni and note stay.
 */
import { logicalDay } from "@lifeos/core/engines/time";
import { UUID } from "@lifeos/core/shapes";
import { pickWay } from "@lifeos/core/things/pick-way";
import type { Place, Saved } from "./day-acts";

export async function setWay(
  at: Place,
  id: string,
  wayId: string,
): Promise<Saved | null> {
  if (!UUID.test(id) || !UUID.test(wayId)) return null;
  const today = logicalDay(at.now, await at.clock());
  const { value, undo } = await at.keep(() => pickWay(at.db, at.owner, id, wayId, today));
  if (!value) return null;
  at.landed();
  return { undo };
}
