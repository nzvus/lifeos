import { leaveMs } from "./leave";

/** The scroll that gives back the room held last. */
let held: (() => void) | null = null;

/**
 * Called before a thing shuts (W-273 (9)). A page that gets shorter than what the screen shows is
 * pulled down by the browser, and the tile just touched goes from under the finger. So the page
 * stays as long as the screen reaches: the room under it is given back as it is scrolled up, and
 * goes with its page.
 */
export function holdPage() {
  const page = document.querySelector<HTMLElement>(".k-page");
  // at its top nothing can pull it
  if (!page || window.scrollY <= 0) return;
  const shutAt = performance.now() + leaveMs() + 100;
  const hold = () => {
    const under =
      document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
    const long = Math.ceil(page.getBoundingClientRect().height - under);
    page.style.minHeight = long + "px";
    return long;
  };
  const scrolled = () => {
    const long = hold();
    // still shutting, or nothing else reaches the screen's end yet
    if (
      window.scrollY > 0 &&
      (performance.now() < shutAt || page.getBoundingClientRect().height <= long + 1)
    )
      return;
    window.removeEventListener("scroll", scrolled);
    page.style.minHeight = "";
  };
  // the room held before this stays: let go here, the page would be pulled
  if (held) window.removeEventListener("scroll", held);
  held = scrolled;
  hold();
  window.addEventListener("scroll", scrolled, { passive: true });
}
