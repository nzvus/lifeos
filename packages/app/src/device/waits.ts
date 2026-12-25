/**
 * How many changes made on this device still wait to be sent (ADR-0070, W-237), for the sign on
 * Oggi's head: only what is left after a send had its chance, told from the worker's own words
 * (`device.ts` `DeviceState`). A tick with the network up is sent at once and never counted, so
 * the sign does not flicker; once counted it stays while the send is tried again, till it lands.
 * What the server refused and set aside (Q-683 (a)) no longer waits: a toast says it.
 */
import type { DeviceState } from "./device";
import { deviceState, heard } from "./start";
import type { FromWorker } from "./worker";

/** A send with no answer for this long had its chance: the network is there and says nothing. */
export const LATE_MS = 5_000;

/** The count after one more word of the worker. */
export function waitsAfter(was: number, m: FromWorker): number {
  // the worker ended: the server draws the day
  if ("failed" in m || "off" in m) return 0;
  if (!("state" in m)) return was;
  const s: DeviceState = m.state;
  if (s.at === "waiting" || s.at === "stopped") return s.outbox;
  // being sent, or just opened with some to send: what was said stands till it ends
  if (s.at === "syncing" || s.at === "synced") return s.outbox === 0 ? 0 : was;
  return 0;
}

let count = 0;
let late: ReturnType<typeof setTimeout> | undefined;
const ears = new Set<() => void>();

function put(n: number) {
  if (n === count) return;
  count = n;
  ears.forEach((ear) => ear());
}
function hear(m: FromWorker) {
  if ("state" in m || "failed" in m || "off" in m) clearTimeout(late);
  put(waitsAfter(count, m));
  if ("state" in m && m.state.at === "syncing" && m.state.outbox > 0) {
    const { outbox } = m.state;
    late = setTimeout(() => put(outbox), LATE_MS);
  }
}
// the words said before this page asked (come by a move, the worker already runs)
deviceState().forEach(hear);
heard(hear);

/** How many wait now. */
export const waitsNow = (): number => count;
/** Told when it changes; answers the way to stop. */
export function onWaits(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}
