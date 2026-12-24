/**
 * The band's facts from the phone app into the user's rows (W-233, BD-44), run by whoever holds the
 * database, as Oggi's writes (`oggi/day-acts.ts`): the server's action (`band-actions.ts`), and the
 * device's worker where the device draws Oggi (`(device)/locale/band-here.tsx`, W-237): there they
 * are in the outbox, sent as any write, with no network too. The verb checks each fact.
 */
import type { Sent } from "@/features/band/run";
import { BAND_WRITES } from "@/features/band/writes";
import type { Fact } from "@lifeos/core/band";
import { putBandVerb } from "@lifeos/core/band/write";
import type { DayClock } from "@lifeos/core/engines/time";
import { call } from "@lifeos/core/verbs/door";
import type { Place } from "./oggi/day-acts";

export async function putBand(
  at: Pick<Place, "db" | "owner" | "now" | "landed">,
  facts: Fact[],
): Promise<Sent> {
  if (!BAND_WRITES) return { is: "off" };
  const put = await call(at.db, at.owner, putBandVerb, { facts, now: at.now });
  if (!put.ok) return { is: "refused", id: put.id };
  // the page open now is drawn again only when a row changed
  if (put.added + put.changed + put.binned > 0) at.landed();
  return { is: "ok", ...(put.behind.length ? { behind: put.behind } : {}) };
}

/** Whose rows the device holds and when their day starts (the server's: `_server/band.ts`). */
export async function bandUser(
  at: Pick<Place, "owner" | "clock">,
): Promise<{ owner: string; clock: DayClock }> {
  const { timeZone, boundaryMin } = await at.clock();
  return { owner: at.owner.id, clock: { timeZone, boundaryMin } };
}

/** The two, by the names the device's page asks them (`@lifeos/app/device/acts`). */
export const BAND_ACTS = { putBand, bandUser };
