"use client";
/**
 * Where Oggi's water box comes from (DT-60; change `2026-12-18-acqua-local`, slice 8, Q-585 (a),
 * Q-588 (a)): with this browser's switch off, the server's page, as before; on, the device's box
 * and writes (`water-local.ts`), the server's page refreshed after the sync. One hook for the box
 * (`WaterRow`) and the dock's two glasses.
 */
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { WaterSay } from "@lifeos/app/day/water";
import { deviceOn, startDevice } from "@lifeos/app/device/start";
import { acts, subscribe, viewOf, watch } from "./water-local";

const deaf = () => () => {};

/**
 * The device's box and writes for the day, once it answered for it; null: the server's. `say`:
 * the box's words — the box itself watches the day; the dock, on the same page, only follows.
 */
export function useWaterHere(day: string, say?: WaterSay) {
  const [on, setOn] = useState(false);
  const router = useRouter();
  useEffect(() => {
    // a child's effect runs before the layout's `DeviceStart`: started here too (once)
    startDevice();
    setOn(deviceOn());
  }, []);
  useEffect(
    () => (on && say ? watch(day, say, () => router.refresh()) : undefined),
    [on, day, say, router],
  );
  const view = useSyncExternalStore(
    on ? subscribe : deaf,
    () => (on ? viewOf(day) : null),
    () => null,
  );
  return view ? { view, acts: acts(day) } : null;
}
