"use server";
/**
 * The band's facts from the phone app, written (W-233, BD-44; `band-acts.ts`, which checks each one
 * against the session's owner). Behind the switch: off, it answers before the session is read.
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import type { Sent } from "@/features/band/run";
import { BAND_WRITES } from "@/features/band/writes";
import type { Fact } from "@lifeos/core/band";
import * as acts from "./band-acts";

export async function putBand(facts: Fact[]): Promise<Sent> {
  if (!BAND_WRITES) return { is: "off" };
  const owner = await requireOwner();
  const landed = () => revalidatePath("/", "layout");
  return acts.putBand({ db: await getDb(), owner, now: new Date(), landed }, facts);
}
