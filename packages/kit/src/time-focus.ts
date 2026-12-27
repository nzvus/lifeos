/**
 * The focus of a key on an opened day of `Time` (PAT-13): an answer draws the day's keys anew, and
 * the one pressed would lose it. Never a jump of the page: the finger is where it was.
 */

/** Where the focus is, when it is on a day of a `Time`: its element, and the calendar. */
export type OnDay = { on: Element; time: HTMLElement };
export function focusOnDay(): OnDay | null {
  const on = document.activeElement;
  const time = on?.closest<HTMLElement>(".k-time");
  return on && time ? { on, time } : null;
}

/** The focus lost with its key goes to the day's own key `nth` (in the order of their lines, those
 *  of an open panel left out), or, with none, to the day's cell. Nothing where it went elsewhere. */
export function focusBack({ on, time }: OnDay, day: string, nth: number) {
  const now = document.activeElement;
  if (on.isConnected || (now && now !== document.body)) return;
  const keys = time.querySelectorAll<HTMLElement>(
    ".k-timeground > .k-grownpart > .k-btn",
  );
  const to = keys[nth] ?? time.querySelector<HTMLElement>(`button[data-day="${day}"]`);
  to?.focus({ preventScroll: true });
}
