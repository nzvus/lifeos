"use client";
/**
 * Starts the device's worker when the switch is on (`start.ts`, Q-585 (a)), and at its second
 * level keeps the app on the device (`tend.ts`, W-237 A2); draws nothing.
 * Mounted once in the signed-in layout.
 */
import { useEffect } from "react";
import { shellHere } from "./shell";
import { localLevel, startDevice } from "./start";

export function DeviceStart() {
  useEffect(() => {
    // read now: the switch's word leaves the address soon after (`aside-said.ts`)
    const turned = new URLSearchParams(location.search).has("locale");
    startDevice();
    const level = localLevel();
    // no service worker here, or no network to fetch it: the next page load asks again
    if (turned || level === "oggi" || shellHere())
      import("./tend").then((m) => m.tendShell(level, turned)).catch(() => {});
  }, []);
  return null;
}
