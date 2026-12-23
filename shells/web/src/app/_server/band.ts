/**
 * What the band's run on the phone needs of the user (`features/band`, W-233): whose facts they
 * are and when their day starts. Only a request from a web view asks for it, so a page in a
 * browser costs no read and no byte more: Android's own name for a web view is «; wv» in the
 * agent. With both switches off (`writes.ts`) it is nobody's, but for the build that measures the
 * page (`KIT_GALLERY`, set by the CI's job alone, PAT-94): the row is checked before it is shown. A web view that is not the phone app has no hand (DT-67), and does nothing.
 */
import "server-only";
import { headers } from "next/headers";
import type { BandUser } from "@/features/band/here";
import { BAND_SHOWN, BAND_WRITES } from "@/features/band/writes";
import { putBand } from "@/app/(app)/band-actions";
import { ownerClock } from "./clock";
import { requireOwner } from "./owner";

export const inWebView = (agent: string | null) => /; wv\)/.test(agent ?? "");

export async function bandUser(): Promise<BandUser | null> {
  if (!BAND_SHOWN && !BAND_WRITES && process.env.KIT_GALLERY !== "true") return null;
  if (!inWebView((await headers()).get("user-agent"))) return null;
  const [owner, { clock }] = await Promise.all([requireOwner(), ownerClock()]);
  const { timeZone, boundaryMin } = clock;
  return { owner: owner.id, clock: { timeZone, boundaryMin }, send: putBand };
}
