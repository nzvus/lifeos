/**
 * The switch Q-585 (a) names, and the worker's start (DT-60; change `2026-12-18-acqua-local`,
 * slice 7): off unless this browser was turned on by the link `?locale=si` (kept in its
 * `localStorage`; `?locale=no` turns it off), so the computer and every other browser stay as
 * today. On: the device's worker starts once per page load, hears «show» when the page is shown
 * again, and its last word is `deviceState()` — nothing on a screen reads it yet (slice 8).
 */
import type { DeviceState } from "./device";
import type { FromWorker } from "./worker";

const KEY = "lifeos.locale";
let worker: Worker | null = null;
let last: FromWorker[] = [];

/** The worker's words since it started (its open, then its states), for a screen and a check. */
export const deviceState = (): readonly FromWorker[] => last;

/** Whether this browser holds his data (the switch). */
export function localOn(): boolean {
  const q = new URLSearchParams(location.search).get("locale");
  if (q === "si") localStorage.setItem(KEY, "on");
  if (q === "no") localStorage.removeItem(KEY);
  return localStorage.getItem(KEY) === "on";
}

/** The worker's address, built apart from the pages (`scripts/device-worker.mjs`, Q-595 (a)). */
const WORKER = process.env.LIFEOS_DEVICE_WORKER;

export function startDevice(): void {
  if (worker || !WORKER || !localOn()) return;
  worker = new Worker(/* turbopackIgnore: true */ WORKER, { type: "module" });
  last = [];
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    last = [...last.slice(-19), e.data];
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") worker?.postMessage("show");
  });
  // a worker cannot ask it (ADR-0069): the page asks once that the browser keep the store
  void navigator.storage?.persist?.();
}

export type { DeviceState };
