/**
 * The page's side of the app kept on the device (W-237 A2): Oggi's page and all it runs, kept by
 * the service worker (`shells/web/public/sw.js`), only at the switch's level «oggi» (`start.ts`).
 *
 * How the service worker knows the level: by its own address. `/sw.js` is the pausa's push, as
 * ever, and has no `fetch` handler at all, so for «on» and off a page load costs what it did;
 * `/sw.js?oggi` is the same file, which then answers Oggi's address and the app's files too. One
 * registration (scope `/`), so the push's subscription stays whichever of the two runs. The gym
 * registers `/sw.js` only where no `?oggi` answers (`pausa-push.ts`); were it ever to take the
 * place, the page hears the change and puts `?oggi` back.
 */
import { installed, localLevel, type Level } from "./start";

const PLAIN = "/sw.js";
const KEEPER = "/sw.js?oggi";
/** The caches it keeps begin so (`sw.js` `KEPT`); the push's is «pausa». */
const KEPT = "oggi-";

const isKeeper = (w: ServiceWorker | null | undefined) => !!w?.scriptURL.endsWith(KEEPER);

/** Whether this page's files and Oggi's address are answered from the device. */
export const shellHere = () =>
  "serviceWorker" in navigator && isKeeper(navigator.serviceWorker.controller);

/** How often, and how many times, a worker that waits for its place is asked to take it. */
const ASK_MS = 250;
const ASKS = 40;

/**
 * The worker at `address` registered, and seen to take its place. It asks for it as it installs
 * (`sw.js`), and Chrome then stops the one before; now and then it starts that one again in the same
 * moment (read in its own states), and the new one waits. Left so, the swap comes with the next page load, which goes to the
 * worker being stopped and is never answered: the page stays as it was, for ever.
 */
async function register(address: string): Promise<void> {
  const sw = navigator.serviceWorker;
  await sw.register(address);
  for (let n = 0; n < ASKS; n++) {
    const reg = await sw.getRegistration("/");
    if (!reg?.installing && !reg?.waiting) return;
    reg.waiting?.postMessage("now");
    await new Promise((done) => setTimeout(done, ASK_MS));
  }
}

let tended = false;

/** Once a page load: the level's service worker, and the newest build looked for. */
export async function tendShell(level: Level | null = localLevel()): Promise<void> {
  // the installed app's window shares Chrome's service worker and files: neither is its to change
  if (tended || installed() || !("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  if (level !== "oggi") {
    // off, or back to «on»: the push's worker again, the kept files gone, nothing unregistered
    const turned = new URLSearchParams(location.search).has("locale");
    if (!turned && !shellHere()) return;
    tended = true;
    // the files first: with no network the registration waits for the next page load
    for (const name of await caches.keys())
      if (name.startsWith(KEPT)) await caches.delete(name);
    const reg = await sw.getRegistration("/");
    if (isKeeper(reg?.active) || isKeeper(reg?.waiting)) await register(PLAIN);
    return;
  }
  tended = true;
  const keep = async () => {
    await register(KEEPER);
    const { active } = await sw.ready;
    if (isKeeper(active)) active!.postMessage("renew");
  };
  // the gym's registration took its place, or ours has just come to life
  sw.addEventListener("controllerchange", () => void keep().catch(() => {}));
  await keep();
}
