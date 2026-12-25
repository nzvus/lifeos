/**
 * Which worker holds the device's store (DT-60, ADR-0069: OPFS's sync handles are exclusive; change
 * `2026-12-18-acqua-local`, slice 9 «Seen on the way»): the newest page's. A worker takes the
 * origin's lock `STORE_LOCK` by stealing it, so a worker already holding it — an older tab, or a
 * tab of the build before a deploy — hears it lost (`lost`), closes its store and tells its page
 * it is off; the new one opens the store only once its files are free (`free`, the state file's
 * handle taken and given back: PGlite closes it last), or gives up after `limitMs` — a holder
 * with no lock of its own (a worker built before this file) never lets go.
 * Framework-free and Node-free: the worker passes the browser's lock manager and its probe, a test
 * passes Node's (`hold.test.ts`).
 */

/** The store's folder on the origin's private files. */
export const STORE = "lifeos";
/** The name of a worker begun only to send what waits (`leave.ts`). */
export const LEAVE = "leave";
/**
 * A worker that has not said it runs by then never will: its script asked for while the browser
 * changes the service worker does not come, and no error is told (seen in Chrome, 25 Dec).
 */
export const BEGUN_MS = 8_000;
/** The lock's name, one per origin: every tab's worker asks for it. */
export const STORE_LOCK = "lifeos.store";

/** The store held: `release` gives the lock back (no `lost` is told then). */
export type Held = { ok: true; release: () => void } | { ok: false; why: string };

type Options = {
  /** The origin's lock manager; none (an old browser): the probe alone. */
  locks?: Pick<LockManager, "request">;
  /** Whether the store's files are free now; an error's message is the give-up's reason. */
  free: () => Promise<true | string>;
  /** Told once when a newer worker took the lock. */
  lost: () => void;
  /** How long to wait for an older holder to let go. */
  limitMs?: number;
  stepMs?: number;
  wait?: (ms: number) => Promise<void>;
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The lock taken (stolen from any holder), then the files waited for. */
export async function holdStore({
  locks,
  free,
  lost,
  limitMs = 10_000,
  stepMs = 100,
  wait = sleep,
}: Options): Promise<Held> {
  let release = () => {};
  if (locks) {
    let mine = false;
    await new Promise<void>((granted) => {
      locks
        .request(STORE_LOCK, { steal: true }, () => {
          granted();
          return new Promise<void>((r) => (release = () => ((mine = true), r())));
        })
        // rejected only when a newer worker stole it (AbortError); ours given back resolves it
        .then(undefined, () => mine || lost());
    });
  }
  let why = "";
  for (let waited = 0; ; waited += stepMs) {
    const f = await free();
    if (f === true) return { ok: true, release };
    why = f;
    if (waited >= limitMs) break;
    await wait(stepMs);
  }
  release();
  return { ok: false, why: `store held after ${limitMs} ms: ${why}` };
}
