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

/** A tap on the day drawn ahead: its place among what can be pressed, and its name. */
type Tap = [place: number, name: string];

/**
 * The taps made while the day was only a drawing, done on the live one: each on what has the same
 * place and the same name, else dropped, never done on another. Once.
 */
export function tapsMade(main: ParentNode): void {
  const page = globalThis as { lifeosTaps?: Tap[] | undefined };
  const taps = page.lifeosTaps ?? [];
  page.lifeosTaps = undefined;
  for (const [place, name] of taps) {
    const on = main.querySelectorAll<HTMLElement>(TAPS)[place];
    if (on && (on.getAttribute("aria-label") ?? on.textContent) === name) on.click();
  }
}
