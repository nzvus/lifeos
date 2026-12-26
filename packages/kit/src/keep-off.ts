/**
 * keep-off.ts — a toast covers no bar to pull (PAT-74, W-266): a script of its own, asked for once
 * the page is drawn (`ToastSlot`), so no page's first drawing carries it.
 */
type Span = { top: number; bottom: number };

/**
 * How far a toast rises from its place so that it covers none of `pieces` (W-266), px: `gap` over
 * the one it would stand on, over the next too when that one is in the way there. 0 when nothing
 * is under it, and when there is no room above: it is never off the screen.
 */
export function liftOver(toast: Span, pieces: readonly Span[], gap: number): number {
  let up = 0;
  // from the foot up: over one, only a higher one can be in the way
  for (const p of [...pieces].sort((a, b) => b.bottom - a.bottom))
    if (p.top < toast.bottom - up && p.bottom > toast.top - up)
      up = toast.bottom - p.top + gap;
  return toast.top - up < 0 ? 0 : up;
}

/** px between a toast and the bar it rose over. */
const GAP = 8;

/**
 * Keeps the toast off every bar to pull while it is there: the page may scroll, a bar open. Read
 * once a frame at most, and only then moved: on a page at rest the toast is at rest, and under a
 * finger pressed on it («Annulla») it stays till that finger lifts or scrolls the page.
 */
export function keepOff(holder: HTMLElement) {
  let frame = 0;
  let pressed = false;
  const place = () => {
    frame = 0;
    const bar = holder.firstElementChild;
    // one put away (`.k-toasts`) has no place
    if (!bar?.clientHeight || pressed) return;
    const up = parseFloat(holder.style.getPropertyValue("--up")) || 0;
    const { top, bottom } = bar.getBoundingClientRect();
    const pieces = [...document.querySelectorAll("[data-own-swipe]")].map((p) =>
      p.getBoundingClientRect(),
    );
    const next = liftOver({ top: top + up, bottom: bottom + up }, pieces, GAP);
    if (Math.abs(next - up) >= 0.5) holder.style.setProperty("--up", next + "px");
  };
  const soon = () => {
    frame ||= requestAnimationFrame(place);
  };
  const press = () => {
    pressed = true;
  };
  const lift = () => {
    if (!pressed) return;
    pressed = false;
    soon();
  };
  place();
  const resized = new ResizeObserver(soon);
  resized.observe(document.body);
  resized.observe(holder);
  const off = new AbortController();
  const { signal } = off;
  window.addEventListener("scroll", soon, { capture: true, passive: true, signal });
  window.addEventListener("resize", soon, { signal });
  holder.addEventListener("pointerdown", press, { signal });
  window.addEventListener("pointerup", lift, { capture: true, signal });
  window.addEventListener("pointercancel", lift, { capture: true, signal });
  return () => {
    cancelAnimationFrame(frame);
    resized.disconnect();
    off.abort();
  };
}
