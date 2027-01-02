/**
 * What a page may say of the changes made on the device: set aside (Q-683 (a)), or not sent when the
 * store itself cannot say it (ADR-0070, W-237): it does not open, the server takes nothing, or it is
 * gone. Loaded by the page's words alone
 * (`aside-said.ts`), where the switch is on or was just turned off: no other page weighs it.
 */
import { keptWrites } from "./kept-writes";
import { deviceState, heard } from "./start";
import type { FromWorker } from "./worker";

/**
 * How many changes the store had still to send when last heard: what a page may say of them when
 * the store does not open, or is gone (ADR-0070).
 */
export const WAITS = "lifeos.locale.waits";
export const waitsKept = () => Number(localStorage.getItem(WAITS));
/**
 * Keeps the count of one more word of the worker; answers how many are lost with the store: some
 * waited, and it loads as one never made (cleared by the phone, or by hand).
 */
export function keepWaits(m: FromWorker): number {
  if (!("state" in m) || m.state.at === "closed") return 0;
  const n = ("outbox" in m.state && m.state.outbox) || 0;
  const was = waitsKept();
  if (n) localStorage.setItem(WAITS, String(n));
  else if (was) localStorage.removeItem(WAITS);
  return m.state.at === "loading" && !n ? was : 0;
}

/** What to say, the switch on, of changes not sent: they wait here, or went with the store. */
export type Unsent = { at: "here" | "lost"; n: number };
let unsent: Unsent | null = null;
/** Whether they were said on this page: it says once that they wait. */
let unsentSaid = false;
function hearUnsent(m: FromWorker, lost: number) {
  if (lost) unsent = { at: "lost", n: lost };
  // the store does not open, or the server takes nothing: its own page shows the day without them
  const none =
    "failed" in m ||
    ("state" in m &&
      m.state.at === "stopped" &&
      (m.state.why === "invalid" || m.state.why === "conflict"));
  const n = waitsKept() + keptWrites().length;
  if (none && n && !unsentSaid) {
    unsentSaid = true;
    unsent = { at: "here", n };
  }
}
/** Given once, and only to a page somebody looks at. */
export function takeUnsent(): Unsent | null {
  if (document.visibilityState !== "visible") return null;
  const now = unsent;
  unsent = null;
  return now;
}

/** How many changes set aside (`device.ts`, Q-683 (a)) were already said on a page. */
const SAID = "lifeos.locale.aside";

/**
 * How many changes were set aside since it was last said, and from now on said: 0 while no one
 * looks at the page, so what happened then is told at the next look.
 */
export function asideToSay(): number {
  const word = deviceState().findLast((m) => "state" in m);
  if (!word || document.visibilityState !== "visible") return 0;
  const [n, said] = [word.state.aside ?? 0, Number(localStorage.getItem(SAID))];
  if (n !== said) localStorage.setItem(SAID, String(n));
  return Math.max(0, n - said);
}

const hear = (m: FromWorker) => hearUnsent(m, keepWaits(m));
// the words said before this was loaded
deviceState().forEach(hear);
heard(hear);
