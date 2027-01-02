/**
 * What a page says of the changes made on the device (ADR-0070), loaded by `AsideSaid.tsx` only
 * where the switch is on, or was just turned off: a change refused and set aside (Q-683 (a),
 * DT-66), when it happens or, with no page on screen then, at the next one; and with the switch
 * off, what became of the changes still to send, which are sent from here (`app/device/leave.ts`).
 */
import { onLeft, startLeaving, takeLeft } from "@lifeos/app/device/leave";
import { takeUndone, tapsOnNext } from "@lifeos/app/device/looks";
import { inTurn } from "@lifeos/app/device/notes";
import { heard, localLevel } from "@lifeos/app/device/start";
import { onUndone } from "@lifeos/app/device/undone";
import { asideToSay, takeUnsent } from "@lifeos/app/device/unsent";
import { common } from "@/i18n/common";
import { device } from "@/i18n/device";

/**
 * The switch's word out of the address, once read: a tab the phone closed and opens again on it
 * would turn the switch once more, days later.
 */
function wordRead() {
  const url = new URL(location.href);
  if (!url.searchParams.has("locale")) return;
  url.searchParams.delete("locale");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
}

const keptPage = () => !!document.querySelector("meta[name=lifeos-files]");

/**
 * Whether this is Oggi as the device keeps it, about to give its place to the server's page
 * (`via`): a word said on it would go with it.
 */
const giving = () =>
  navigator.onLine &&
  keptPage() &&
  /^\/oggi(\/\d[\d-]*)?$/.test(location.pathname) &&
  !new URLSearchParams(location.search).has("via");

/** From a page's load to its end; `again`: the server's page asked again, some went after it. */
export function saying(say: (text: string) => void, again: () => void): () => void {
  /** What was not sent, and what became of it once off: on a page that stays. */
  const told = () => {
    // a tap or a write that was not done (W-279): the words of a save that failed
    if (takeUndone()) say(common.dock.failed);
    const unsent = takeUnsent();
    if (unsent) say(device.unsent[unsent.at](unsent.n));
    const left = takeLeft();
    if (left) say(device.left[left.at](left.n));
    if (left?.sent) again();
  };
  let soon: ReturnType<typeof setTimeout> | undefined;
  const settled = (tries = 10) => {
    clearTimeout(soon);
    if (tries && giving()) soon = setTimeout(() => settled(tries - 1), 1000);
    else told();
  };
  const look = () => {
    const n = asideToSay();
    if (n) say(device.aside(n));
    settled();
  };
  const ends = [heard(look), onLeft(look), onUndone(look), startLeaving()];
  // today as the server draws it, in the place of the device's: what was tapped is done here
  if (localLevel() === "oggi" && location.pathname === "/oggi" && !keptPage())
    ends.push(tapsOnNext());
  // after a kill the page's storage is older than the disk: what was left is known only then
  inTurn(look);
  look();
  wordRead();
  document.addEventListener("visibilitychange", look);
  return () => {
    clearTimeout(soon);
    ends.forEach((end) => end());
    document.removeEventListener("visibilitychange", look);
  };
}
