"use client";
/**
 * Starts the device's worker when the switch is on (`start.ts`, Q-585 (a)); draws nothing.
 * Mounted once in the signed-in layout.
 */
import { useEffect } from "react";
import { startDevice } from "./start";

export function DeviceStart() {
  useEffect(() => startDevice(), []);
  return null;
}
