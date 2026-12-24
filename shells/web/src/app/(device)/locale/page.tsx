/**
 * Oggi as the device keeps it (ADR-0070, W-237 A2): a page made by the build, with nothing of
 * the user's in it and no session read. The service worker answers `/oggi` and `/oggi/<day>` with
 * it (`public/sw.js`, the switch's level «oggi»), and it draws the day the address names from the
 * device. The `lifeos-files` line is the list of the device's own files, for the service worker.
 */
import type { Metadata } from "next";
import { WATER_SAY } from "@/features/day/score";
import { DayHere } from "./day-here";

export const dynamic = "force-static";
export const metadata: Metadata = {
  other: { "lifeos-files": process.env.LIFEOS_DEVICE_FILES ?? "" },
};

export default function DevicePage() {
  return <DayHere say={WATER_SAY} />;
}
