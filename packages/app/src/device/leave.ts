/**
 * The switch turned off with changes still to send (`?locale=no`, `start.ts`; ADR-0070): while the
 * mark `LEAVING` stands, each load of a signed-in page starts the device's worker for one job, to
 * send the outbox. The level is off meanwhile: the pages are the server's, and `start.ts` knows no
 * worker. The mark goes only when the server has answered and nothing waits any more; at anything
 * else (no network, nobody signed in or another, a refusal, the store held, the page closed) it
 * stays with the rows, the worker tries again by itself while the page is open, and the next page
 * load does. Nothing here removes the store or a row of it.
 */
import { BEGUN_MS, LEAVE, STORE } from "./hold";
import { installed, isLeaving, LEAVING, localLevel, WORKER } from "./start";
import { keepWaits, WAITS, waitsKept } from "./unsent";
import type { FromWorker, ToWorker } from "./worker";

/**
 * What there is to say of it: nothing waits (`done`), `n` wait, `n` were not accepted and stay on
 * this device, `n` went with the store (`lost`); `sent`: some went just now, so the server's page on screen may lack them.
 */
export type Left = { at: "done" | "waits" | "kept" | "lost"; n: number; sent: boolean };

let word: Left | null = null;
const ears = new Set<() => void>();
function say(next: Left) {
  word = next;
  ears.forEach((ear) => ear());
}
/** The word not said yet, given once and only to a page somebody looks at. */
export function takeLeft(): Left | null {
  if (document.visibilityState !== "visible") return null;
  const now = word;
  word = null;
  return now;
}
/** Told when there is a word; answers the way to stop. */
export function onLeft(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

/** Whether a store was ever made here: told without opening it (the engine is megabytes). */
const anyStore = async () => {
  try {
    await (await navigator.storage.getDirectory()).getDirectoryHandle(STORE);
    return true;
  } catch (e) {
    return (e as Error)?.name !== "NotFoundError";
  }
};

/** Once a load of a signed-in page: what waits is sent, if the mark stands. Answers its end. */
export function startLeaving(): () => void {
  // the address's word is read first; turned on again, the device sends by itself
  const from = WORKER;
  if (localLevel() || installed() || !from || !isLeaving()) return () => {};
  let worker: Worker | null = null;
  let ended = false;
  let begins: ReturnType<typeof setTimeout> | undefined;
  let [sending, sent, told] = [false, false, false];
  const shown = () => {
    if (document.visibilityState === "visible")
      worker?.postMessage("show" satisfies ToWorker);
  };
  const end = () => {
    ended = true;
    clearTimeout(begins);
    worker?.terminate();
    worker = null;
    document.removeEventListener("visibilitychange", shown);
  };
  const done = (aside = 0) => {
    end();
    localStorage.removeItem(LEAVING);
    say({ at: aside ? "kept" : "done", n: aside, sent });
  };
  /** No store, or one never loaded: nothing waits, or what waited went with it. */
  const none = () => {
    const n = waitsKept();
    localStorage.removeItem(WAITS);
    if (!n) return done();
    end();
    localStorage.removeItem(LEAVING);
    say({ at: "lost", n, sent: false });
  };
  const once = (at: Left["at"], n: number) => {
    if (!told) say({ at, n, sent: false });
    told = true;
  };
  const hear = (m: FromWorker) => {
    if (ended) return;
    if ("begun" in m) return clearTimeout(begins);
    // held by another tab, or not opening: they stay, and the next page load tries again
    if ("failed" in m && waitsKept()) once("waits", waitsKept());
    if ("failed" in m || "off" in m) return end();
    if ("empty" in m) return none();
    keepWaits(m);
    if (!("state" in m)) return;
    const { state } = m;
    const n = "outbox" in state ? state.outbox : 0;
    // the store's own first word is «synced» too, before it asked the server
    if (state.at === "synced" && sending && !n) return done(state.aside);
    sending = state.at === "syncing";
    if (n) sent = true;
    if (n && state.at === "waiting") once("waits", n);
    // nobody signed in, or another: nothing to say to them
    if (n && state.at === "stopped" && /invalid|conflict/.test(state.why))
      once("kept", n);
  };
  void anyStore().then((any) => {
    if (ended) return;
    if (!any) return none();
    const begin = () => {
      worker?.terminate();
      worker = new Worker(/* turbopackIgnore: true */ from, {
        type: "module",
        name: LEAVE,
      });
      worker.onmessage = (e: MessageEvent<FromWorker>) => hear(e.data);
      begins = setTimeout(begin, BEGUN_MS);
    };
    begin();
    document.addEventListener("visibilitychange", shown);
  });
  return end;
}
