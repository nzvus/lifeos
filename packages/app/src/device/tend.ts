/**
 * The level's service worker put in its place (`shell.ts`, W-237 A2): loaded by `DeviceStart.tsx`
 * only where the switch keeps Oggi, was just turned, or a worker of it still stands.
 */
import { isKeeper, KEEPER, shellHere } from "./shell";
import { installed, localLevel, type Level } from "./start";

const PLAIN = "/sw.js";
/** The caches it keeps begin so (`sw.js` `KEPT`); the push's is «pausa». */
const KEPT = "oggi-";

/** How often the new worker is looked for, how many times, and after how many looks another is sent. */
const LOOK_MS = 250;
const LOOKS = 40;
const PATIENCE = 2;

/** The same file at an address not used yet: `/sw.js?1`, `/sw.js?oggi&1`, then 2. */
const fresh = (address: string) => {
  const [, base, n] = /^(.*?)(?:[?&](\d+))?$/.exec(address)!;
  return `${base}${base!.includes("?") ? "&" : "?"}${Number(n ?? 0) + 1}`;
};

/**
 * The worker at `address` registered, and seen to take its place. It asks for it as it installs
 * (`sw.js`), and Chrome then stops the one before; a file the page asks for in that moment starts
 * that one again, and the new one waits till it has been idle for 30 s. Asked again it does
 * nothing (Chrome 5 of 21 times, W-237 (8)); a worker at another address is a new one, whose own
 * asking counts. Left so, the swap comes with a later page load, which goes to the worker being
 * stopped and is never answered: the page stays as it was, for ever.
 */
async function register(address: string): Promise<void> {
  const sw = navigator.serviceWorker;
  await sw.register(address);
  let waited = 0;
  for (let n = 0; n < LOOKS; n++) {
    const reg = await sw.getRegistration("/");
    if (!reg?.installing && !reg?.waiting) return;
    if (reg.installing) waited = 0;
    else if (++waited > PATIENCE) {
      waited = 0;
      await sw.register((address = fresh(address)));
    }
    await new Promise((done) => setTimeout(done, LOOK_MS));
  }
}

/** The app's kept files gone, every build's. */
async function drop(): Promise<void> {
  for (const name of await caches.keys())
    if (name.startsWith(KEPT)) await caches.delete(name);
}

let tended = false;

/** Once a page load: the level's service worker, and the newest build looked for. */
export async function tendShell(
  level: Level | null = localLevel(),
  turned = new URLSearchParams(location.search).has("locale"),
): Promise<void> {
  // the installed app's window shares Chrome's service worker and files: neither is its to change
  if (tended || installed() || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  if (level !== "oggi") {
    // off, or back to «on»: the push's worker again, the kept files gone, nothing unregistered
    if (!turned && !shellHere()) return;
    tended = true;
    // the files first: with no network the registration waits for the next page load
    await drop();
    const reg = await sw.getRegistration("/");
    if (!isKeeper(reg?.active) && !isKeeper(reg?.waiting)) return;
    await register(PLAIN);
    // the worker that left may have been keeping a build meanwhile (`sw.js` `renew`)
    await drop();
    return;
  }
  tended = true;
  const keep = async () => {
    // the one that stands keeps its address: another would be one more swap
    const now = (await sw.getRegistration("/"))?.active;
    // a changed file waits there till no page is open (`sw.js` «install»): its place is not asked
    if (isKeeper(now)) await sw.register(now!.scriptURL);
    else await register(KEEPER);
    const { active } = await sw.ready;
    if (isKeeper(active)) active!.postMessage("renew");
  };
  // the gym's registration took its place, or ours has just come to life
  sw.addEventListener("controllerchange", () => void keep().catch(() => {}));
  await keep();
}
