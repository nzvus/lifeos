"use server";
/**
 * The band's facts from the phone app, written (W-233, BD-44; `putBand`, which checks each one
 * against the session's owner). Behind the switch: off, it answers before the session is read.
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import type { Sent } from "@/features/band/run";
import { BAND_WRITES } from "@/features/band/writes";
import type { Fact } from "@lifeos/core/band";
import { putBandVerb } from "@lifeos/core/band/write";
import { call } from "@lifeos/core/verbs/door";

export async function putBand(facts: Fact[]): Promise<Sent> {
  if (!BAND_WRITES) return { is: "off" };
  const owner = await requireOwner();
  const put = await call(await getDb(), owner, putBandVerb, { facts, now: new Date() });
  if (!put.ok) return { is: "refused", id: put.id };
  // the page open now is sent again only when a row changed
  if (put.added + put.changed + put.binned > 0) revalidatePath("/", "layout");
  return { is: "ok", ...(put.behind.length ? { behind: put.behind } : {}) };
}
