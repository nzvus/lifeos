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

/** A tap on the day drawn ahead: which it was, of how many with its name. */
type Tap = [name: string, nth: number, of: number];

/**
 * The taps made while the day was only a drawing, done on the live one: each on what has the same
 * name, the same in order among those that have it (the weather's tile comes later, so a place
 * among all says nothing); with none, or more or fewer of that name than then, dropped. Once.
 */
export function tapsMade(main: ParentNode): void {
  const page = globalThis as { lifeosTaps?: Tap[] | undefined };
  const taps = page.lifeosTaps ?? [];
  page.lifeosTaps = undefined;
  for (const [name, nth, of] of taps) {
    const all = [...main.querySelectorAll<HTMLElement>(TAPS)].filter(
      (e) => (e.getAttribute("aria-label") || e.textContent) === name,
    );
    if (all.length === of) all[nth]?.click();
  }
}

/** How long the server's page is waited for; a tap done later than this would surprise. */
const LATER_MS = 30_000;

/**
 * The live day does not come from the device (its store held by another tab, or not opening) and
 * the server's page takes its place by a move in this same document: the taps are done there, as
 * soon as that day stands. Until W-237 (8) they were dropped, and nothing said so.
 */
export function tapsOnNext(): void {
  const page = globalThis as { lifeosTaps?: Tap[] | undefined };
  if (!page.lifeosTaps?.length) return;
  const look = () => {
    const main = [...document.querySelectorAll("main:not([aria-busy])")].find(
      (m) => !m.closest("#lifeos-early"),
    );
    if (!main) return;
    stop();
    // its pieces' own effects first, as on the live day
    setTimeout(() => tapsMade(main));
  };
  const eye = new MutationObserver(look);
  const late = setTimeout(() => {
    stop();
    page.lifeosTaps = undefined;
  }, LATER_MS);
  const stop = () => {
    eye.disconnect();
    clearTimeout(late);
  };
  eye.observe(document.body, { childList: true, subtree: true });
}
