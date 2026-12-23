/**
 * Where a drawn piece stands on the page, for what a feature does around it: a row revealed over
 * the dock, a tap outside it, a key pressed on a box's head. The marks looked for are the
 * drawing's own, so they are named here and in no feature.
 */
const inside = (target: EventTarget | null, mark: string) =>
  !!(target as Element | null)?.closest?.(mark);

/** The dock's top edge, or the screen's foot when there is none. */
export const dockTop = () =>
  document.querySelector(".k-dock")?.getBoundingClientRect().top ?? window.innerHeight;
export const onDock = (target: EventTarget | null) => inside(target, ".k-dock");
export const onHead = (target: EventTarget | null) => inside(target, ".k-head");
