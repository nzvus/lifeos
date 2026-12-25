/**
 * The page's side of the app kept on the device (W-237 A2): Oggi's page and all it runs, kept by
 * the service worker (`shells/web/public/sw.js`), only at the switch's level «oggi» (`start.ts`).
 *
 * How the service worker knows the level: by its own address. `/sw.js` is the pausa's push, as
 * ever, and has no `fetch` handler at all, so for «on» and off a page load costs what it did;
 * `/sw.js?oggi` is the same file, which then answers Oggi's address and the app's files too. One
 * registration (scope `/`), so the push's subscription stays whichever of the two runs. The gym
 * registers `/sw.js` (`pausa-push.ts`): the page hears the change and puts `?oggi` back.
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
    if (isKeeper(reg?.active) || isKeeper(reg?.waiting)) await sw.register(PLAIN);
    return;
  }
  tended = true;
  const keep = async () => {
    await sw.register(KEEPER);
    const { active } = await sw.ready;
    if (isKeeper(active)) active!.postMessage("renew");
  };
  // the gym's registration took its place, or ours has just come to life
  sw.addEventListener("controllerchange", () => void keep().catch(() => {}));
  await keep();
}
