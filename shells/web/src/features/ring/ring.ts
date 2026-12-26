/**
 * When the phone rings for a pausa (W-281, DT-67). The gym keeps the running pausa's end and its
 * page in the cache for the service worker (`training/pausa-push.ts`); the same note is read here
 * as the page hides or the address changes. On the gym's page the page beeps by itself, so no
 * ring; anywhere else, or with the screen off, the phone's.
 */
import type { RingHand } from "@lifeos/app/device/ring";

type Note = { endAt: number | null; url: string };

/** The gym writes its note a moment after what changed it, also as it is left: looked at again. */
const AGAIN_MS = [300, 1500];

/** What the phone was last told: a ring, none (null), or nothing known since this page's load. */
let told: string | null | undefined;
let looks = 0;
let again: ReturnType<typeof setTimeout>[] = [];
let hears = false;
let asked = false;

/** The gym's note; null: none; undefined: it cannot be read, so nothing is known. */
async function note(): Promise<Note | null | undefined> {
  try {
    const kept = await caches.match("/__pausa-state", { cacheName: "pausa" });
    return kept ? ((await kept.json()) as Note) : null;
  } catch {
    return undefined;
  }
}

/** Tells the phone, unless it was the last thing told; not taken, it is told again next time. */
async function tell(what: string | null, call: () => Promise<{ ok: boolean }>) {
  if (told === what) return;
  told = what;
  try {
    if ((await call()).ok) return;
  } catch {
    // as an answer that says no
  }
  if (told === what) told = undefined;
}

async function once(hand: RingHand) {
  const mine = ++looks;
  const now = await note();
  if (now === undefined || mine !== looks) return; // a later look knows better
  const ring = now?.endAt ? { endAt: now.endAt, url: now.url } : null;
  const runs = ring !== null && ring.endAt > Date.now();
  const here = document.visibilityState === "visible" && location.pathname === now?.url;
  const what = ring && `${ring.endAt} ${ring.url}`;
  // not waited for: the phone does its calls in their order
  if (runs && !here) void tell(what, () => hand.at(ring));
  // its end just came: a cancel would take away the very ring it asked for
  else if (here || told !== what) void tell(null, () => hand.cancel());
  if (runs && here && !asked) {
    asked = true;
    document.removeEventListener("pointerup", tapped, true);
    hand.allow().catch(() => {}); // no answer: asked at the next page load
  }
}

let tapped = () => {};

/** Looks at the note now, with no timer before it (a hidden page may be stopped), then again. */
export function look(hand: RingHand): void {
  if (!hears) {
    hears = true;
    // for the page's whole life, whatever layout is on screen
    document.addEventListener("visibilitychange", () => look(hand));
    // a pausa starts at a tap, and says nothing: looked at until Android's question is asked
    tapped = () => look(hand);
    document.addEventListener("pointerup", tapped, true);
  }
  void once(hand);
  again.forEach(clearTimeout);
  again = AGAIN_MS.map((ms) => setTimeout(() => void once(hand), ms));
}
