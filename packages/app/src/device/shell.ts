/**
 * The page's side of the app kept on the device (W-237 A2): Oggi's page and all it runs, kept by
 * the service worker (`shells/web/public/sw.js`), only at the switch's level «oggi» (`start.ts`).
 *
 * How the service worker knows the level: by its own address. `/sw.js` is the pausa's push, as
 * ever, and has no `fetch` handler at all, so for «on» and off a page load costs what it did;
 * `/sw.js?oggi` is the same file, which then answers Oggi's address and the app's files too. One
 * registration (scope `/`), so the push's subscription stays whichever of the two runs. The gym
 * registers `/sw.js` only where no `?oggi` answers (`pausa-push.ts`); were it ever to take the
 * place, the page hears the change and puts `?oggi` back (`tend.ts`, loaded only where needed).
 */
export const KEEPER = "/sw.js?oggi";
/** With a number too: the same file, sent again when its place was not free (`tend.ts`). */
export const isKeeper = (w: ServiceWorker | null | undefined) =>
  /\/sw\.js\?oggi(&\d+)?$/.test(w?.scriptURL ?? "");

/** Whether this page's files and Oggi's address are answered from the device. */
export const shellHere = () =>
  "serviceWorker" in navigator && isKeeper(navigator.serviceWorker.controller);
