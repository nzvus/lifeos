/**
 * What the page and the day drawn ahead of it (`painted.ts`) both know: the levels it rests on,
 * and the taps made on it before the live day stood.
 */
/** The levels left open and the day's filters: this browser's storage by its keys. */
export type Looks = Record<string, string>;
/** The keys of the page's storage a drawing rests on. */
export const isLook = (key: string) =>
  key.startsWith("lifeos.level.") || key === "lifeos.oggi.filters";
/** What a tap may be on, before the live day and after. */
export const TAPS = "a[href],button,[role=button]";

/**
 * A tap on the day drawn ahead: which it was, of how many with its name; when (ms); whether it may
 * write (`OPENS`: it does not). Noted by the drawing's own script (`painted.ts` `guard`), in the
 * page's memory and, if it may write, in this browser's storage: the page may close before it is done.
 */
type Tap = [name: string, nth: number, of: number, at: number, writes: boolean];
export const KEPT_TAPS = "lifeos.taps";
/** What only opens or goes: dropped, nothing is lost. */
export const OPENS = "a[href],[aria-expanded],[aria-haspopup]";
/** Done by itself no later than this: a glass drunk now is not one of the evening. Then it is said. */
const SOON_MS = 5 * 60_000;

type OfPage = { lifeosTaps?: Tap[] | undefined };
/** The taps not done yet, this page's or those one closed too soon left; from here on taken. */
function takeTaps(): Tap[] {
  const page = globalThis as OfPage;
  let taps = page.lifeosTaps;
  page.lifeosTaps = undefined;
  try {
    taps ??= JSON.parse(localStorage.getItem(KEPT_TAPS) ?? "[]") as Tap[];
  } catch {
    // not a list: nothing to do
  }
  localStorage.removeItem(KEPT_TAPS);
  return taps ?? [];
}
const late = (t: Tap) => Date.now() - t[3] > SOON_MS;

/** A tap, or a write kept (`kept-writes.ts`), was not done: said once, on whatever page is seen. */
const UNDONE = "lifeos.undone";
const ears = new Set<() => void>();
export function notDone(): void {
  localStorage.setItem(UNDONE, "1");
  ears.forEach((ear) => ear());
}
/** Whether something was not done and not said yet; given once, to a page somebody looks at. */
export function takeUndone(): boolean {
  if (document.visibilityState !== "visible") return false;
  const kept = localStorage.getItem(KEPT_TAPS);
  // left by a page closed, and nobody came to do them in time
  if (kept && !(globalThis as OfPage).lifeosTaps) {
    const taps = takeTaps();
    if (taps.some(late)) localStorage.setItem(UNDONE, "1");
    else localStorage.setItem(KEPT_TAPS, kept);
  }
  const is = !!localStorage.getItem(UNDONE);
  if (is) localStorage.removeItem(UNDONE);
  return is;
}
/** Told when something was not done; answers the way to stop. */
export function onUndone(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

/**
 * The taps made while the day was only a drawing, done on the live one: each on what has the same
 * name, the same in order among those that have it (the weather's tile comes later, so a place
 * among all says nothing); with none, or more or fewer of that name than then, or too late, not
 * done, and said if it may write. Once.
 */
export function tapsMade(main: ParentNode): void {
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
export function tapsTold(): void {
  const taps = takeTaps().filter((t) => t[4]);
  if (!taps.length) return;
  told = taps;
  notDone();
}
/** «Riprova»: those are made again now, on the day that comes, a page load later too. */
export function tapsAgain(): void {
  if (!told.length) return;
  const now = told.map(([name, nth, of]): Tap => [name, nth, of, Date.now(), true]);
  localStorage.setItem(KEPT_TAPS, JSON.stringify(now));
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
  if (!(globalThis as OfPage).lifeosTaps?.length && !localStorage.getItem(KEPT_TAPS))
    return () => {};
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
