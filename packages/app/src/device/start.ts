/**
 * The switch Q-585 (a) names, and the worker's start (DT-60; change `2026-12-18-acqua-local`,
 * slice 7): off unless this browser was turned on by the link `?locale=si` (kept in its
 * `localStorage`; `?locale=no` turns it off), so the computer and every other browser stay as
 * today. On: the device's worker starts once per page load, hears «show» when the page is shown
 * again, and its last word is `deviceState()`. Slice 8: the page asks it (`ask`, `asks.ts`) and
 * hears each word (`heard`): Oggi's water box is drawn from it (`features/day/water-here.ts`).
 */
import type { Answered, Ask } from "./asks";
import type { DeviceState } from "./device";
import type { FromWorker, ToWorker } from "./worker";

const KEY = "lifeos.locale";
let worker: Worker | null = null;
let last: FromWorker[] = [];
let asked = 0;
const waiting = new Map<number, (a: Answered) => void>();
const ears = new Set<(m: FromWorker) => void>();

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

/** Whether this page's worker runs (the switch on, the worker built). */
export const deviceOn = () => worker !== null;

/** An ask to the worker; `off` when none runs. */
export function ask(req: Ask): Promise<Answered> {
  if (!worker) return Promise.resolve({ off: true });
  const n = ++asked;
  return new Promise((done) => {
    waiting.set(n, done);
    worker!.postMessage({ ask: n, req } satisfies ToWorker);
  });
}

/** Each word the worker says from now on; answers the way to stop hearing. */
export function heard(ear: (m: FromWorker) => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

export function startDevice(): void {
  if (worker || !WORKER || !localOn()) return;
  worker = new Worker(/* turbopackIgnore: true */ WORKER, { type: "module" });
  last = [];
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if ("answer" in m) {
      waiting.get(m.answer)?.(m.value);
      waiting.delete(m.answer);
      return;
    }
    last = [...last.slice(-19), m];
    ears.forEach((ear) => ear(m));
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible")
      worker?.postMessage("show" satisfies ToWorker);
  });
  // a worker cannot ask it (ADR-0069): the page asks once that the browser keep the store
  void navigator.storage?.persist?.();
}

export type { DeviceState };
