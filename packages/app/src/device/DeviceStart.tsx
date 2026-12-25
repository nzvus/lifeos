"use client";
/**
 * Starts the device's worker when the switch is on (`start.ts`, Q-585 (a)), and at its second
 * level keeps the app on the device (`shell.ts`, W-237 A2); draws nothing.
 * Mounted once in the signed-in layout.
 */
import { useEffect } from "react";
import { tendShell } from "./shell";
import { startDevice } from "./start";

export function DeviceStart() {
  useEffect(() => {
    startDevice();
    // no service worker here, or no network to fetch it: the next page load asks again
    tendShell().catch(() => {});
  }, []);
  return null;
}
