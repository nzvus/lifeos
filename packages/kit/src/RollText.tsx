"use client";
/**
 * RollText (his 5 Dec, W-114 taken in W-117: «se in una tile non entra un testo ed è cappata…
 * scorre il testo perennemente in loop»; VIS-10, VIS-90): a line of text that does not fit its
 * tile, where the kit would end it with «…», rolls instead — it rests, slides to its end, rests,
 * slides back, for ever. One rule for every such line of the app, mounted once by the page shell
 * (like SidewaysWheel): it finds the lines by what the page draws (a cut line with
 * `text-overflow: ellipsis`), never by a list of pieces, so a new piece rolls with no change here.
 * The line is moved by its own `scrollLeft` (it is `overflow: hidden`): no node added, any display.
 * Under `prefers-reduced-motion` nothing moves and the «…» stays. While a value is typed in place
 * every line waits where it is (PAT-13 «nothing moves», W-251: at 320 px a macro's kind slid 6 px
 * beside the number being typed), and goes on from there.
 */
import { useEffect } from "react";

/** The speed of the slide (px a second): slow enough to read while it moves. */
export const ROLL_SPEED = 30;
/** The rest at each end (ms): the start is read first, the end is read whole. */
export const ROLL_REST = 1500;

/** How far a line hidden by `over` px is moved, `t` ms after it began to roll: rest at the
 *  start, slide to the end, rest, slide back, again. */
export function rollAt(t: number, over: number): number {
  if (!(over > 0) || !(t > 0)) return 0;
  const run = (over / ROLL_SPEED) * 1000;
  const p = t % (2 * (ROLL_REST + run));
  if (p < ROLL_REST) return 0;
  if (p < ROLL_REST + run) return ((p - ROLL_REST) / run) * over;
  if (p < 2 * ROLL_REST + run) return over;
  return over - ((p - 2 * ROLL_REST - run) / run) * over;
}

/** How long a line hidden by `over` px still rests, `t` ms after it began to roll; 0 = it slides. */
export function restLeft(t: number, over: number): number {
  if (!(over > 0)) return Infinity;
  const run = (over / ROLL_SPEED) * 1000;
  const p = Math.max(0, t) % (2 * (ROLL_REST + run));
  if (p < ROLL_REST) return ROLL_REST - p;
  const end = p - ROLL_REST - run;
  return end >= 0 && end < ROLL_REST ? ROLL_REST - end : 0;
}

/** While a value is typed, how often it is looked whether it still is (ms). */
const TYPED_MS = 100;

/** The field of a value typed where it stands (`value-edit.tsx`). */
const TYPED = ".k-misin";

/** Wait this long after the page changes before looking for lines again (ms). */
const LOOK_MS = 400;

/** A line the kit cuts with «…» and that has more than it shows. */
function cutLine(el: HTMLElement): boolean {
  if (el.scrollWidth <= el.clientWidth + 1) return false;
  if (el.hasAttribute("data-roll")) return true;
  return getComputedStyle(el).textOverflow === "ellipsis";
}

/** How long a line React has not taken over yet is left alone (ms); then it rolls all the same. */
const HYDRATE_MS = 10_000;

/**
 * The server's line before React takes it over: marked then, React finds an attribute it did not
 * write and says so (the dev «Issue» on the Elenco's titles). React's own key on a node it holds
 * says when; `roll-text.test.ts` fails if a new React names it otherwise.
 */
export const REACT_KEY = "__reactFiber$";
const taken = (el: Element) => Object.keys(el).some((k) => k.startsWith(REACT_KEY));

export function RollText() {
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    // the line: when it began, the px it hides, where it stands, whether the screen shows it.
    // Kept, never read again at each frame: 60 layouts a second for as long as a page was open.
    type Line = { began: number; over: number; at: number; shown: boolean };
    const rolling = new Map<HTMLElement, Line>();
    let frame = 0;
    let rest = 0; // the sleep while no line on the screen slides
    let wait = 0;
    let last = 0; // the frame before
    const since = performance.now();

    const wake = () => {
      window.clearTimeout(rest);
      rest = 0;
      if (rolling.size && !frame) frame = requestAnimationFrame(tick);
    };
    const sized = new ResizeObserver((all) => {
      for (const { target } of all) {
        const line = rolling.get(target as HTMLElement);
        if (line) line.over = target.scrollWidth - target.clientWidth;
      }
      wake();
    });
    const onScreen = new IntersectionObserver((all) => {
      for (const { target, isIntersecting } of all) {
        const line = rolling.get(target as HTMLElement);
        if (line) line.shown = isIntersecting;
      }
      wake();
    });
    const forget = (el: HTMLElement) => {
      rolling.delete(el);
      sized.unobserve(el);
      onScreen.unobserve(el);
    };
    const stop = (el: HTMLElement) => {
      forget(el);
      el.removeAttribute("data-roll");
      el.scrollLeft = 0;
    };

    const tick = (now: number) => {
      frame = 0;
      // the time a value was typed is not the lines' (a gap in the frames neither, once typing)
      const waits = document.activeElement?.matches(TYPED) ? now - last : 0;
      last = now;
      let sleep = Infinity;
      for (const [el, line] of rolling) {
        line.began += waits;
        if (!el.isConnected) {
          forget(el);
          continue;
        }
        if (!line.shown) continue;
        const at = Math.round(rollAt(now - line.began, line.over));
        if (at !== line.at) el.scrollLeft = line.at = at;
        sleep = Math.min(sleep, waits ? TYPED_MS : restLeft(now - line.began, line.over));
      }
      if (sleep === 0) frame = requestAnimationFrame(tick);
      else if (sleep < Infinity) rest = window.setTimeout(wake, sleep);
    };

    const look = () => {
      wait = 0;
      if (still.matches) {
        for (const el of [...rolling.keys()]) stop(el);
        return;
      }
      const found = new Set<HTMLElement>();
      let early = false; // a line still the server's: looked at again
      for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
        if (!cutLine(el)) continue;
        if (!taken(el) && performance.now() - since < HYDRATE_MS) {
          early = true;
          continue;
        }
        // a line inside a rolling one moves with it
        if (el.parentElement?.closest("[data-roll]")) continue;
        found.add(el);
        if (!rolling.has(el)) {
          // its ends fade where nothing is painted under it; a fade would eat a ground
          const cs = getComputedStyle(el);
          const bare =
            cs.backgroundImage === "none" && cs.backgroundColor === "rgba(0, 0, 0, 0)";
          el.setAttribute("data-roll", bare ? "fade" : "");
          rolling.set(el, {
            began: performance.now(),
            over: el.scrollWidth - el.clientWidth,
            at: 0,
            shown: false,
          });
          sized.observe(el);
          onScreen.observe(el);
        }
      }
      for (const el of [...rolling.keys()]) if (!found.has(el)) stop(el);
      // a text changed in a line of the same size: no resize says it
      for (const [el, line] of rolling) line.over = el.scrollWidth - el.clientWidth;
      wake();
      if (early) soon();
    };

    const soon = () => {
      if (!wait) wait = window.setTimeout(look, LOOK_MS);
    };
    const seen = new MutationObserver(soon);
    seen.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener("resize", soon);
    still.addEventListener("change", soon);
    soon();
    return () => {
      seen.disconnect();
      window.removeEventListener("resize", soon);
      still.removeEventListener("change", soon);
      window.clearTimeout(wait);
      window.clearTimeout(rest);
      cancelAnimationFrame(frame);
      sized.disconnect();
      onScreen.disconnect();
      for (const el of [...rolling.keys()]) stop(el);
    };
  }, []);
  return null;
}
