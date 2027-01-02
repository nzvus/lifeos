/**
 * What the page and the day drawn ahead of it (`painted.ts`) both know: the levels it rests on,
 * and the taps made on it before the live day stood.
 */
import { inTurn, isGone, listOf, mark, setList } from "./notes";
import { notDone, UNDONE } from "./undone";

/** The levels left open and the day's filters: this browser's storage by its keys. */
export type Looks = Record<string, string>;
/** What a tap may be on, before the live day and after. */
export const TAPS = "a[href],button,[role=button]";

/**
 * A tap on the day drawn ahead: which it was, of how many with its name; when (ms); whether it may
 * write (`OPENS`: it does not). Noted by the drawing's own script (`painted.ts` `guard`), in the
 * page's memory and, if it may write, in this browser's storage and on the disk (`notes.ts`, by its
 * `id`): the page may close, or the browser be killed, before it is done.
 */
type Tap = [
  name: string,
  nth: number,
  of: number,
  at: number,
  writes: boolean,
  id?: string,
];
export const KEPT_TAPS = "lifeos.taps";
/** What only opens or goes: dropped, nothing is lost. */
export const OPENS = "a[href],[aria-expanded],[aria-haspopup]";
/** Done by itself no later than this: a glass drunk now is not one of the evening. Then it is said. */
const SOON_MS = 5 * 60_000;

type OfPage = { lifeosTaps?: Tap[] | undefined };
/** The taps not done yet, this page's or those one closed too soon left; from here on taken. */
function takeTaps(): Tap[] {
  const page = globalThis as OfPage;
  // the page's own began with those kept, by a `localStorage` that may have been older than the disk
  const taps = page.lifeosTaps ?? [];
  const more = listOf<Tap>(KEPT_TAPS);
  page.lifeosTaps = undefined;
  const all = [...more.filter((m) => !taps.some((t) => t[5] === m[5])), ...taps].filter(
    (t) => !isGone(t),
  );
  setList(KEPT_TAPS, []);
  all.forEach((t) => t[4] && mark(KEPT_TAPS, t, true));
  return all;
}
const late = (t: Tap) => Date.now() - t[3] > SOON_MS;

/** Whether something was not done and not said yet; given once, to a page somebody looks at. */
export function takeUndone(): boolean {
  if (document.visibilityState !== "visible") return false;
  // left by a page closed, and nobody came to do them in time
  if (!(globalThis as OfPage).lifeosTaps && listOf<Tap>(KEPT_TAPS).some(late)) {
    takeTaps();
    localStorage.setItem(UNDONE, "1");
  }
  const is = !!localStorage.getItem(UNDONE);
  if (is) localStorage.removeItem(UNDONE);
  return is;
}

/**
 * The taps made while the day was only a drawing, done on the live one: each on what has the same
 * name, the same in order among those that have it (the weather's tile comes later, so a place
 * among all says nothing); with none, or more or fewer of that name than then, or too late, not
 * done, and said if it may write. Once.
 */
export const tapsMade = (main: ParentNode) => inTurn(() => make(main));
function make(main: ParentNode): void {
  let lost = false;
  for (const tap of takeTaps()) {
    const [name, nth, of, , writes] = tap;
    const all = [...main.querySelectorAll<HTMLElement>(TAPS)].filter(
      (e) => (e.getAttribute("aria-label") || e.textContent) === name,
    );
    if (!late(tap) && all.length === of) all[nth]?.click();
    else lost ||= writes;
  }
  if (lost) notDone();
}

/** Those said not to be done, for the key that tries again. */
let told: Tap[] = [];
/** No day comes, from the device nor from the server: said, and no longer done by themselves. */
export const tapsTold = () =>
  inTurn(() => {
    const taps = takeTaps().filter((t) => t[4]);
    if (!taps.length) return;
    told = taps;
    notDone();
  });
/** «Riprova»: those are made again now, on the day that comes, a page load later too. */
export function tapsAgain(): void {
  if (!told.length) return;
  const now = told.map(([name, nth, of]): Tap => [
    name,
    nth,
    of,
    Date.now(),
    true,
    crypto.randomUUID(),
  ]);
  setList(KEPT_TAPS, now);
  now.forEach((t) => mark(KEPT_TAPS, t));
  told = [];
}

/** Whether React holds it: a page the server drew is seen before, and a tap then does nothing. */
const isAlive = (e: Element) => Object.keys(e).some((k) => k.startsWith("__reactProps$"));
const LOOK_MS = 100;
/** How long the server's page is waited for; a tap done later than this would surprise. */
const LATER_MS = 30_000;

/**
 * The live day does not come from the device (its store held by another tab, or not opening) and
 * the server's page takes its place: the taps are done there, as soon as that day stands. Until
 * W-237 (8) they were dropped, and nothing said so. Called on the server's page as it starts, so a
 * page loaded once more on the way (`kit/held.ts` `HeldLost`) loses none. Answers its end.
 */
export function tapsOnNext(): () => void {
  let end: (() => void) | null = () => {};
  inTurn(() => {
    if (end && ((globalThis as OfPage).lifeosTaps?.length || listOf(KEPT_TAPS).length))
      end = onceAlive();
  });
  return () => {
    end?.();
    end = null;
  };
}
function onceAlive(): () => void {
  const by = setTimeout(() => {
    stop();
    tapsTold();
  }, LATER_MS);
  // looked for again and again: a piece that comes alive changes nothing in the page
  const eye = setInterval(() => {
    const main = [...document.querySelectorAll("main:not([aria-busy])")].find(
      (m) => !m.closest("#lifeos-early"),
    );
    if (!main || ![...main.querySelectorAll(TAPS)].every(isAlive)) return;
    stop();
    tapsMade(main);
  }, LOOK_MS);
  const stop = () => {
    clearInterval(eye);
    clearTimeout(by);
  };
  return stop;
}
